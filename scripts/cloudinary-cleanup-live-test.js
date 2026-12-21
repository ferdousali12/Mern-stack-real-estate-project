import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { storeImage } from "../api/utils/mediaStorage.js";
import { cleanUnusedCloudinaryPhotos } from "../api/utils/listingPhotoMaintenance.js";
import { cloudinaryCleanupClient, ownedCloudinaryPhotos } from "../api/utils/cloudinaryOwnedPhotos.js";

const env = process.env;
const cloudName = env.CLOUDINARY_TEST_CLOUD_NAME;
const key = env.CLOUDINARY_TEST_API_KEY;
const secret = env.CLOUDINARY_TEST_API_SECRET;
const mongo = "mongodb://127.0.0.1:27017";
if (!cloudName || !key || !secret || env.CONFIRM_TEST_CLOUD !== cloudName || env.MONGO_URI !== mongo) {
  console.error("Provide a separate Cloudinary test account, confirm its cloud name, and use the isolated loopback MongoDB service.");
  process.exit(1);
}

const run = randomUUID();
const folder = `aashiana-cleanup-test-${run}`;
const dbName = "aashiana_cloudinary_live_" + run.replaceAll("-", "");
Object.assign(env, {
  CLOUDINARY_CLOUD_NAME: cloudName,
  CLOUDINARY_API_KEY: key,
  CLOUDINARY_API_SECRET: secret,
  CLOUDINARY_FOLDER: folder,
});

const file = {
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
};
let db;
let stage = "connecting to the isolated database";
try {
  await mongoose.connect(mongo, { dbName, serverSelectionTimeoutMS: 5000 });
  db = mongoose.connection.db;
  const cloud = cloudinaryCleanupClient(env);
  const inventory = db.collection(ownedCloudinaryPhotos);

  stage = "uploading the three test photos";
  console.log("Fixture folder:", folder);
  const shared = await storeImage(file);
  const unused = await storeImage(file);
  const recent = await storeImage(file);
  const receipts = await Promise.all([shared, unused, recent].map(({ url }) => inventory.findOne({ url })));
  assert.ok(receipts.every((receipt) => receipt?.cloudName === cloudName));
  const [sharedId, unusedId, recentId] = receipts.map((receipt) => receipt._id);

  stage = "preparing a shared listing reference and an old unused upload";
  const archivedUrl = new URL(shared.url);
  assert.ok(archivedUrl.pathname.includes("/image/upload/"));
  archivedUrl.pathname = archivedUrl.pathname.replace("/image/upload/", "/image/upload/w_1,f_png/");
  const listings = db.collection("listings");
  const fixtures = await listings.insertMany([
    { listingStatus: "active", images: [shared.url] },
    { listingStatus: "archived", images: [archivedUrl.toString()] },
  ]);
  await inventory.updateMany(
    { _id: { $in: [sharedId, unusedId] } },
    { $set: { recordedAt: new Date(Date.now() - 8 * 86_400_000) } },
  );

  stage = "previewing cleanup without deleting";
  const preview = await cleanUnusedCloudinaryPhotos({ db, cloud });
  assert.deepEqual(preview.eligible, [unusedId]);
  assert.equal(preview.keptReferenced, 1);
  assert.equal(preview.keptRecent, 1);
  assert.equal((await cloud.inspect(unusedId))?.asset_id, unusedId);

  stage = "applying cleanup after removing one of two listing references";
  await listings.deleteOne({ _id: fixtures.insertedIds[0] });
  const applied = await cleanUnusedCloudinaryPhotos({ db, cloud, apply: true });
  assert.deepEqual(applied.removed, [unusedId]);

  stage = "verifying deletion and the photo still used by an archived listing";
  let removed;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    removed = await cloud.inspect(unusedId);
    if (!removed) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.equal(removed, null);
  assert.equal((await cloud.inspect(sharedId))?.asset_id, sharedId);
  assert.equal((await cloud.inspect(recentId))?.asset_id, recentId);
  const delivery = await fetch(archivedUrl, { signal: AbortSignal.timeout(15000), redirect: "error" });
  assert.ok(delivery.ok && delivery.headers.get("content-type")?.startsWith("image/"));
  await delivery.arrayBuffer();

  stage = "verifying a repeat cleanup is a no-op";
  assert.deepEqual((await cleanUnusedCloudinaryPhotos({ db, cloud, apply: true })).removed, []);
  console.log("PASS live Cloudinary cleanup: one unused fixture removed; shared and recent fixtures preserved.");
} catch {
  console.error("Live Cloudinary test failed while", stage);
  process.exitCode = 1;
} finally {
  try {
    if (db?.databaseName === dbName) await db.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
}
