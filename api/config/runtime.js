const developmentMongo = "mongodb://127.0.0.1:27017/estate";

function requireCompleteGroup(env, names, feature) {
  const count = names.filter((name) => env[name]?.trim()).length;
  if (count !== 0 && count !== names.length) throw new Error(`Configure all ${feature} credentials or leave the integration off`);
}

function validateAppOrigin(value, production) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) ||
        (production && url.protocol !== "https:") || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) throw new Error();
  } catch {
    throw new Error("APP_URL must be a web origin and must use HTTPS in production");
  }
}

export function readRuntimeConfig(env) {
  const production = env.NODE_ENV === "production";
  const signingSecret = env.JWT_SECRET?.trim();
  if (!signingSecret || (production && (Buffer.byteLength(signingSecret) < 32 ||
    signingSecret === "replace-with-a-long-random-secret"))) {
    throw new Error("JWT_SECRET is required and must be a non-placeholder of at least 32 bytes in production");
  }
  const mongoUri = env.MONGO_URI?.trim() || (production ? "" : developmentMongo);
  if (!/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) throw new Error("MONGO_URI must be a MongoDB connection URI");
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be between 1 and 65535");

  requireCompleteGroup(env, ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"], "SMTP");
  requireCompleteGroup(env, ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"], "Cloudinary");
  validateAppOrigin(env.APP_URL, production);
  return { mongoUri, port };
}
