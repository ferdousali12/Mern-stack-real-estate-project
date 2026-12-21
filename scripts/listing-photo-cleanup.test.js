import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm, symlink, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import mongoose from "mongoose";
import { cleanUnusedCloudinaryPhotos, cleanUnusedListingPhotos, reserveListingPhotoAccess } from "../api/utils/listingPhotoMaintenance.js";
import { cloudinaryCleanupClient, ownedCloudinaryPhotos, verifyCloudinaryUpload } from "../api/utils/cloudinaryOwnedPhotos.js";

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

test("Cloudinary cleanup verifies ownership, keeps transformed listing photos, and deletes only the eligible asset ID", async () => {
  const uri = process.env.MONGO_URI;
  assert.match(uri || "", /^mongodb:\/\/127\.0\.0\.1:27017\//, "Use an isolated loopback MongoDB for this test");
  const dbName = "aashiana_cloud_cleanup_test_" + randomUUID().replaceAll("-", "");
  const connection = await mongoose.createConnection(uri, { dbName, serverSelectionTimeoutMS: 5000 }).asPromise();
  const db = connection.db;
  try {
    const cloudName = "fixture-cloud";
    const now = Date.now();
    const inventory = db.collection(ownedCloudinaryPhotos);
    const fixture = ({ recent = false, renamed = false, untracked = false, cloud = cloudName } = {}) => {
      const name = "aashiana-listing-" + randomUUID();
      const upload = {
        asset_id: randomUUID().replaceAll("-", ""),
        public_id: "rentals/" + name,
        resource_type: "image",
        type: "upload",
        version: 42,
        secure_url: `https://res.cloudinary.com/${cloud}/image/upload/v42/rentals/${name}.jpg`,
      };
      const receipt = verifyCloudinaryUpload(upload, cloud, name);
      receipt.recordedAt = new Date(now - (recent ? 1000 : 8 * 86_400_000));
      if (renamed) upload.public_id = "another-folder/" + name;
      return { upload, receipt, untracked };
    };
    const shared = fixture(), overlay = fixture(), eligible = fixture(), recent = fixture({ recent: true });
    const renamed = fixture({ renamed: true }), untracked = fixture({ untracked: true }), anotherCloud = fixture({ cloud: "another-cloud" });
    const changedVersion = fixture();
    changedVersion.upload.version++;
    const fixtures = [shared, overlay, eligible, recent, renamed, untracked, anotherCloud, changedVersion];
    await inventory.insertMany(fixtures.filter(({ untracked }) => !untracked).map(({ receipt }) => receipt));
    assert.throws(() => verifyCloudinaryUpload({ ...eligible.upload, existing: true }, cloudName, eligible.receipt.name), /could not be verified/);

    await db.collection("listings").insertMany([
      { listingStatus: "active", images: [shared.receipt.url] },
      { listingStatus: "archived", images: [shared.receipt.url.replace("/upload/v42/", "/upload/w_200,f_webp/v42/").replace(".jpg", ".webp")] },
      { listingStatus: "pending", images: [
        "https://res.cloudinary.com/fixture-cloud/image/upload/l_fetch:" + Buffer.from(overlay.receipt.url).toString("base64url") + "/sample.jpg",
      ] },
    ]);

    const inspected = [];
    const removed = [];
    let rejectDeletion = false;
    const cloud = cloudinaryCleanupClient({
      CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: "test-key", CLOUDINARY_API_SECRET: "test-secret",
    }, async (url, options) => {
      const pathname = new URL(url).pathname;
      assert.equal(options.redirect, "error");
      assert.ok(options.headers.Authorization.startsWith("Basic "));
      if (options.method === "DELETE") {
        assert.equal(pathname, "/v1_1/fixture-cloud/resources");
        const { asset_ids: ids, invalidate } = JSON.parse(options.body);
        assert.equal(invalidate, true);
        assert.deepEqual(ids, [eligible.receipt._id]);
        if (rejectDeletion) return new Response("Unavailable", { status: 503 });
        removed.push(...ids);
        return Response.json({ deleted: { [ids[0]]: "deleted" } });
      }
      const asset = pathname.split("/").at(-1);
      inspected.push(asset);
      const match = fixtures.find(({ upload }) => upload.asset_id === asset);
      return match ? Response.json(match.upload) : new Response(null, { status: 404 });
    });

    const writer = await reserveListingPhotoAccess(db, "writer");
    try {
      const preview = await cleanUnusedCloudinaryPhotos({ db, cloud, now });
      assert.deepEqual(preview.eligible, [eligible.receipt._id]);
      assert.equal(preview.keptReferenced, 2);
      assert.equal(preview.keptRecent, 1);
      assert.equal(preview.unverified, 2);
      assert.deepEqual(removed, []);
      await assert.rejects(cleanUnusedCloudinaryPhotos({ db, cloud, now, apply: true }), /writer is active/);
    } finally {
      await writer();
    }

    rejectDeletion = true;
    await assert.rejects(cleanUnusedCloudinaryPhotos({ db, cloud, now, apply: true }), /deletion failed/);
    assert.equal((await inventory.findOne({ _id: eligible.receipt._id })).removedAt, undefined);
    rejectDeletion = false;
    const result = await cleanUnusedCloudinaryPhotos({ db, cloud, now, apply: true });
    assert.deepEqual(result.removed, [eligible.receipt._id]);
    assert.deepEqual((await cleanUnusedCloudinaryPhotos({ db, cloud, now, apply: true })).removed, []);
    assert.deepEqual(removed, [eligible.receipt._id]);
    assert.ok(inspected.every((id) => [eligible, renamed, changedVersion].some(({ receipt }) => receipt._id === id)));
  } finally {
    await db.dropDatabase();
    await connection.close();
  }
});
