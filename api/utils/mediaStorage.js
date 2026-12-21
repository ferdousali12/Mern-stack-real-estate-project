import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { ownedCloudinaryPhotos, verifyCloudinaryUpload } from "./cloudinaryOwnedPhotos.js";

export const UPLOADS_DIR = path.resolve(process.cwd(), "api/uploads");
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES_PER_LISTING = 10;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Inspect the actual file bytes instead of trusting the extension or the
 * browser-provided MIME type.
 */
export const detectImageType = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  return null;
};

export const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );

const signParams = (params, secret) => {
  const serialized = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto
    .createHash("sha1")
    .update(`${serialized}${secret}`)
    .digest("hex");
};

const uploadToCloudinary = async (file, type) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  const timestamp = Math.round(Date.now() / 1000);
  const name = `aashiana-listing-${crypto.randomUUID()}`;
  const params = { timestamp, public_id: name, overwrite: false };
  const folder = process.env.CLOUDINARY_FOLDER?.trim();
  if (folder) params.folder = folder;

  const signature = signParams(params, secret);

  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: type.mime }),
    `upload.${type.ext}`,
  );
  form.append("api_key", apiKey);
  for (const [key, value] of Object.entries(params)) form.append(key, String(value));
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form, redirect: "error", signal: AbortSignal.timeout(30_000) },
  );
  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.secure_url) {
    throw Object.assign(new Error("Cloudinary upload failed"), { statusCode: 502 });
  }

  const owned = verifyCloudinaryUpload(data, cloudName, name);
  await mongoose.connection.db.collection(ownedCloudinaryPhotos).insertOne(owned);
  return { url: owned.url, storage: "cloudinary", publicId: owned.publicId };
};

const uploadToDisk = async (file, type) => {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${type.ext}`;
  await fs.writeFile(path.join(UPLOADS_DIR, filename), file.buffer);
  return { url: `/uploads/${filename}`, storage: "local", publicId: null };
};

export const storeImage = async (file) => {
  const type = detectImageType(file.buffer);

  if (!type || !ALLOWED_IMAGE_TYPES.includes(type.mime)) {
    const error = new Error("Only JPG, PNG, and WEBP images are allowed");
    error.statusCode = 400;
    throw error;
  }

  if (isCloudinaryConfigured()) {
    return uploadToCloudinary(file, type);
  }

  return uploadToDisk(file, type);
};

const deleteLocalFile = async (url) => {
  const filename = path.basename(String(url));
  if (!filename) return;

  try {
    await fs.unlink(path.join(UPLOADS_DIR, filename));
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.error("Could not delete local image");
    }
  }
};

const destroyCloudinaryImage = async (publicId) => {
  if (!isCloudinaryConfigured() || !publicId) return;

  const timestamp = Math.round(Date.now() / 1000);
  const signature = signParams({ public_id: publicId, timestamp }, process.env.CLOUDINARY_API_SECRET);

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("api_key", process.env.CLOUDINARY_API_KEY);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/destroy`,
      { method: "POST", body: form },
    );
    if (!response.ok) console.error("[media] Cloudinary cleanup failed", response.status);
  } catch {
    console.error("[media] Cloudinary cleanup request failed");
  }
};

// Roll back files created by the current upload. Listing URLs can be shared
// between listings and do not prove ownership of the stored file.
export const discardStoredImage = async ({ storage, url, publicId }) => {
  if (storage === "local") await deleteLocalFile(url);
  if (storage === "cloudinary") await destroyCloudinaryImage(publicId);
};
