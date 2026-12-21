export const ownedCloudinaryPhotos = "listingCloudinaryPhotos";
const managedName = /aashiana-listing-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}/gi;
const assetId = /^[a-z\d_-]{16,128}$/i;

export function cloudinaryPhotoNames(reference) {
  const values = [reference];
  // Fetch overlays can embed their source URL as URL-safe base64.
  for (const [, token] of reference.matchAll(/(?:l|u)_fetch:([a-z\d_+/-]{16,2048}={0,2})/gi)) {
    values.push(Buffer.from(token, "base64url").toString("utf8"));
  }
  return values.flatMap((value) => [
    ...(value.toLowerCase().match(managedName) || []),
    ...(value.toLowerCase().match(/[a-f\d]{32}/g) || []),
  ]);
}

export function ownsCloudinaryReceipt(owned) {
  if (typeof owned?._id !== "string" || !assetId.test(owned._id) ||
      typeof owned.name !== "string" || typeof owned.publicId !== "string" ||
      owned.publicId.split("/").at(-1) !== owned.name ||
      cloudinaryPhotoNames(owned.name)[0] !== owned.name ||
      !Number.isFinite(owned.version) || !(owned.recordedAt instanceof Date) ||
      !Number.isFinite(owned.recordedAt.getTime())) return false;
  try {
    const url = new URL(owned.url);
    return url.protocol === "https:" && !url.username && !url.password &&
      cloudinaryPhotoNames(decodeURIComponent(url.pathname)).includes(owned.name);
  } catch {
    return false;
  }
}

export function verifyCloudinaryUpload(data, cloudName, name) {
  const receipt = {
    _id: data.asset_id, cloudName, name, publicId: data.public_id,
    url: data.secure_url, version: data.version, recordedAt: new Date(),
  };
  if (data.resource_type !== "image" || data.type !== "upload" || data.existing === true ||
      !ownsCloudinaryReceipt(receipt)) throw new Error("Cloudinary upload identity could not be verified");
  return receipt;
}

export function cloudinaryCleanupClient(env, request = fetch) {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = env;
  if (!cloudName || !/^[\w-]+$/.test(cloudName) || !key || !secret) {
    throw new Error("Cloudinary cleanup requires the configured upload account");
  }
  const base = `https://api.cloudinary.com/v1_1/${cloudName}/resources`;
  const authorization = "Basic " + Buffer.from(`${key}:${secret}`).toString("base64");
  const call = (url, options = {}) => request(url, {
    ...options,
    headers: { Authorization: authorization, ...options.headers },
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  return {
    cloudName,
    async inspect(id) {
      const response = await call(`${base}/${encodeURIComponent(id)}`);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Cloudinary ownership check failed");
      return response.json();
    },
    async remove(owned) {
      const response = await call(base, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset_ids: [owned._id], invalidate: true }),
      });
      if (!response.ok) throw new Error("Cloudinary deletion failed");
      const result = await response.json();
      if (result.deleted?.[owned._id] !== "deleted" && result.deleted?.[owned.publicId] !== "deleted") {
        throw new Error("Cloudinary did not confirm deletion");
      }
    },
  };
}
