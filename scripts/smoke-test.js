import "dotenv/config";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import User from "../api/model/user.model.js";
import Listing from "../api/model/listing.model.js";
import Inquiry from "../api/model/inquiry.model.js";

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

const request = async (route, { method = "GET", body, cookie, headers: extraHeaders } = {}) => {
  const headers = { ...(extraHeaders || {}) };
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
  location: {
    country: "PK",
    region: "Khyber Pakhtunkhwa",
    city: "Peshawar",
    area: "Hayatabad",
    street: "123 Smoke Test Street",
    postalCode: "25000",
    coordinates: { lat: 34.0151, lng: 71.5249 },
  },
  regularPrice: 1000,
  discountPrice: "",
  currency: "USD",
  beds: 2,
  baths: 1,
  furnished: false,
  parking: false,
  type: "rent",
  offer: false,
  propertyKind: "apartment",
  listingStatus: "active",
  rentPeriod: "month",
  amenities: ["security"],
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
  // 0. Health check: the API and its database connection should be live.
  let res = await request("/api/health");
  expect(
    "health endpoint reports a live database",
    res.status === 200 && res.data?.success === true && res.data?.db === true,
    `status ${res.status} db=${res.data?.db}`,
  );

  // 1. Auth: sign up an owner.
  res = await request("/api/auth/signup", {
    method: "POST",
    body: ownerUser,
  });
  ownerCookie = res.cookie;
  expect("sign up owner", res.status === 201, `status ${res.status}`);
  const ownerId = res.data?._id;

  // 1b. Rates endpoint (free provider, cached/fallback is acceptable).
  res = await request("/api/rates");
  expect(
    "rates endpoint returns usd base",
    res.status === 200 && res.data?.base === "USD" && Number(res.data?.rates?.USD) === 1,
    `status ${res.status}`,
  );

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
      propertyKind: "apartment",
      rentPeriod: "month",
      areaSqm: 120,
      floors: 2,
      yearBuilt: 2020,
      furnishing: "furnished",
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
      propertyKind: "apartment",
      rentPeriod: "week",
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
      propertyKind: "villa",
      rentPeriod: "month",
      location: {
        country: "AE",
        region: "Dubai",
        city: "Dubai",
        area: "Marina",
        street: "1 Marina Walk",
        postalCode: "00000",
        coordinates: { lat: 25.2048, lng: 55.2708 },
      },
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

  expect(
    "created listing stores currency and priceUsd",
    first.data?.currency === "USD" && Number(first.data?.priceUsd) === 1500,
    `currency=${first.data?.currency} priceUsd=${first.data?.priceUsd}`,
  );
  expect(
    "owner submissions start pending",
    first.data?.listingStatus === "pending",
    `status=${first.data?.listingStatus}`,
  );
  expect(
    "created listing stores phase-3 fields",
    first.data?.propertyKind === "apartment" &&
      first.data?.rentPeriod === "month" &&
      Number(first.data?.areaSqm) === 120 &&
      Number(first.data?.floors) === 2 &&
      Number(first.data?.yearBuilt) === 2020,
  );

  res = await request(searchRoute());
  expect(
    "pending listings are hidden from public search",
    res.data?.total === 0,
    `total ${res.data?.total}`,
  );

  // Promote the owner to admin, then approve the pending submissions.
  execFileSync(
    process.execPath,
    ["scripts/create-admin.js", ownerUser.username, ownerUser.email],
    { cwd: REPO_ROOT, stdio: "pipe" },
  );

  res = await request("/api/auth/me", { cookie: ownerCookie });
  expect("owner account is promoted to admin", res.data?.role === "admin", res.data?.role);

  for (const id of createdListingIds) {
    res = await request(`/api/listing/${id}/status`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { status: "active" },
    });
    expect(
      `admin can approve listing ${id.slice(-4)}`,
      res.status === 200 && res.data?.listingStatus === "active",
      `status ${res.status}`,
    );
  }

  res = await request(searchRoute());
  expect("list all approved listings", res.data?.total === 3, `total ${res.data?.total}`);

  // 2a. Contact card: safe public poster fields, then phone reveal.
  const publicListingId = createdListingIds[0];

  res = await request("/api/auth/me", { cookie: ownerCookie });
  const posterId = res.data?._id;

  res = await request(`/api/user/${posterId}/update`, {
    method: "PUT",
    cookie: ownerCookie,
    body: {
      phone: "+923001234567",
      agencyName: "Smoke Realty",
      languages: ["English", "Urdu"],
    },
  });
  expect(
    "save poster contact fields",
    res.status === 200 &&
      res.data?.phone === "+923001234567" &&
      res.data?.agencyName === "Smoke Realty",
    `status ${res.status}`,
  );

  res = await request(`/api/listing/${publicListingId}/public`);
  const posterKeys = Object.keys(res.data?.poster || {});
  expect(
    "public listing shows safe poster fields only",
    res.status === 200 &&
      res.data?.poster?.agencyName === "Smoke Realty" &&
      res.data?.poster?.hasPhone === true &&
      !posterKeys.includes("phone") &&
      !posterKeys.includes("email") &&
      !posterKeys.includes("password"),
    `status ${res.status} keys=${posterKeys.join(",")}`,
  );

  res = await request(`/api/listing/${publicListingId}/reveal-phone`, {
    method: "POST",
    body: {},
  });
  expect(
    "reveal phone returns the poster number",
    res.status === 200 &&
      res.data?.phone === "+923001234567" &&
      res.data?.phoneReveals === 1,
    `status ${res.status} reveals=${res.data?.phoneReveals}`,
  );

  // 2b. Public inquiries: honeypot, duplicate rule, and rate limiting.
  const inquiryBody = {
    listingId: createdListingIds[0],
    name: `Smoke Buyer ${suffix}`,
    phone: "+923001234567",
    email: `smoke_inquiry_${suffix}@example.com`,
    message: "Is this listing still available?",
    website: "",
  };

  res = await request("/api/inquiry", {
    method: "POST",
    body: { ...inquiryBody, website: "http://spam.example" },
    headers: { "x-forwarded-for": `hp-${suffix}` },
  });
  expect(
    "inquiry honeypot is silently accepted",
    res.status === 200 && res.data?.success === true && !res.data?.duplicate,
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: inquiryBody,
    headers: { "x-forwarded-for": `dup-${suffix}` },
  });
  expect("create inquiry", res.status === 201, `status ${res.status}`);

  res = await request("/api/inquiry", {
    method: "POST",
    body: inquiryBody,
    headers: { "x-forwarded-for": `dup-${suffix}` },
  });
  expect(
    "duplicate inquiry within 7 days is merged",
    res.status === 200 && res.data?.duplicate === true,
    `status ${res.status} duplicate=${res.data?.duplicate}`,
  );

  res = await request(
    `/api/inquiry?listingId=${createdListingIds[0]}&search=${encodeURIComponent(
      `Smoke Buyer ${suffix}`,
    )}`,
    { cookie: ownerCookie },
  );
  expect(
    "honeypot did not create an inquiry record",
    res.status === 200 && res.data?.total === 1,
    `status ${res.status} total=${res.data?.total}`,
  );

  const rateLimitKey = `rate-${suffix}`;
  for (let index = 0; index < 5; index += 1) {
    res = await request("/api/inquiry", {
      method: "POST",
      body: inquiryBody,
      headers: { "x-forwarded-for": rateLimitKey },
    });
  }
  expect(
    "fifth inquiry in the window is still accepted",
    res.status === 200 || res.status === 201,
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: inquiryBody,
    headers: { "x-forwarded-for": rateLimitKey },
  });
  expect(
    "inquiry rate limit blocks the sixth request",
    res.status === 429,
    `status ${res.status}`,
  );

  res = await request("/api/locations/countries");
  expect(
    "location countries endpoint",
    res.status === 200 && Array.isArray(res.data),
    `status ${res.status}`,
  );

  const seededCountry = Array.isArray(res.data) ? res.data[0]?.code : "";

  if (seededCountry) {
    res = await request(
      `/api/locations/regions?country=${encodeURIComponent(seededCountry)}`,
    );
    expect(
      "location regions endpoint",
      res.status === 200 && Array.isArray(res.data),
      `status ${res.status}`,
    );

    const seededRegion = Array.isArray(res.data) ? res.data[0]?.id : "";

    if (seededRegion) {
      res = await request(
        `/api/locations/cities?region=${encodeURIComponent(seededRegion)}`,
      );
      expect(
        "location cities endpoint",
        res.status === 200 && Array.isArray(res.data),
        `status ${res.status}`,
      );
    }
  }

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

  res = await request(searchRoute({ propertyKind: "villa" }));
  expect(
    "filter propertyKind",
    res.data?.total === 1 && res.data.listings[0]?.propertyKind === "villa",
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ rentPeriod: "week" }));
  expect(
    "filter rentPeriod",
    res.data?.total === 1 && res.data.listings[0]?.rentPeriod === "week",
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ country: "PK" }));
  expect(
    "filter by country",
    res.data?.total === 2,
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ country: "AE" }));
  expect(
    "filter by a second country",
    res.data?.total === 1 && res.data.listings[0]?.location?.city === "Dubai",
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ city: "Peshawar" }));
  expect(
    "filter by city",
    res.data?.total === 2,
    `total ${res.data?.total}`,
  );

  res = await request(
    searchRoute({ lat: "34.0151", lng: "71.5249", radiusKm: "25" }),
  );
  expect(
    "near-me radius search",
    res.data?.total === 2,
    `total ${res.data?.total}`,
  );

  res = await request(
    searchRoute({ lat: "25.2048", lng: "55.2708", radiusKm: "25" }),
  );
  expect(
    "near-me radius excludes other countries",
    res.data?.total === 1 && res.data.listings[0]?.location?.country === "AE",
    `total ${res.data?.total}`,
  );

  res = await request(searchRoute({ sort: "price_asc" }));
  const prices = (res.data?.listings || []).map((listing) => listing.regularPrice);
  expect(
    "sort price ascending",
    prices.length === 3 && prices[0] <= prices[1] && prices[1] <= prices[2],
    prices.join(", "),
  );

  // Currency-aware price filter: same USD amount expressed as USD.
  res = await request(
    searchRoute({ minPrice: "1000", maxPrice: "2000", priceCurrency: "USD" }),
  );
  expect(
    "currency-aware price filter",
    res.data?.total === 1 && res.data.listings[0]?.regularPrice === 1500,
    `total ${res.data?.total}`,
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
      propertyKind: "apartment",
      rentPeriod: "month",
      currency: "USD",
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

  // 3b. Preferred currency saved to profile.
  res = await request(`/api/user/${ownerId}/update`, {
    method: "PUT",
    cookie: ownerCookie,
    body: { preferredCurrency: "AED" },
  });
  expect(
    "update preferred currency",
    res.status === 200 && res.data?.preferredCurrency === "AED",
    `status ${res.status} currency=${res.data?.preferredCurrency}`,
  );

  // 4. Admin endpoints.
  res = await request("/api/auth/me", { cookie: ownerCookie });
  expect("promoted account can moderate", res.data?.role === "admin", res.data?.role);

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
  const agentListingId = agentListing.data?._id;

  expect(
    "agent submissions start pending",
    agentListing.data?.listingStatus === "pending",
    `status=${agentListing.data?.listingStatus}`,
  );

  const agentSearchRoute = `/api/listing/get?${new URLSearchParams({
    searchTerm: `Smoke Test ${suffix} Agent Sale`,
    limit: "50",
  }).toString()}`;

  res = await request(agentSearchRoute);
  expect(
    "pending listing is hidden from the public feed",
    res.data?.total === 0,
    `total ${res.data?.total}`,
  );

  res = await request(`/api/listing/${agentListingId}`, { cookie: buyerCookie });
  expect(
    "poster can open their own pending listing",
    res.status === 200 && res.data?.listingStatus === "pending",
    `status ${res.status}`,
  );

  res = await request(`/api/listing/${agentListingId}`, { cookie: ownerCookie });
  expect(
    "admin can open a pending listing",
    res.status === 200,
    `status ${res.status}`,
  );

  res = await request(`/api/listing/${agentListingId}/status`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { status: "active" },
  });
  expect(
    "admin approves the pending agent listing",
    res.status === 200 && res.data?.listingStatus === "active",
    `status ${res.status}`,
  );

  res = await request(agentSearchRoute);
  expect(
    "approved listing appears in the public feed",
    res.data?.total === 1,
    `total ${res.data?.total}`,
  );

  // 5b. Favorites: toggle on, confirm the saved list, toggle off.
  const favoriteRoute = `/api/listing/${agentListingId}/favorite`;

  res = await request(favoriteRoute, { method: "POST", cookie: ownerCookie });
  expect(
    "favorite a listing",
    res.status === 200 &&
      res.data?.favorited === true &&
      res.data?.favoriteCount === 1,
    `status ${res.status} favorited=${res.data?.favorited} count=${res.data?.favoriteCount}`,
  );

  res = await request("/api/user/favorites", { cookie: ownerCookie });
  expect(
    "saved list includes the favorited listing",
    res.status === 200 &&
      res.data?.ids?.includes(agentListingId) &&
      res.data?.listings?.some((listing) => listing._id === agentListingId),
    `status ${res.status} ids=${res.data?.ids?.length}`,
  );

  res = await request(favoriteRoute, { method: "POST", cookie: ownerCookie });
  expect(
    "unfavorite the listing",
    res.status === 200 &&
      res.data?.favorited === false &&
      res.data?.favoriteCount === 0,
    `status ${res.status} favorited=${res.data?.favorited} count=${res.data?.favoriteCount}`,
  );

  res = await request(favoriteRoute, { method: "POST" });
  expect("guests cannot favorite", res.status === 401, `status ${res.status}`);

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
    await Inquiry.deleteMany({
      $or: [
        { listingRef: { $in: createdListingIds } },
        { email: new RegExp(`smoke_inquiry_${suffix}`, "i") },
      ],
    });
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
