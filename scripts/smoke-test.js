// End-to-end API smoke test. Requires the API and MongoDB to be running.
//
// Usage:
//   npm run test:api
//
// Creates temporary users and listings, exercises auth, roles, listing CRUD,
// filters, and the admin endpoints, then removes everything it created.
import "dotenv/config";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import User from "../api/model/user.model.js";
import Listing from "../api/model/listing.model.js";

const BASE_URL = process.env.API_URL || "http://localhost:3000";
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const password = "smoke-test-password";

const ownerUser = {
  username: `smoke_owner_${suffix}`,
  email: `smoke_owner_${suffix}@example.com`,
  password,
  role: "owner",
};

const buyerUser = {
  username: `smoke_buyer_${suffix}`,
  email: `smoke_buyer_${suffix}@example.com`,
  password,
  role: "buyer",
};

const failures = [];
let ownerCookie = "";
let buyerCookie = "";
const createdListingIds = [];

const expect = (name, condition, detail = "") => {
  if (condition) {
    console.log(`PASS - ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL - ${name}${detail ? `: ${detail}` : ""}`);
  }
};

const request = async (route, { method = "GET", body, cookie } = {}) => {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);

  const nextCookie = setCookies.length
    ? setCookies.map((value) => value.split(";")[0]).join("; ")
    : cookie || "";

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  return { status: res.status, data, cookie: nextCookie };
};

const listingPayload = (overrides) => ({
  name: `Smoke Test ${suffix} Listing`,
  description: `Temporary listing created by the API smoke test ${suffix}.`,
  address: "123 Smoke Test Street",
  regularPrice: 1000,
  discountPrice: "",
  beds: 2,
  baths: 1,
  furnished: false,
  parking: false,
  type: "rent",
  offer: false,
  images: ["https://example.com/smoke-test.jpg"],
  ...overrides,
});

const searchRoute = (overrides = {}) => {
  const params = new URLSearchParams({
    searchTerm: `Smoke Test ${suffix}`,
    limit: "50",
    ...overrides,
  });
  return `/api/listing/get?${params.toString()}`;
};

const run = async () => {
  // 1. Auth: sign up an owner.
  let res = await request("/api/auth/signup", {
    method: "POST",
    body: ownerUser,
  });
  ownerCookie = res.cookie;
  expect("sign up owner", res.status === 201, `status ${res.status}`);
  const ownerId = res.data?._id;

  // 2. Listing CRUD and filters.
  const first = await request("/api/listing/create", {
    method: "POST",
    cookie: ownerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Seaside Apartment`,
      regularPrice: 1500,
      beds: 2,
      baths: 1,
      furnished: true,
    }),
  });
  const second = await request("/api/listing/create", {
    method: "POST",
    cookie: ownerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Downtown Loft`,
      regularPrice: 900,
      beds: 3,
      baths: 2,
      parking: true,
      offer: true,
    }),
  });
  const third = await request("/api/listing/create", {
    method: "POST",
    cookie: ownerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Country House`,
      regularPrice: 2500,
      beds: 4,
      baths: 3,
    }),
  });

  for (const [name, response] of [
    ["Seaside Apartment", first],
    ["Downtown Loft", second],
    ["Country House", third],
  ]) {
    expect(
      `create listing (${name})`,
      response.status === 201,
      `status ${response.status}`,
    );
    if (response.data?._id) createdListingIds.push(response.data._id);
  }

  res = await request(searchRoute());
  expect("list all created listings", res.data?.total === 3, `total ${res.data?.total}`);

  res = await request("/api/listing/mine", { cookie: ownerCookie });
  expect(
    "my listings endpoint",
    res.status === 200 && res.data?.total === 3,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ beds: "3" }));
  expect(
    "filter beds >= 3",
    res.data?.total === 2 &&
      res.data.listings.every((listing) => listing.beds >= 3),
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ minPrice: "1000", maxPrice: "2000" }));
  expect(
    "filter price range",
    res.data?.total === 1 && res.data.listings[0]?.regularPrice === 1500,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ furnished: "true" }));
  expect(
    "filter furnished",
    res.data?.total === 1 && res.data.listings[0]?.furnished === true,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ parking: "true" }));
  expect(
    "filter parking",
    res.data?.total === 1 && res.data.listings[0]?.parking === true,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ offer: "true" }));
  expect(
    "filter offer",
    res.data?.total === 1 && res.data.listings[0]?.offer === true,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ type: "sale" }));
  expect("filter type", res.data?.total === 0, `total ${res.data?.total}`);

  res = await request(searchRoute({ sort: "price_asc" }));
  const prices = (res.data?.listings || []).map((listing) => listing.regularPrice);
  expect(
    "sort price ascending",
    prices.length === 3 && prices[0] <= prices[1] && prices[1] <= prices[2],
    prices.join(", "),
  );

  res = await request(`/api/listing/${createdListingIds[0]}`);
  expect("get listing by id", res.status === 200 && res.data?._id === createdListingIds[0]);

  res = await request(`/api/listing/update/${createdListingIds[0]}`, {
    method: "PUT",
    cookie: ownerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Seaside Apartment Updated`,
      regularPrice: 1600,
      beds: 2,
      baths: 1,
      furnished: true,
    }),
  });
  expect(
    "update listing",
    res.status === 200 && res.data?.regularPrice === 1600,
    `status ${res.status}`,
  );
  expect(
    "update keeps the original owner",
    String(res.data?.userRef) === String(ownerId),
  );

  // 3. Session lifecycle.
  res = await request("/api/auth/signout", {
    method: "POST",
    cookie: ownerCookie,
  });
  ownerCookie = res.cookie;
  expect("sign out", res.status === 200, `status ${res.status}`);

  res = await request("/api/auth/me", { cookie: ownerCookie });
  expect("reject signed out session", res.status === 401, `status ${res.status}`);

  res = await request("/api/auth/signin", {
    method: "POST",
    body: { email: `  ${ownerUser.email.toUpperCase()}  `, password },
  });
  ownerCookie = res.cookie;
  expect("sign in with mixed-case email", res.status === 200, `status ${res.status}`);
  expect("restore user from session", res.data?.email === ownerUser.email);

  // 4. Admin endpoints and the create-admin script.
  execFileSync(
    process.execPath,
    ["scripts/create-admin.js", ownerUser.username, ownerUser.email],
    { cwd: REPO_ROOT, stdio: "pipe" },
  );

  res = await request("/api/auth/me", { cookie: ownerCookie });
  expect("promote user to admin", res.data?.role === "admin", res.data?.role);

  res = await request("/api/admin/users", { cookie: ownerCookie });
  expect(
    "admin can list users",
    res.status === 200 &&
      Array.isArray(res.data) &&
      res.data.some((user) => user._id === ownerId),
    `status ${res.status}`,
  );

  res = await request("/api/auth/signup", {
    method: "POST",
    body: buyerUser,
  });
  buyerCookie = res.cookie;
  expect("sign up buyer", res.status === 201, `status ${res.status}`);
  const buyerId = res.data?._id;

  res = await request(`/api/admin/users/${buyerId}/role`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { role: "agent" },
  });
  expect(
    "admin can change a role",
    res.status === 200 && res.data?.role === "agent",
    `status ${res.status}`,
  );

  res = await request("/api/auth/me", { cookie: buyerCookie });
  expect("role change is persisted", res.data?.role === "agent", res.data?.role);

  res = await request("/api/admin/users", { cookie: buyerCookie });
  expect("non-admin is blocked", res.status === 403, `status ${res.status}`);

  // Admin can edit any listing, but ownership must not change.
  const agentListing = await request("/api/listing/create", {
    method: "POST",
    cookie: buyerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Agent Sale`,
      regularPrice: 300000,
      type: "sale",
    }),
  });
  expect(
    "agent can create a sale listing",
    agentListing.status === 201,
    `status ${agentListing.status}`,
  );
  if (agentListing.data?._id) createdListingIds.push(agentListing.data._id);

  res = await request(`/api/listing/update/${agentListing.data?._id}`, {
    method: "PUT",
    cookie: ownerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Admin Edited`,
      regularPrice: 310000,
      type: "sale",
    }),
  });
  expect(
    "admin can edit any listing",
    res.status === 200 && res.data?.regularPrice === 310000,
    `status ${res.status}`,
  );
  expect(
    "admin edit keeps the original owner",
    String(res.data?.userRef) === String(buyerId),
  );

  // 5. Delete listings through the API.
  for (const id of createdListingIds) {
    res = await request(`/api/listing/delete/${id}`, {
      method: "DELETE",
      cookie: ownerCookie,
    });
    expect(`delete listing ${id.slice(-4)}`, res.status === 200, `status ${res.status}`);
  }

  res = await request(searchRoute());
  expect("listings are deleted", res.data?.total === 0, `total ${res.data?.total}`);
};

const cleanup = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    await Listing.deleteMany({
      $or: [
        { _id: { $in: createdListingIds } },
        { name: new RegExp(`Smoke Test ${suffix}`) },
      ],
    });
    await User.deleteMany({
      email: { $in: [ownerUser.email, buyerUser.email] },
    });
  } finally {
    await mongoose.disconnect();
  }
};

try {
  await run();
} catch (err) {
  failures.push("unexpected error");
  console.error("Unexpected error:", err.message);
} finally {
  await cleanup();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log("\nAll API smoke checks passed.");
}
