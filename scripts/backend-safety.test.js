import assert from "node:assert/strict";
import { test } from "node:test";
import { readRuntimeConfig } from "../api/config/runtime.js";
import { apiError } from "../api/middleware/apiError.js";

const production = {
  NODE_ENV: "production",
  JWT_SECRET: "runtime-fixture-key-not-used-for-deployment",
  MONGO_URI: "mongodb://localhost/aashiana_test",
  APP_URL: "https://staging.example.test",
};

test("production rejects missing or placeholder secrets, local fallback, and partial integrations", () => {
  assert.throws(() => readRuntimeConfig({ ...production, JWT_SECRET: "" }), /JWT_SECRET/);
  assert.throws(() => readRuntimeConfig({ ...production, JWT_SECRET: "replace-with-a-long-random-secret" }), /JWT_SECRET/);
  assert.throws(() => readRuntimeConfig({ ...production, MONGO_URI: undefined }), /MONGO_URI/);
  assert.throws(() => readRuntimeConfig({ ...production, SMTP_HOST: "localhost" }), /SMTP/);
  assert.throws(() => readRuntimeConfig({ ...production, CLOUDINARY_API_KEY: "fixture" }), /Cloudinary/);
  assert.throws(() => readRuntimeConfig({ ...production, APP_URL: "http://localhost" }), /HTTPS/);
  assert.equal(readRuntimeConfig({ ...production, PORT: "3100" }).port, 3100);
});

test("unexpected errors hide sensitive details while preserving validation messages", () => {
  const res = { set(key, value) { this[key] = value; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
  apiError(new Error("sensitive driver details"), {}, res, assert.fail);
  assert.equal(res.code, 500);
  assert.equal(res.data.message, "Internal Server Error");
  assert.equal(res.data.requestId, res["X-Request-Id"]);
  apiError(Object.assign(new Error("Choose a category"), { statusCode: 400 }), {}, res, assert.fail);
  assert.equal(res.data.message, "Choose a category");
});
