import "dotenv/config";
import mongoose from "mongoose";
import { UPLOADS_DIR } from "../api/utils/mediaStorage.js";
import { cleanUnusedListingPhotos } from "../api/utils/listingPhotoMaintenance.js";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--apply")) {
  console.error("Usage: npm run cleanup:listing-photos -- [--apply]");
  process.exitCode = 1;
} else if (!process.env.MONGO_URI?.trim()) {
  console.error("Set MONGO_URI explicitly to the database that owns this upload volume.");
  process.exitCode = 1;
} else {
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    const result = await cleanUnusedListingPhotos({
      db: mongoose.connection.db, directory: UPLOADS_DIR, apply: args[0] === "--apply",
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    if (error.message === "Listing photo maintenance or a listing writer is active") {
      console.error("Cleanup requires all API instances and listing writers to stop.");
    } else {
      console.error("Photo cleanup stopped. Check the database connection and upload directory.");
    }
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
