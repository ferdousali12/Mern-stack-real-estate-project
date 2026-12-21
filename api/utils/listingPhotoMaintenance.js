import { randomUUID } from "node:crypto";
import { lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";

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

function referencedPhotoNames(value) {
  if (typeof value !== "string") return [];
  // Decode individual escapes conservatively. This also handles legacy absolute
  // URLs, escaped file names, and URLs with queries or fragments.
  const unescape = (text) => text.replace(/%([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  const decoded = unescape(unescape(value));
  return decoded.toLowerCase().match(new RegExp(photoName, "g")) || [];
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

    const referenced = new Set();
    const listings = db.collection("listings").find({}, { projection: { _id: 0, images: 1 } });
    for await (const { images } of listings) {
      for (const url of Array.isArray(images) ? images : [images]) {
        for (const name of referencedPhotoNames(url)) referenced.add(name);
      }
    }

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
