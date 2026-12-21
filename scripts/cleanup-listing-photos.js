import "dotenv/config";
import mongoose from "mongoose";
import { UPLOADS_DIR } from "../api/utils/mediaStorage.js";
import { cloudinaryCleanupClient } from "../api/utils/cloudinaryOwnedPhotos.js";
import { cleanUnusedCloudinaryPhotos, cleanUnusedListingPhotos } from "../api/utils/listingPhotoMaintenance.js";

const args = process.argv.slice(2);
if (new Set(args).size !== args.length || args.some((arg) => !["--apply", "--cloudinary"].includes(arg))) {
  console.error("Usage: npm run cleanup:listing-photos -- [--cloudinary] [--apply]");
  process.exitCode = 1;
} else if (!process.env.MONGO_URI?.trim()) {
  console.error("Set MONGO_URI explicitly to the database that owns this upload volume.");
  process.exitCode = 1;
} else {
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    const db = mongoose.connection.db;
    const apply = args.includes("--apply");
    const result = args.includes("--cloudinary")
      ? await cleanUnusedCloudinaryPhotos({ db, cloud: cloudinaryCleanupClient(process.env), apply })
      : await cleanUnusedListingPhotos({ db, directory: UPLOADS_DIR, apply });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    if (error.message === "Listing photo maintenance or a listing writer is active") {
      console.error("Cleanup requires all API instances and listing writers to stop.");
    } else {
      console.error("Photo cleanup stopped. Check the database connection and selected storage settings.");
    }
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
