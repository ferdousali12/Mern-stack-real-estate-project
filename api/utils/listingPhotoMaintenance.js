import { randomUUID } from "node:crypto";
import { lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { cloudinaryPhotoNames, ownsCloudinaryReceipt, ownedCloudinaryPhotos } from "./cloudinaryOwnedPhotos.js";

const maintenanceId = "listing-photos";
const minAgeMs = 7 * 24 * 60 * 60 * 1000;
const photoName = "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\\.(?:jpg|png|webp)";
const managedName = new RegExp("^" + photoName + "$", "i");

export async function reserveListingPhotoAccess(db, mode) {
  const state = db.collection("maintenanceLocks");
  const id = randomUUID();
  try {
    await state.updateOne({ _id: maintenanceId }, { $setOnInsert: { writers: [] } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  const writer = mode === "writer";
  const result = await state.updateOne(
    { _id: maintenanceId, cleanup: { $exists: false }, ...(writer ? {} : { writers: { $size: 0 } }) },
    writer ? { $addToSet: { writers: id } } : { $set: { cleanup: id } },
  );
  if (!result.matchedCount) throw new Error("Listing photo maintenance or a listing writer is active");
  return () => state.updateOne(
    { _id: maintenanceId, ...(writer ? {} : { cleanup: id }) },
    writer ? { $pull: { writers: id } } : { $unset: { cleanup: "" } },
  );
}

export function decodePhotoReference(value) {
  const unescape = (text) => text.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return unescape(unescape(value));
}

function referencedPhotoNames(value) {
  if (typeof value !== "string") return [];
  return decodePhotoReference(value).toLowerCase().match(new RegExp(photoName, "g")) || [];
}

async function listingReferences(db, namesForUrl) {
  const references = new Set();
  const listings = db.collection("listings").find({}, { projection: { _id: 0, images: 1 } });
  for await (const { images } of listings) {
    for (const url of Array.isArray(images) ? images : [images]) {
      for (const name of namesForUrl(url)) references.add(name);
    }
  }
  return references;
}

export async function cleanUnusedListingPhotos({ db, directory, apply = false, now = Date.now() }) {
  const release = apply ? await reserveListingPhotoAccess(db, "cleanup") : null;
  try {
    const report = { apply, eligible: [], removed: [], keptReferenced: 0, keptRecent: 0, ignored: 0 };
    const directoryStat = await lstat(directory).catch((err) => {
      if (err.code === "ENOENT") return null;
      throw err;
    });
    if (!directoryStat) return report;
    if (!directoryStat.isDirectory()) throw new Error("The uploads path must be a regular directory");

    const referenced = await listingReferences(db, referencedPhotoNames);

    for (const name of (await readdir(directory)).sort()) {
      if (!managedName.test(name)) {
        report.ignored += 1;
        continue;
      }
      const target = path.join(directory, name);
      const stat = await lstat(target).catch((err) => {
        if (err.code === "ENOENT") return null;
        throw err;
      });
      if (!stat?.isFile()) {
        report.ignored += 1;
        continue;
      }
      if (referenced.has(name.toLowerCase())) {
        report.keptReferenced += 1;
        continue;
      }
      if (Math.max(stat.mtimeMs, stat.ctimeMs) > now - minAgeMs) {
        report.keptRecent += 1;
        continue;
      }
      report.eligible.push(name);
      if (apply) {
        await unlink(target);
        report.removed.push(name);
      }
    }
    return report;
  } finally {
    await release?.();
  }
}

export async function cleanUnusedCloudinaryPhotos({ db, cloud, apply = false, now = Date.now() }) {
  const release = apply ? await reserveListingPhotoAccess(db, "cleanup") : null;
  try {
    const report = { apply, eligible: [], removed: [], keptReferenced: 0, keptRecent: 0, unverified: 0 };
    const referenced = await listingReferences(db, (url) =>
      typeof url === "string" ? cloudinaryPhotoNames(decodePhotoReference(url)) : []);
    const inventory = db.collection(ownedCloudinaryPhotos);
    const candidates = inventory.find({ cloudName: cloud.cloudName, removedAt: { $exists: false } });
    for await (const owned of candidates) {
      if (!ownsCloudinaryReceipt(owned)) {
        report.unverified += 1;
        continue;
      }
      if (referenced.has(owned.name.toLowerCase()) || referenced.has(owned._id.toLowerCase())) {
        report.keptReferenced += 1;
        continue;
      }
      if (owned.recordedAt.getTime() > now - minAgeMs) {
        report.keptRecent += 1;
        continue;
      }
      const remote = await cloud.inspect(owned._id);
      if (remote?.asset_id !== owned._id || remote.public_id !== owned.publicId ||
          remote.resource_type !== "image" || remote.type !== "upload" || remote.version !== owned.version ||
          remote.secure_url !== owned.url) {
        report.unverified += 1;
        continue;
      }

      report.eligible.push(owned._id);
      if (apply) {
        await cloud.remove(owned);
        await inventory.updateOne({ _id: owned._id }, { $set: { removedAt: new Date() } });
        report.removed.push(owned._id);
      }
    }
    return report;
  } finally {
    await release?.();
  }
}
