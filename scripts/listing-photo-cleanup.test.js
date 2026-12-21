import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm, symlink, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import mongoose from "mongoose";
import { cleanUnusedListingPhotos, reserveListingPhotoAccess } from "../api/utils/listingPhotoMaintenance.js";

test("cleanup keeps shared, archived, recent and non-managed files and coordinates with writers", async () => {
  const uri = process.env.MONGO_URI;
  assert.match(uri || "", /^mongodb:\/\/127\.0\.0\.1:27017\//, "Use an isolated loopback MongoDB for this test");
  const dbName = "aashiana_cleanup_test_" + randomUUID().replaceAll("-", "");
  const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
  const db = connection.db;
  const directory = await mkdtemp(path.join(os.tmpdir(), "aashiana-photo-cleanup-"));
  try {
    const shared = randomUUID() + ".png";
    const archived = randomUUID() + ".jpg";
    const unused = randomUUID() + ".webp";
    const fresh = randomUUID() + ".png";
    const linked = randomUUID() + ".jpg";
    const now = Date.now() + 8 * 24 * 60 * 60 * 1000;
    await Promise.all([shared, archived, unused, fresh, "manual.jpg"].map((name) =>
      writeFile(path.join(directory, name), "fixture")));
    await utimes(path.join(directory, fresh), new Date(now), new Date(now));
    await symlink(path.join(directory, "manual.jpg"), path.join(directory, linked));

    const listings = db.collection("listings");
    const fixtures = await listings.insertMany([
      { listingStatus: "active", images: ["/uploads/" + shared] },
      { listingStatus: "pending", images: ["https://example.test/uploads/" + shared + "?size=large"] },
      { listingStatus: "archived", images: ["/uploads/%" + archived.charCodeAt(0).toString(16) + archived.slice(1) + "#photo"] },
    ]);
    await listings.deleteOne({ _id: fixtures.insertedIds[0] });

    const writer = await reserveListingPhotoAccess(db, "writer");
    const otherWriter = await reserveListingPhotoAccess(db, "writer");
    try {
      const preview = await cleanUnusedListingPhotos({ db, directory, now });
      assert.deepEqual(preview.eligible, [unused]);
      assert.equal(preview.keptReferenced, 2);
      assert.equal(preview.keptRecent, 1);
      assert.equal(preview.ignored, 2);
      assert.ok((await readdir(directory)).includes(unused));
      await assert.rejects(cleanUnusedListingPhotos({ db, directory, now, apply: true }), /writer is active/);
    } finally {
      await Promise.all([writer(), otherWriter()]);
    }

    const lease = await reserveListingPhotoAccess(db, "cleanup");
    try {
      await assert.rejects(reserveListingPhotoAccess(db, "writer"), /maintenance/);
    } finally {
      await lease();
    }

    const result = await cleanUnusedListingPhotos({ db, directory, now, apply: true });
    assert.deepEqual(result.removed, [unused]);
    assert.deepEqual((await readdir(directory)).sort(), [shared, archived, fresh, linked, "manual.jpg"].sort());
    assert.deepEqual((await cleanUnusedListingPhotos({ db, directory, now, apply: true })).removed, []);

    await listings.deleteOne({ _id: fixtures.insertedIds[1] });
    assert.deepEqual((await cleanUnusedListingPhotos({ db, directory, now, apply: true })).removed, [shared]);
  } finally {
    await db.dropDatabase();
    await connection.close();
    await rm(directory, { recursive: true, force: true });
  }
});
