import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import User from "../api/model/user.model.js";
import Listing from "../api/model/listing.model.js";
import Inquiry from "../api/model/inquiry.model.js";
import Company from "../api/model/company.model.js";
import CompanyInvite from "../api/model/companyInvite.model.js";
import Report from "../api/model/report.model.js";
import ProviderProfile from "../api/model/providerProfile.model.js";
import ServiceRequest from "../api/model/serviceRequest.model.js";
import Quote from "../api/model/quote.model.js";
import Review from "../api/model/review.model.js";
import Tenancy from "../api/model/tenancy.model.js";
import TenancyDocument from "../api/model/tenancyDocument.model.js";

const BASE_URL = process.env.API_URL || "http://localhost:3000";
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const testClient = (host) => `198.18.${Number(suffix.slice(-6)) % 256}.${host}`;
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
const landlordUser = {
  username: `smoke_landlord_${suffix}`,
  email: `smoke_landlord_${suffix}@example.com`,
  password,
  role: "owner",
};
const providerUser = {
  username: `smoke_provider_${suffix}`,
  email: `smoke_provider_${suffix}@example.com`,
  password,
  role: "provider",
};
const secondServiceProvider = {
  username: `smoke_secondpro_${suffix}`,
  email: `smoke_secondpro_${suffix}@example.com`,
  password,
  role: "provider",
};

const companyOwnerUser = {
  username: `smoke_co_${suffix}`,
  email: `smoke_co_${suffix}@example.com`,
  password,
  role: "company",
};

const companyAgentUser = {
  username: `smoke_cagent_${suffix}`,
  email: `smoke_cagent_${suffix}@example.com`,
  password,
  role: "buyer",
};

const otherCompanyOwnerUser = {
  username: `smoke_co2_${suffix}`,
  email: `smoke_co2_${suffix}@example.com`,
  password,
  role: "company",
};

const outsiderUser = {
  username: `smoke_outsider_${suffix}`,
  email: `smoke_outsider_${suffix}@example.com`,
  password,
  role: "agent",
};

const expiredInviteUser = {
  username: `smoke_expired_${suffix}`,
  email: `smoke_expired_${suffix}@example.com`,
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

  return { status: res.status, data, cookie: nextCookie, headers: res.headers };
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

  const integerPage = await request(searchRoute({ limit: "1", startIndex: "1" }));
  const fractionalPage = await request(searchRoute({ limit: "1.5", startIndex: "1.5" }));
  expect(
    "listing pagination normalizes fractional limits and offsets",
    fractionalPage.status === 200 &&
      fractionalPage.data?.listings?.length === 1 &&
      fractionalPage.data.listings[0]._id === integerPage.data?.listings?.[0]?._id,
  );

  await Listing.updateMany(
    { _id: { $in: createdListingIds } },
    { $set: { createdAt: new Date("2026-01-01T00:00:00.000Z") } },
    { timestamps: false },
  );
  const firstPage = await request(searchRoute({ limit: "2", sort: "createdAt_asc" }));
  const nextPage = await request(searchRoute({ limit: "2", startIndex: "2", sort: "createdAt_asc" }));
  const pageIds = [firstPage, nextPage].flatMap((page) => page.data?.listings?.map((listing) => listing._id) || []);
  expect(
    "listing pagination keeps timestamp ties in a stable order",
    pageIds.join(",") === [...createdListingIds].sort().join(","),
  );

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

  const rentalPath = `/api/listing/${createdListingIds[0]}`;
  const confirmRental = (cookie) => request(rentalPath + "/availability", { method: "PATCH", cookie });
  expect("guests cannot confirm rental availability", (await confirmRental()).status === 401);
  const rentalCosts = await request(`/api/listing/update/${createdListingIds[0]}`, {
    method: "PUT", cookie: ownerCookie, body: { rentalDeposit: 500.25, rentalAgentFee: 0 },
  });
  expect("rental costs distinguish an explicit zero fee from missing data",
    rentalCosts.status === 200 && rentalCosts.data?.rentalDeposit === 500.25 && rentalCosts.data?.rentalAgentFee === 0);
  const confirmed = await confirmRental(ownerCookie);
  const publicRental = await request(rentalPath + "/public");
  expect("a rental owner can publish a server-recorded availability confirmation",
    confirmed.status === 200 && Boolean(confirmed.data?.availabilityConfirmedAt) &&
    publicRental.data?.listing?.availabilityConfirmedAt === confirmed.data?.availabilityConfirmedAt);
  const cleared = await request(`/api/listing/update/${createdListingIds[0]}`, {
    method: "PUT", cookie: ownerCookie, body: { rentalAgentFee: "" },
  });
  expect("a rental owner can clear an optional fee", cleared.status === 200 && cleared.data?.rentalAgentFee == null);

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
    headers: { "x-forwarded-for": testClient(11) },
  });
  expect(
    "inquiry honeypot is silently accepted",
    res.status === 200 && res.data?.success === true && !res.data?.duplicate,
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: inquiryBody,
    headers: { "x-forwarded-for": testClient(12) },
  });
  expect("create inquiry", res.status === 201, `status ${res.status}`);

  res = await request("/api/inquiry", {
    method: "POST",
    body: inquiryBody,
    headers: { "x-forwarded-for": testClient(12) },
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

  const rateLimitKey = testClient(13);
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
    headers: { "x-forwarded-for": `${testClient(99)}, ${rateLimitKey}` },
  });
  expect(
    "inquiry rate limit blocks the sixth request despite an untrusted forwarding value",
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
  const oldCookie = ownerCookie;
  const foreignSignOut = await request("/api/auth/signout", {
    method: "POST", cookie: oldCookie, headers: { Origin: "https://unrelated.example.test" },
  });
  expect("a browser sign-out from another origin is denied without clearing the session",
    foreignSignOut.status === 403 && !foreignSignOut.headers.has("set-cookie") &&
    (await request("/api/auth/me", { cookie: oldCookie })).status === 200);

  const malformedSignin = await request("/api/auth/signin", {
    method: "POST", body: { email: { address: ownerUser.email }, password },
  });
  expect("sign-in requires a scalar email before querying MongoDB", malformedSignin.status === 400);

  const addressList = `first_${suffix}@example.com,second_${suffix}@example.com`;
  const invalidSignup = await request("/api/auth/signup", {
    method: "POST", body: { username: `smoke_invalid_mail_${suffix}`, email: addressList, password },
  });
  const invalidRecovery = await request("/api/auth/forgot-password", {
    method: "POST", body: { email: addressList },
  });
  expect("account creation and recovery require a single email address",
    invalidSignup.status === 400 && invalidRecovery.status === 400);

  const parallelOwnerSession = await request("/api/auth/signin", {
    method: "POST", body: { email: ownerUser.email, password },
  });
  res = await request("/api/auth/signout", {
    method: "POST",
    cookie: ownerCookie,
  });
  ownerCookie = res.cookie;
  expect("sign out", res.status === 200, `status ${res.status}`);

  res = await request("/api/auth/me", { cookie: oldCookie });
  expect("server rejects the original signed-out session", res.status === 401, `status ${res.status}`);
  expect("sign-out preserves another active session for the same account",
    (await request("/api/auth/me", { cookie: parallelOwnerSession.cookie })).status === 200);
  const wrong = await request("/api/auth/signin", {
    method: "POST", body: { email: ownerUser.email, password: "wrong-password" },
  });
  const unknown = await request("/api/auth/signin", {
    method: "POST", body: { email: `unknown_${suffix}@example.com`, password: "wrong-password" },
  });
  expect("invalid sign-in responses do not disclose account existence",
    wrong.status === 401 && unknown.status === 401 && wrong.data?.message === unknown.data?.message);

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
    body: { preferredCurrency: "AED", role: "buyer", status: "disabled" },
  });
  expect(
    "profile saves preferences and keeps role and status server-controlled",
    res.status === 200 && res.data?.preferredCurrency === "AED" &&
      res.data?.role === "admin" && res.data?.status === "active" &&
      res.headers.get("cache-control") === "private, no-store" && !("password" in res.data),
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

  const otherProfile = await request(`/api/user/${ownerId}/update`, {
    method: "PUT", cookie: buyerCookie, body: { preferredCurrency: "USD" },
  });
  const missingProfileBody = await request(`/api/user/${buyerId}/update`, {
    method: "PUT", cookie: buyerCookie,
  });
  const malformedProfile = await request(`/api/user/${buyerId}/update`, {
    method: "PUT", cookie: buyerCookie, body: { email: { address: buyerUser.email } },
  });
  expect("profile changes require the owning session and valid field types",
    otherProfile.status === 403 && missingProfileBody.status === 400 && malformedProfile.status === 400);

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
  expect("another seller cannot confirm availability", (await confirmRental(buyerCookie)).status === 403);

  res = await request("/api/admin/users", { cookie: buyerCookie });
  expect("non-admin is blocked", res.status === 403, `status ${res.status}`);

  res = await request(`/api/inquiry?search=${encodeURIComponent(inquiryBody.email)}`, {
    cookie: buyerCookie,
  });
  expect(
    "standalone agent inbox search excludes another owner's inquiries",
    res.status === 200 && res.data?.total === 0 && res.data?.inquiries?.length === 0,
    `status ${res.status} total=${res.data?.total}`,
  );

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

  const changeAgentStatus = (status) => request(`/api/listing/${agentListingId}/status`, {
    method: "PATCH", cookie: buyerCookie, body: { status },
  });
  expect("only a live listing can be marked sold", (await changeAgentStatus("sold")).status === 403);
  const archivedBeforeApproval = await changeAgentStatus("archived");
  expect("a seller can archive a pending listing without making it eligible for reactivation",
    archivedBeforeApproval.status === 200 && archivedBeforeApproval.data?.sellerMayReactivate !== true);
  expect("an archived listing without approval stays private",
    (await changeAgentStatus("active")).status === 403 &&
    (await request(`/api/listing/${agentListingId}/public`)).status === 404);

  res = await request(`/api/listing/${agentListingId}/status`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { status: "active" },
  });
  expect(
    "admin can approve the private agent listing",
    res.status === 200 && res.data?.listingStatus === "active",
    `status ${res.status}`,
  );

  res = await request(agentSearchRoute);
  expect(
    "approved listing appears in the public feed",
    res.data?.total === 1,
    `total ${res.data?.total}`,
  );

  const sellerArchive = await changeAgentStatus("archived");
  expect("an approved listing can be archived and reactivated by its seller",
    sellerArchive.data?.sellerMayReactivate === true &&
    (await changeAgentStatus("active")).data?.listingStatus === "active");

  if (process.env.TEST_LOCAL_LISTING_UPLOADS === "1") {
    const photo = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLyoAAAAASUVORK5CYII=", "base64");
    const uploadPhoto = (cookie, withField = false) => {
      const form = new FormData();
      form.set("images", new Blob([photo], { type: "image/png" }), "property.png");
      if (withField) form.set("unexpected", "text");
      return fetch(BASE_URL + "/api/listing/upload", { method: "POST", headers: cookie ? { Cookie: cookie } : {}, body: form });
    };
    expect("guests cannot upload listing photos", (await uploadPhoto()).status === 401);
    expect("listing photo uploads reject unrelated multipart fields", (await uploadPhoto(buyerCookie, true)).status === 400);
    const upload = await uploadPhoto(buyerCookie);
    const { images = [] } = await upload.json();
    const [photoUrl] = images;
    expect("an eligible seller can upload a local listing photo", upload.status === 201 && photoUrl?.startsWith("/uploads/"));
    if (photoUrl?.startsWith("/uploads/")) {
      const imageResponse = await fetch(BASE_URL + photoUrl);
      expect("public listing photos are served with nosniff", imageResponse.status === 200 &&
        imageResponse.headers.get("X-Content-Type-Options") === "nosniff");
      await request(`/api/listing/update/${agentListingId}`, { method: "PUT", cookie: buyerCookie, body: { images: [photoUrl] } });
      const detached = await request(`/api/listing/update/${agentListingId}`, { method: "PUT", cookie: buyerCookie, body: { images: [] } });
      const retained = await fetch(BASE_URL + photoUrl);
      expect("detaching an image does not delete the stored media", detached.status === 200 &&
        retained.status === 200 && photo.equals(Buffer.from(await retained.arrayBuffer())));
    }
  }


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

  // 6. Company workspace: one company per owner, invitations, shared inbox
  // and strict isolation between agencies.
  res = await request("/api/auth/signup", {
    method: "POST",
    body: companyOwnerUser,
  });
  let companyOwnerCookie = res.cookie;
  const companyOwnerId = res.data?._id;
  expect(
    "sign up company owner",
    res.status === 201 && res.data?.role === "company",
    `status ${res.status} role=${res.data?.role}`,
  );

  const companyPayload = {
    name: `Smoke Agency ${suffix}`,
    description: "Agency created by the API smoke test.",
    city: "Peshawar",
    country: "PK",
    phone: "+923001112222",
    email: `agency_${suffix}@example.com`,
  };

  res = await request("/api/company/me", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: companyPayload,
  });
  const companyId = res.data?._id;
  const companySlug = res.data?.slug;
  expect(
    "company owner can create one company",
    res.status === 201 && Boolean(companyId) && Boolean(companySlug),
    `status ${res.status}`,
  );

  res = await request("/api/company/me", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: { ...companyPayload, name: `${companyPayload.name} Duplicate` },
  });
  expect(
    "one company per owner",
    res.status === 409,
    `status ${res.status}`,
  );

  res = await request(`/api/admin/companies/${companyId}/approval`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { approvalStatus: "approved" },
  });
  expect(
    "admin approves the company",
    res.status === 200 && res.data?.approvalStatus === "approved",
    `status ${res.status}`,
  );

  res = await request("/api/company/me", { cookie: companyOwnerCookie });
  expect(
    "owner sees a manager workspace",
    res.status === 200 &&
      res.data?._id === companyId &&
      res.data?.isManager === true,
    `status ${res.status}`,
  );

  // 6a. Invitation link with a seven-day expiry.
  res = await request("/api/company/me/members", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: { email: companyAgentUser.email, role: "agent" },
  });
  const agentInviteToken = res.data?.token;
  const inviteTtlDays =
    (new Date(res.data?.expiresAt).getTime() - Date.now()) / 86400000;
  expect(
    "owner invites an agent with a 7-day link",
    res.status === 201 &&
      Boolean(agentInviteToken) &&
      inviteTtlDays > 6.5 &&
      inviteTtlDays <= 7.1,
    `status ${res.status} ttl=${inviteTtlDays.toFixed(2)}d`,
  );

  res = await request("/api/company/me/members", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: { email: expiredInviteUser.email, role: "agent" },
  });
  const expiredInviteToken = res.data?.token;

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGO_URI);
  }
  await CompanyInvite.updateOne(
    { token: expiredInviteToken },
    { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } },
  );

  res = await request("/api/auth/signup", {
    method: "POST",
    body: expiredInviteUser,
  });
  const expiredUserCookie = res.cookie;
  expect(
    "sign-up leaves company membership unchanged",
    res.status === 201 && res.data?.role === "buyer",
    `status ${res.status} role=${res.data?.role}`,
  );

  res = await request("/api/company/join", {
    method: "POST",
    cookie: expiredUserCookie,
    body: { token: expiredInviteToken },
  });
  expect(
    "expired invite cannot be joined",
    res.status === 400,
    `status ${res.status}`,
  );

  res = await request("/api/auth/signup", {
    method: "POST",
    body: companyAgentUser,
  });
  const companyAgentCookie = res.cookie;
  const companyAgentId = res.data?._id;
  expect(
    "an invited email can sign up without gaining agency access",
    res.status === 201 && res.data?.role === "buyer",
    `status ${res.status} role=${res.data?.role}`,
  );

  const pendingSignin = await request("/api/auth/signin", {
    method: "POST", body: { email: companyAgentUser.email, password },
  });
  const withoutLink = await request("/api/company/accept-invites", {
    method: "POST", cookie: pendingSignin.cookie,
  });
  const notJoined = await request("/api/company/me", { cookie: pendingSignin.cookie });
  expect("sign-in and tokenless invitation acceptance cannot grant agency access",
    pendingSignin.status === 200 && pendingSignin.data?.role === "buyer" &&
    withoutLink.status === 200 && withoutLink.data?.accepted === 0 &&
    notJoined.status === 200 && notJoined.data === null);

  const followAgentInvite = (cookie) => request("/api/company/join", {
    method: "POST", cookie, body: { token: agentInviteToken },
  });
  expect("a valid invitation is restricted to the invited account",
    (await followAgentInvite(expiredUserCookie)).status === 403);

  const joinAttempts = await Promise.all([followAgentInvite(companyAgentCookie), followAgentInvite(companyAgentCookie)]);
  const invitedAccount = await request("/api/auth/me", { cookie: companyAgentCookie });
  const joinedCompany = await Company.findById(companyId).select("members").lean();
  expect("repeated use of a valid invite gives one agency membership",
    joinAttempts.every((attempt) => attempt.status === 200 && attempt.data?.company?._id === companyId) &&
    joinAttempts.filter((attempt) => attempt.data?.alreadyJoined).length === 1 &&
    joinedCompany?.members.filter((member) => String(member.userRef) === companyAgentId).length === 1 &&
    invitedAccount.data?.role === "agent");

  res = await request("/api/company/me", { cookie: companyAgentCookie });
  expect(
    "invited agent sees the shared workspace",
    res.status === 200 &&
      res.data?._id === companyId &&
      res.data?.isManager === false,
    `status ${res.status} company=${res.data?._id}`,
  );

  res = await request("/api/auth/signup", {
    method: "POST",
    body: outsiderUser,
  });
  const outsiderCookie = res.cookie;
  expect("sign up an agent without a company", res.status === 201);

  res = await request("/api/company/me", { cookie: outsiderCookie });
  expect(
    "an agent without a company has no workspace",
    res.status === 200 && res.data === null,
    `status ${res.status}`,
  );

  // Second agency for cross-company isolation checks.
  res = await request("/api/auth/signup", {
    method: "POST",
    body: otherCompanyOwnerUser,
  });
  const otherCompanyOwnerCookie = res.cookie;
  const otherCompanyOwnerId = res.data?._id;

  res = await request("/api/company/me", {
    method: "POST",
    cookie: otherCompanyOwnerCookie,
    body: {
      ...companyPayload,
      name: `Smoke Agency ${suffix} Two`,
      email: `agency_two_${suffix}@example.com`,
    },
  });
  const otherCompanyId = res.data?._id;

  res = await request(`/api/admin/companies/${otherCompanyId}/approval`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { approvalStatus: "approved" },
  });
  expect(
    "admin approves the second company",
    res.status === 200 && res.data?.approvalStatus === "approved",
    `status ${res.status}`,
  );

  // 6b. Listings posted by company members belong to the company feed.
  const agencyListingOne = await request("/api/listing/create", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Agency One`,
      regularPrice: 1200,
      type: "sale",
    }),
  });
  const sellerDashboard = await request("/api/dashboard/summary", { cookie: companyOwnerCookie });
  const otherDashboard = await request("/api/dashboard/summary", { cookie: otherCompanyOwnerCookie });
  expect(
    "company seller dashboard shows its own pending listings only",
    sellerDashboard.status === 200 &&
      sellerDashboard.data?.seller?.listings?.pending === 1 &&
      sellerDashboard.data?.seller?.recentListings?.some((listing) => listing._id === agencyListingOne.data?._id) &&
      otherDashboard.status === 200 &&
      otherDashboard.data?.seller?.recentListings?.length === 0,
    `status ${sellerDashboard.status}, other company status ${otherDashboard.status}`,
  );

  const agencyListingTwo = await request("/api/listing/create", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Agency Two`,
      regularPrice: 1300,
    }),
  });
  const otherAgencyListing = await request("/api/listing/create", {
    method: "POST",
    cookie: otherCompanyOwnerCookie,
    body: listingPayload({
      name: `Smoke Test ${suffix} Other Agency`,
      regularPrice: 1400,
    }),
  });

  expect(
    "company owner can submit a sale listing for approval",
    agencyListingOne.status === 201 &&
      agencyListingOne.data?.type === "sale" &&
      agencyListingOne.data?.listingStatus === "pending",
    `status ${agencyListingOne.status}`,
  );

  const agencyListingIds = [
    agencyListingOne.data?._id,
    agencyListingTwo.data?._id,
    otherAgencyListing.data?._id,
  ].filter(Boolean);
  createdListingIds.push(...agencyListingIds);

  res = await request(`/api/listing/update/${agencyListingOne.data?._id}`, {
    method: "PUT",
    cookie: companyOwnerCookie,
    body: { regularPrice: 1250 },
  });
  expect(
    "company owner can edit their own pending sale listing",
    res.status === 200 &&
      res.data?.regularPrice === 1250 &&
      res.data?.type === "sale" &&
      res.data?.listingStatus === "pending",
    `status ${res.status}`,
  );

  res = await request(`/api/listing/update/${otherAgencyListing.data?._id}`, {
    method: "PUT",
    cookie: companyOwnerCookie,
    body: { regularPrice: 1250 },
  });
  expect(
    "company owner cannot edit another company's listing",
    res.status === 403,
    `status ${res.status}`,
  );

  for (const id of agencyListingIds) {
    res = await request(`/api/listing/${id}/status`, {
      method: "PATCH",
      cookie: ownerCookie,
      body: { status: "active" },
    });
    expect(
      `admin approves company listing ${id.slice(-4)}`,
      res.status === 200 && res.data?.listingStatus === "active",
      `status ${res.status}`,
    );
  }

  res = await request(searchRoute({ company: companySlug }));
  expect(
    "company filter returns only that agency's listings",
    res.data?.total === 2,
    `total ${res.data?.total}`,
  );

  res = await request(`/api/company/${companySlug}`);
  expect(
    "public company page shows team and active listings",
    res.status === 200 &&
      res.data?.name === companyPayload.name &&
      res.data?.listings?.length === 2 &&
      res.data?.teamSize === 2 &&
      res.data?.members?.some(
        (member) => member.username === companyAgentUser.username,
      ),
    `status ${res.status} listings=${res.data?.listings?.length} team=${res.data?.teamSize}`,
  );

  res = await request("/api/company/me/listings", {
    cookie: otherCompanyOwnerCookie,
  });
  expect(
    "another company only sees its own listings",
    res.status === 200 &&
      res.data?.total === 1 &&
      res.data?.listings?.[0]?._id === otherAgencyListing.data?._id,
    `status ${res.status} total=${res.data?.total}`,
  );

  // 6c. Duplicate phone numbers attach to one open agency inquiry.
  const visitorInquiry = {
    listingId: agencyListingIds[0],
    name: `Smoke Visitor ${suffix}`,
    phone: "+923009998877",
    email: `smoke_inquiry_${suffix}_visitor@example.com`,
    message: "Please call me about this home.",
    website: "",
  };

  res = await request("/api/inquiry", {
    method: "POST",
    body: visitorInquiry,
    headers: { "x-forwarded-for": testClient(14) },
  });
  const companyInquiryId = res.data?.inquiry?._id;
  expect(
    "create a company inquiry",
    res.status === 201 && Boolean(companyInquiryId),
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: { ...visitorInquiry, listingId: agencyListingIds[1] },
    headers: { "x-forwarded-for": testClient(15) },
  });
  expect(
    "same phone attaches to the open company inquiry",
    res.status === 200 && res.data?.duplicate === true,
    `status ${res.status} duplicate=${res.data?.duplicate}`,
  );

  res = await request(
    `/api/inquiry?search=${encodeURIComponent(`Smoke Visitor ${suffix}`)}`,
    { cookie: companyOwnerCookie },
  );
  expect(
    "company inbox holds one shared lead",
    res.status === 200 && res.data?.total === 1,
    `status ${res.status} total=${res.data?.total}`,
  );

  // 6d. One assignee, logged reassignments, agents read-only.
  res = await request(`/api/inquiry/${companyInquiryId}/assign`, {
    method: "PATCH",
    cookie: companyOwnerCookie,
    body: { assignedTo: companyAgentId },
  });
  expect(
    "owner assigns the lead to an agent",
    res.status === 200 &&
      res.data?.assignedTo?._id === companyAgentId &&
      res.data?.assignmentLog?.length === 1,
    `status ${res.status} log=${res.data?.assignmentLog?.length}`,
  );

  res = await request(`/api/inquiry/${companyInquiryId}/assign`, {
    method: "PATCH",
    cookie: companyAgentCookie,
    body: { assignedTo: companyOwnerId },
  });
  expect(
    "agents cannot reassign a lead",
    res.status === 403,
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: visitorInquiry,
    headers: { "x-forwarded-for": testClient(16) },
  });
  expect(
    "duplicate phone shows the current assignee",
    res.status === 200 &&
      res.data?.duplicate === true &&
      res.data?.assignedTo === companyAgentUser.username,
    `status ${res.status} assignee=${res.data?.assignedTo}`,
  );

  res = await request(`/api/inquiry/${companyInquiryId}/assign`, {
    method: "PATCH",
    cookie: companyOwnerCookie,
    body: { assignedTo: otherCompanyOwnerId },
  });
  expect(
    "leads cannot be assigned across companies",
    res.status === 403,
    `status ${res.status}`,
  );

  res = await request(`/api/inquiry/${companyInquiryId}/assign`, {
    method: "PATCH",
    cookie: companyOwnerCookie,
    body: { assignedTo: companyOwnerId },
  });
  expect(
    "reassignment records from, to and who",
    res.status === 200 &&
      res.data?.assignmentLog?.length === 2 &&
      res.data.assignmentLog[1].fromName === companyAgentUser.username &&
      res.data.assignmentLog[1].toName === companyOwnerUser.username &&
      Boolean(res.data.assignmentLog[1].byName),
    `status ${res.status} log=${res.data?.assignmentLog?.length}`,
  );

  res = await request(`/api/inquiry/${companyInquiryId}`, {
    cookie: companyAgentCookie,
  });
  expect(
    "company agent can open a shared lead",
    res.status === 200,
    `status ${res.status}`,
  );

  res = await request(`/api/inquiry/${companyInquiryId}`, {
    cookie: otherCompanyOwnerCookie,
  });
  expect(
    "another company cannot read the lead",
    res.status === 403,
    `status ${res.status}`,
  );

  res = await request("/api/inquiry", {
    method: "POST",
    body: {
      ...visitorInquiry,
      listingId: otherAgencyListing.data?._id,
      phone: "+923007776655",
    },
    headers: { "x-forwarded-for": testClient(17) },
  });
  expect(
    "the same phone at another agency creates a new lead",
    res.status === 201,
    `status ${res.status}`,
  );

  res = await request(
    `/api/inquiry?search=${encodeURIComponent(`Smoke Visitor ${suffix}`)}`,
    { cookie: otherCompanyOwnerCookie },
  );
  expect(
    "the other company inbox is isolated",
    res.status === 200 && res.data?.total === 1,
    `status ${res.status} total=${res.data?.total}`,
  );

  // 7. Listing reports: guest + signed-in permissions and moderation log.
  res = await request("/api/report", {
    method: "POST",
    body: {
      listingId: agencyListingIds[0],
      reason: "spam",
      details: `Smoke guest report ${suffix}`,
    },
    headers: { "x-forwarded-for": testClient(18) },
  });
  expect(
    "a guest can report a listing",
    res.status === 201,
    `status ${res.status}`,
  );

  res = await request("/api/report", {
    method: "POST",
    cookie: companyAgentCookie,
    body: { listingId: agencyListingIds[0], reason: "wrong-info" },
  });
  expect(
    "a signed-in user can report a listing",
    res.status === 201,
    `status ${res.status}`,
  );

  res = await request("/api/report", {
    method: "POST",
    cookie: companyAgentCookie,
    body: { listingId: agencyListingIds[0], reason: "spam" },
  });
  expect(
    "one report per user per listing",
    res.status === 200 && res.data?.duplicate === true,
    `status ${res.status} duplicate=${res.data?.duplicate}`,
  );

  res = await request("/api/report", {
    method: "POST",
    cookie: companyOwnerCookie,
    body: { listingId: agencyListingIds[0], reason: "spam" },
  });
  expect(
    "posters cannot report their own listing",
    res.status === 403,
    `status ${res.status}`,
  );

  res = await request("/api/admin/reports?status=new", { cookie: ownerCookie });
  expect(
    "admin sees the listing report queue",
    res.status === 200 &&
      Array.isArray(res.data?.reports) &&
      res.data.reports.some(
        (report) =>
          String(report.listingRef?._id) === String(agencyListingIds[0]),
      ),
    `status ${res.status} reports=${res.data?.reports?.length}`,
  );

  const agentReport = res.data?.reports?.find(
    (report) =>
      String(report.listingRef?._id) === String(agencyListingIds[0]) &&
      String(report.reporterRef?._id) === String(companyAgentId),
  );

  res = await request("/api/admin/reports", { cookie: companyAgentCookie });
  expect(
    "non-admins cannot open the report queue",
    res.status === 403,
    `status ${res.status}`,
  );

  res = await request(`/api/admin/reports/${agentReport?._id}`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { action: "reviewing" },
  });
  expect(
    "admin moves a report to reviewing",
    res.status === 200 &&
      res.data?.status === "reviewing" &&
      res.data?.actions?.[0]?.action === "reviewing",
    `status ${res.status} state=${res.data?.status}`,
  );

  res = await request(`/api/admin/reports/${agentReport?._id}`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { action: "dismiss", note: "No policy breach found." },
  });
  expect(
    "admin dismissal is logged",
    res.status === 200 &&
      res.data?.status === "resolved" &&
      res.data?.actions?.length === 2 &&
      res.data?.actions?.[1]?.action === "dismiss" &&
      res.data?.actions?.[1]?.note === "No policy breach found.",
    `status ${res.status} actions=${res.data?.actions?.length}`,
  );

  res = await request("/api/report", {
    method: "POST",
    body: {
      listingId: otherAgencyListing.data?._id,
      reason: "safety",
      details: `Smoke safety report ${suffix}`,
    },
    headers: { "x-forwarded-for": testClient(19) },
  });
  expect(
    "a guest can report the second agency listing",
    res.status === 201,
    `status ${res.status}`,
  );

  res = await request("/api/admin/reports?status=new", { cookie: ownerCookie });
  const safetyReport = res.data?.reports?.find(
    (report) =>
      String(report.listingRef?._id) === String(otherAgencyListing.data?._id),
  );
  expect(
    "safety report is queued for admin review",
    Boolean(safetyReport),
    `reports=${res.data?.reports?.length}`,
  );

  res = await request(`/api/admin/reports/${safetyReport?._id}`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { action: "hide", note: "Listing hid after report." },
  });
  expect(
    "hide action archives the reported listing",
    res.status === 200 && res.data?.status === "resolved",
    `status ${res.status}`,
  );

  res = await request(`/api/listing/${otherAgencyListing.data?._id}`, {
    cookie: ownerCookie,
  });
  expect(
    "hidden listing is archived",
    res.status === 200 && res.data?.listingStatus === "archived",
    `status=${res.data?.listingStatus}`,
  );

  res = await request(`/api/admin/reports/${safetyReport?._id}`, {
    method: "PATCH",
    cookie: ownerCookie,
    body: { action: "ban", note: "Repeat safety violation." },
  });
  expect(
    "ban action resolves the report",
    res.status === 200 && res.data?.status === "resolved",
    `status ${res.status}`,
  );

  res = await request("/api/auth/signin", {
    method: "POST",
    body: {
      email: otherCompanyOwnerUser.email,
      password: otherCompanyOwnerUser.password,
    },
  });
  expect(
    "a banned poster cannot sign in",
    res.status === 403,
    `status ${res.status}`,
  );

  const statusPath = `/api/admin/users/${otherCompanyOwnerId}/status`;
  const reenableAccount = (cookie) => request(statusPath, { method: "PATCH", cookie, body: { status: "active" } });
  expect("a separate account cannot reverse the suspension", (await reenableAccount(buyerCookie)).status === 403);
  expect("a suspension revokes the existing session immediately",
    (await request("/api/auth/me", { cookie: otherCompanyOwnerCookie })).status === 401);
  const reenabled = await reenableAccount(ownerCookie);
  const reenabledSession = await request("/api/auth/signin", {
    method: "POST", body: { email: otherCompanyOwnerUser.email, password },
  });
  expect("re-enabling an account requires a fresh sign-in",
    reenabled.status === 200 && reenabled.data?.status === "active" && reenabledSession.status === 200 &&
    (await request("/api/auth/me", { cookie: otherCompanyOwnerCookie })).status === 401 &&
    (await request("/api/auth/me", { cookie: reenabledSession.cookie })).status === 200);

  res = await request("/api/auth/signup", { method: "POST", body: providerUser });
  const providerCookie = res.cookie;
  const providerAccountId = res.data?._id;
  expect("provider can sign up", res.status === 201 && res.data?.role === "provider");

  const profileFields = {
    businessName: `Smoke Property Services ${suffix}`,
    categories: ["plumbing", "electrical", "cctv_alarms"],
    serviceAreas: "Peshawar, Islamabad",
    neighborhoods: "Hayatabad, University Town",
    workOffered: "Leak repairs, lighting installation, and camera maintenance.",
    acceptsUrgentCalls: true,
    bio: "Fixture for provider profile review.",
    phone: "+923011234567",
  };
  const saveProvider = (body, cookie = providerCookie) =>
    request("/api/provider/profile", { method: "PUT", cookie, body });
  res = await saveProvider(profileFields, buyerCookie);
  expect("non-provider cannot create a profile", res.status === 403);
  expect("urgent calls require a public phone number",
    (await saveProvider({ ...profileFields, phone: "" })).status === 400);
  res = await saveProvider({ ...profileFields, categories: ["unknown"] });
  expect("provider must select a supported category", res.status === 400);
  res = await saveProvider({ ...profileFields, approvalStatus: "approved" });
  const pendingProvider = res.data;
  const providerId = pendingProvider?._id;
  expect("provider profile starts pending despite a client-supplied status",
    res.status === 200 && pendingProvider?.approvalStatus === "pending");

  const publicProvider = () => request(`/api/provider/${providerId}`);
  const directory = () => request("/api/provider?category=plumbing");
  const isListed = (response) => response.data?.providers?.some((provider) => provider._id === providerId);
  expect("pending provider is private", (await publicProvider()).status === 404 && isListed(await directory()) === false);

  const decideProvider = (approvalStatus, reviewedUpdatedAt, cookie = ownerCookie) =>
    request(`/api/admin/providers/${providerId}/approval`, {
      method: "PATCH",
      cookie,
      body: { approvalStatus, reviewedUpdatedAt, rejectionReason: "Add a service description." },
    });
  res = await decideProvider("approved", pendingProvider?.updatedAt, providerCookie);
  expect("only admins can approve providers", res.status === 403);
  res = await request("/api/admin/providers?status=pending", { cookie: ownerCookie });
  expect("admin sees the submitted profile in the pending queue", res.status === 200 && isListed(res));
  res = await decideProvider("rejected", pendingProvider?.updatedAt);
  expect("admin can reject the submitted profile", res.status === 200 && res.data?.approvalStatus === "rejected");
  res = await request("/api/provider/me", { cookie: providerCookie });
  expect("rejected profile remains private and the provider sees feedback",
    res.data?.rejectionReason === "Add a service description." && (await publicProvider()).status === 404);

  const revisedFields = { ...profileFields, bio: "Residential plumbing and electrical repairs." };
  res = await saveProvider(revisedFields);
  const revised = res.data;
  expect("provider can resubmit after rejection", res.status === 200 && revised?.approvalStatus === "pending" && !revised.rejectionReason);
  res = await decideProvider("approved", pendingProvider?.updatedAt);
  expect("admin cannot approve an outdated review", res.status === 409);
  res = await decideProvider("approved", revised?.updatedAt);
  expect("admin approves the revised submission", res.status === 200 && res.data?.approvalStatus === "approved");
  res = await publicProvider();
  expect("approved provider appears in the public directory and detail",
    res.status === 200 && res.data?.phone === profileFields.phone &&
      !("userRef" in res.data) && !("rejectionReason" in res.data) && isListed(await directory()) && isListed(await request("/api/provider?category=cctv_alarms")));

  expect("approved provider detail exposes its coverage, offered work and urgent call preference",
    res.data?.neighborhoods?.join(", ") === profileFields.neighborhoods &&
    res.data?.workOffered === profileFields.workOffered && res.data?.acceptsUrgentCalls === true);
  const publicDirectory = await request("/api/provider?category=cctv_alarms");
  const publicCard = publicDirectory.data?.providers?.find((profile) => profile._id === providerId);
  expect("approved provider directory includes the new profile fields",
    publicCard?.neighborhoods?.length === 2 && publicCard?.workOffered === profileFields.workOffered &&
    publicCard?.acceptsUrgentCalls === true && !("phone" in publicCard));
  res = await saveProvider(revisedFields);
  expect("an unchanged save leaves approval intact", res.status === 200 && res.data?.approvalStatus === "approved");
  res = await saveProvider({ ...revisedFields, acceptsUrgentCalls: false, serviceAreas: "Peshawar" });
  expect("edits send an approved profile back to private review",
    res.data?.approvalStatus === "pending" && (await publicProvider()).status === 404);
  await decideProvider("approved", res.data?.updatedAt);

  const requestFields = {
    title: `Smoke Service ${suffix}`,
    category: "cctv_alarms",
    description: "Inspect a camera that stopped working.",
    city: "peshawar",
    neighborhood: " hAyAtaBaD ",
    address: "Private service address",
  };
  const postRequest = (body) => request("/api/service-requests", { method: "POST", cookie: buyerCookie, body });
  res = await postRequest(requestFields);
  const serviceId = res.data?._id;
  expect("customer can submit a service request", res.status === 201 && res.data?.status === "open");
  res = await request(`/api/service-requests/${serviceId}`, { cookie: outsiderCookie });
  expect("unrelated account cannot read the service request", res.status === 403);

  res = await request("/api/auth/signup", { method: "POST", body: secondServiceProvider });
  const secondProviderCookie = res.cookie;
  const quoteJob = (cookie, amount, id = serviceId) => request(`/api/provider/jobs/${id}/quote`, {
    method: "POST", cookie, body: { amount, currency: "PKR", message: "Labor included" },
  });
  res = await quoteJob(secondProviderCookie, 1600);
  expect("unapproved provider cannot quote", res.status === 403);
  res = await saveProvider({ ...profileFields, businessName: "Second smoke provider" }, secondProviderCookie);
  res = await request(`/api/admin/providers/${res.data?._id}/approval`, {
    method: "PATCH", cookie: ownerCookie, body: { approvalStatus: "approved" },
  });
  expect("second provider is eligible after approval", res.status === 200 && res.data?.approvalStatus === "approved");

  const otherNeighborhood = await postRequest({ ...requestFields, neighborhood: "Regi Model Town" });
  expect("provider cannot bid in a different neighborhood of the right city",
    (await quoteJob(providerCookie, 500, otherNeighborhood.data?._id)).status === 403);
  const coverageRequests = await request("/api/service-requests/mine", { cookie: buyerCookie });
  const coverage = coverageRequests.data?.requests || [];
  expect("requester sees approved coverage in the matching neighborhood but no coverage outside it",
    coverage.find((job) => job._id === serviceId)?.hasMatchingProvider === true &&
    coverage.find((job) => job._id === otherNeighborhood.data?._id)?.hasMatchingProvider === false);

  const otherCity = await postRequest({ ...requestFields, city: "Karachi" });
  res = await quoteJob(providerCookie, 500, otherCity.data?._id);
  expect("provider cannot bid outside its configured service area", res.status === 403);
  res = await request("/api/provider/jobs", { cookie: providerCookie });
  const jobCard = res.data?.jobs?.find((job) => job._id === serviceId);
  expect("matching job is visible without the customer's exact address",
    res.status === 200 && jobCard?.neighborhood === "hAyAtaBaD" && !("address" in jobCard) && !("requesterRef" in jobCard) &&
      !res.data.jobs.some((job) => [otherCity.data?._id, otherNeighborhood.data?._id].includes(job._id)));

  const notifications = (cookie) => request("/api/service-requests/notifications", { cookie });
  expect("service notifications require an authenticated account", (await notifications()).status === 401);
  const providerFeed = await notifications(providerCookie);
  const providerEvent = providerFeed.data?.items?.find((item) => item.id === `request:${serviceId}`);
  expect("approved provider receives an unread alert only for a matching request",
    providerFeed.status === 200 && providerEvent?.unread === true &&
    !providerFeed.data.items.some((item) => item.id === `request:${otherNeighborhood.data?._id}`));
  const markRead = (feed, cookie) => request("/api/service-requests/notifications/read", {
    method: "PATCH", cookie, body: { through: feed.data?.through },
  });
  expect("provider can mark service alerts as read",
    (await markRead(providerFeed, providerCookie)).status === 200 &&
    (await notifications(providerCookie)).data?.items?.find((item) => item.id === providerEvent?.id)?.unread === false);

  res = await quoteJob(providerCookie, 1000);
  const withdrawn = res.data?._id;
  expect("approved provider can submit a quote", res.status === 201);
  const ownerFeed = await notifications(buyerCookie);
  expect("the requester receives a new quote alert and unrelated users do not",
    ownerFeed.data?.items?.some((item) => item.id === `quote:${withdrawn}` && item.unread) &&
    (await notifications(outsiderCookie)).data?.items?.every((item) => item.id !== `quote:${withdrawn}`));
  expect("requester can persist read state",
    (await markRead(ownerFeed, buyerCookie)).status === 200 &&
    (await notifications(buyerCookie)).data?.items?.find((item) => item.id === `quote:${withdrawn}`)?.unread === false);
  res = await request(`/api/provider/quotes/${withdrawn}`, { method: "DELETE", cookie: secondProviderCookie });
  expect("another provider cannot withdraw the quote", res.status === 404);
  res = await request(`/api/provider/quotes/${withdrawn}`, { method: "DELETE", cookie: providerCookie });
  const afterWithdrawal = await request(`/api/service-requests/${serviceId}`, { cookie: buyerCookie });
  const quoteAlerts = async (cookie, kind) => (await notifications(cookie)).data?.items
    ?.filter((item) => item.kind === kind && item.requestId === serviceId) || [];
  const withdrawalAlerts = await quoteAlerts(buyerCookie, "quote-withdrawn");
  expect("the customer receives a withdrawal alert after the quote is removed",
    withdrawalAlerts.length === 1 && withdrawalAlerts[0].unread);
  await request(`/api/provider/quotes/${withdrawn}`, { method: "DELETE", cookie: providerCookie });
  expect("withdrawal retry does not duplicate the customer alert",
    (await quoteAlerts(buyerCookie, "quote-withdrawn")).length === 1);
  expect("a notification deep link still requires request ownership",
    (await request(`/api/service-requests/mine?requestId=${serviceId}`, { cookie: outsiderCookie }))
      .data?.requests?.every((item) => item._id !== serviceId));
  expect("withdrawing the last quote reopens the request", res.status === 200 &&
    afterWithdrawal.data?.status === "open" && afterWithdrawal.data?.quotes?.length === 0);

  const firstBid = await quoteJob(providerCookie, 1100);
  const secondBid = await quoteJob(secondProviderCookie, 1600);
  const myRequests = await request("/api/service-requests/mine", { cookie: buyerCookie });
  const customerQuotes = myRequests.data?.requests?.find((item) => item._id === serviceId)?.quotes;
  expect("customer sees both submitted quotes", customerQuotes?.length === 2 && customerQuotes.every((quote) => quote.available));
  expect("new quotes return the saved version for acceptance",
    [firstBid, secondBid].every((bid) => customerQuotes?.some((quote) =>
      quote._id === bid.data?._id && quote.updatedAt === bid.data?.updatedAt)));
  const providerDetail = await request(`/api/service-requests/${serviceId}`, { cookie: providerCookie });
  expect("a quoting provider sees only its own quote before assignment", providerDetail.status === 200 &&
    providerDetail.data?.quotes?.length === 1 && !("address" in providerDetail.data));
  const acceptBid = (bid, cookie = buyerCookie) => request(
    `/api/service-requests/${serviceId}/quotes/${bid.data?._id}/accept`, {
      method: "POST", cookie, body: { reviewedUpdatedAt: bid.data?.updatedAt },
    },
  );
  res = await acceptBid(firstBid, providerCookie);
  expect("provider cannot accept a customer's quote", res.status === 403);
  const changedBid = await quoteJob(providerCookie, 1200);
  expect("editing updates the same pending quote", changedBid.status === 200 && changedBid.data?._id === firstBid.data?._id);
  const sameBid = await quoteJob(providerCookie, 1200);
  const updateAlerts = await quoteAlerts(buyerCookie, "quote-updated");
  expect("one material quote edit creates one unread alert and an unchanged retry creates none",
    sameBid.status === 200 && sameBid.data?.updatedAt === changedBid.data?.updatedAt &&
    updateAlerts.length === 1 && updateAlerts[0].unread);
  expect("quote change notifications are private to the requester",
    (await quoteAlerts(outsiderCookie, "quote-updated")).length === 0 &&
    (await quoteAlerts(outsiderCookie, "quote-withdrawn")).length === 0 &&
    (await quoteAlerts(providerCookie, "quote-updated")).length === 0);
  res = await acceptBid(firstBid);
  expect("customer must review a changed quote before accepting it", res.status === 409);
  const decisions = await Promise.all([acceptBid(changedBid), acceptBid(secondBid)]);
  const winner = decisions.find((result) => result.status === 200);
  expect("simultaneous acceptance produces one winner", decisions.map((result) => result.status).sort().join(",") === "200,409");
  res = await request(`/api/service-requests/${serviceId}`, { cookie: buyerCookie });
  expect("one quote is accepted, the other declined, and the request has one assigned provider",
    res.data?.quotes?.map((quote) => quote.status).sort().join(",") === "accepted,declined" &&
    res.data?.assignedProviderRef?._id === winner?.data?.quote?.providerRef);
  const firstWon = winner?.data?.quote?._id === changedBid.data?._id;
  res = await request("/api/provider/assignments", { cookie: firstWon ? providerCookie : secondProviderCookie });
  const assignment = res.data?.assignments?.find((item) => item._id === serviceId);
  expect("winning provider can see the assigned address without competitors' quotes",
    assignment?.address === requestFields.address && !("quotes" in assignment));
  res = await request(`/api/provider/quotes/${winner?.data?.quote?._id}`, {
    method: "DELETE", cookie: firstWon ? providerCookie : secondProviderCookie,
  });
  expect("accepted quotes cannot be withdrawn", res.status === 409);

  const assignedCookie = firstWon ? providerCookie : secondProviderCookie;
  const losingCookie = firstWon ? secondProviderCookie : providerCookie;
  const acceptanceId = `quote-accepted:${serviceId}`;
  const acceptanceNotices = (await notifications(assignedCookie)).data?.items || [];
  expect("only the winning provider receives one unread acceptance alert linked to the job",
    acceptanceNotices.filter((item) => item.id === acceptanceId).length === 1 &&
    acceptanceNotices.some((item) => item.id === acceptanceId && item.unread && item.requestId === serviceId) &&
    (await notifications(losingCookie)).data?.items?.every((item) => item.id !== acceptanceId) &&
    (await notifications(buyerCookie)).data?.items?.every((item) => item.id !== acceptanceId));
  const completeJob = (cookie) => request(`/api/service-requests/${serviceId}/status`, {
    method: "PATCH", cookie, body: { status: "done" },
  });
  const reviewJob = (cookie, rating = 5, comment = "Clear communication and good work.") =>
    request(`/api/service-requests/${serviceId}/review`, {
      method: "POST", cookie, body: { rating, comment },
    });
  res = await reviewJob(buyerCookie);
  expect("customer cannot review unfinished work", res.status === 400);
  res = await completeJob(buyerCookie);
  expect("customer cannot mark the provider's job complete", res.status === 403);
  res = await completeJob(losingCookie);
  expect("unassigned provider cannot mark a job complete", res.status === 403);
  res = await completeJob(assignedCookie);
  expect("assigned provider can complete the job", res.status === 200 && res.data?.status === "done");
  const completedAt = res.data?.completedAt;
  res = await completeJob(assignedCookie);
  expect("completion can be safely retried", res.status === 200 && res.data?.status === "done" && completedAt &&
    res.data.completedAt === completedAt);
  const completionId = `job-completed:${serviceId}`;
  const completionNotices = (await notifications(buyerCookie)).data?.items || [];
  expect("only the customer receives one unread completion alert linked to the request",
    completionNotices.filter((item) => item.id === completionId).length === 1 &&
    completionNotices.some((item) => item.id === completionId && item.unread &&
      item.requestId === serviceId && item.createdAt === completedAt) &&
    (await notifications(assignedCookie)).data?.items?.every((item) => item.id !== completionId) &&
    (await notifications(outsiderCookie)).data?.items?.every((item) => item.id !== completionId));
  res = await reviewJob(assignedCookie);
  expect("provider cannot review their own work", res.status === 403);
  res = await reviewJob(buyerCookie, 6);
  expect("review stars must be between one and five", res.status === 400);
  res = await reviewJob(buyerCookie, 5, "a".repeat(2001));
  expect("overlong review feedback is rejected", res.status === 400);
  const submissions = await Promise.all([reviewJob(buyerCookie), reviewJob(buyerCookie)]);
  expect("a completed job accepts only one customer review",
    submissions.map((item) => item.status).sort().join(",") === "201,409");
  const savedReview = submissions.find((item) => item.status === 201)?.data;
  const reviewAlertId = `review:${savedReview?._id}`;
  const reviewAlerts = (await notifications(assignedCookie)).data?.items?.filter((item) => item.id === reviewAlertId);
  expect("the reviewed provider receives one unread review alert with no private review contents",
    reviewAlerts?.length === 1 && reviewAlerts[0].requestId === serviceId && reviewAlerts[0].unread &&
    !("comment" in reviewAlerts[0]) && !("authorRef" in reviewAlerts[0]));
  expect("another provider never sees the review notification",
    (await notifications(losingCookie)).data?.items?.every((item) => item.id !== reviewAlertId));
  const reviewAssignments = (cookie) => request(`/api/provider/assignments?reviewJob=${serviceId}`, { cookie });
  expect("the review link loads the review only for its assigned provider",
    (await reviewAssignments(assignedCookie)).data?.assignments?.some((job) => job._id === serviceId && job.myReview?.rating === 5) &&
    (await reviewAssignments(losingCookie)).data?.assignments?.every((job) => job._id !== serviceId));
  res = await request("/api/service-requests/mine", { cookie: buyerCookie });
  const reviewedRequest = res.data?.requests?.find((item) => item._id === serviceId);
  expect("customer sees their review with the completed job",
    reviewedRequest?.status === "done" && reviewedRequest?.review?.rating === 5 &&
    reviewedRequest.review.comment === "Clear communication and good work.");
  res = await request("/api/provider/assignments", { cookie: assignedCookie });
  expect("assigned provider sees the completed job and review",
    res.data?.assignments?.some((item) => item._id === serviceId &&
      item.status === "done" && item.myReview?.rating === 5 && Boolean(item.myReview?.comment)));
  res = await request(`/api/service-requests/${serviceId}`, { cookie: losingCookie });
  expect("competing providers cannot see the completed job's review", res.status === 200 && res.data?.review === undefined);
  const reviewedProvider = await ProviderProfile.findOne({ userRef: winner?.data?.quote?.providerRef }).select("_id");
  res = await request(`/api/provider/${reviewedProvider?._id}`);
  expect("public provider shows the rating without private feedback",
    res.status === 200 && res.data?.ratingAvg === 5 && res.data?.ratingCount === 1 &&
    !("reviews" in res.data) && !JSON.stringify(res.data).includes("Clear communication"));

  const serviceCustomer = await User.findOne({ email: buyerUser.email }).select("_id");
  const legacy = await ServiceRequest.create({ ...requestFields, requesterRef: serviceCustomer._id, status: "quoted" });
  const oldQuote = await Quote.create({ serviceRequestRef: legacy._id, providerRef: providerAccountId, amount: 2000 });
  res = await request(`/api/service-requests/${legacy._id}/quotes/${oldQuote._id}/accept`, {
    method: "POST", cookie: buyerCookie,
  });
  expect("previously stored quotes still work on first write",
    res.status === 200 && res.data?.quote?._id === String(oldQuote._id),
    `status ${res.status} ${res.data?.message || ""}`);

  res = await request(`/api/admin/users/${providerAccountId}/status`, {
    method: "PATCH", cookie: ownerCookie, body: { status: "disabled" },
  });
  expect("disabled provider accounts are hidden from both public routes",
    res.status === 200 && (await publicProvider()).status === 404 && isListed(await directory()) === false);

  res = await request("/api/auth/signup", { method: "POST", body: landlordUser });
  const landlordCookie = res.cookie;
  const rental = await request("/api/listing/create", {
    method: "POST", cookie: landlordCookie,
    body: listingPayload({ name: `Smoke Test ${suffix} Tenancy Rental`, type: "rent" }),
  });
  const rentalId = rental.data?._id;
  if (rentalId) createdListingIds.push(rentalId);
  expect("landlord has an owned rental", rental.status === 201);
  const year = new Date().getUTCFullYear() + 1;
  const terms = { listingId: rentalId, tenantEmail: buyerUser.email, rentAmount: 45000,
    currency: "PKR", dueDay: 1, startDate: `${year}-02-28`, unitLabel: "Unit 4B" };
  const startTenancy = (fields, cookie = landlordCookie) =>
    request("/api/tenancy", { method: "POST", cookie, body: { ...terms, ...fields } });
  res = await startTenancy({}, buyerCookie);
  expect("tenant role cannot create a tenancy", res.status === 403);
  res = await startTenancy({ listingId: agencyListingIds[1] });
  expect("landlord cannot create a tenancy for another account’s property", res.status === 403);
  res = await startTenancy({ endDate: `${year}-02-27` });
  expect("tenancy rejects an end date before its start", res.status === 400);
  const tenancyAttempts = await Promise.all([startTenancy({}), startTenancy({})]);
  const tenancy = tenancyAttempts.find((item) => item.status === 201)?.data;
  const tenancyPath = `/api/tenancy/${tenancy?._id}`;
  expect("landlord can create one active tenancy despite concurrent submissions",
    tenancyAttempts.map((item) => item.status).sort().join(",") === "201,409");
  expect("first rent due date falls on or after the tenancy starts",
    tenancy?.nextRentDue?.startsWith(`${year}-03-01`));
  res = await request("/api/tenancy/owned", { cookie: landlordCookie });
  expect("landlord sees their managed tenancy", res.data?.tenancies?.some((item) => item._id === tenancy?._id));
  res = await request("/api/tenancy/mine", { cookie: buyerCookie });
  expect("tenant sees their own tenancy", res.data?.tenancies?.some((item) => item._id === tenancy?._id));
  res = await request(tenancyPath, { cookie: outsiderCookie });
  expect("unrelated accounts cannot read tenancy records", res.status === 404);
  res = await request(tenancyPath, { method: "PATCH", cookie: buyerCookie, body: { rentAmount: 1 } });
  expect("tenant cannot change rent", res.status === 403);
  res = await request(tenancyPath, { method: "PATCH", cookie: landlordCookie, body: { reviewedUpdatedAt: tenancy?.updatedAt, rentAmount: 46000 } });
  expect("landlord can update the monthly rent", res.status === 200 && res.data?.rentAmount === 46000);
  res = await request(tenancyPath, { method: "PATCH", cookie: landlordCookie, body: { reviewedUpdatedAt: "2000-01-01T00:00:00.000Z", rentAmount: 1 } });
  expect("an outdated tenancy editor cannot overwrite new terms", res.status === 409);

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLyoAAAAASUVORK5CYII=", "base64");
  const uploadDoc = (cookie, bytes = png) => {
    const form = new FormData();
    form.set("name", "House rules");
    form.set("document", new Blob([bytes], { type: "image/png" }), "rules.png");
    return fetch(BASE_URL + tenancyPath + "/documents", { method: "POST", headers: { Cookie: cookie }, body: form });
  };
  let fileResponse = await uploadDoc(buyerCookie);
  expect("tenant cannot upload tenancy documents", fileResponse.status === 403);
  fileResponse = await uploadDoc(landlordCookie, Buffer.from("not a PNG"));
  expect("file signatures are checked", fileResponse.status === 400);
  fileResponse = await uploadDoc(landlordCookie, Buffer.alloc(5 * 1024 * 1024 + 1));
  expect("oversized tenancy documents are rejected", fileResponse.status === 413);
  fileResponse = await uploadDoc(landlordCookie);
  const document = await fileResponse.json();
  expect("landlord shares a private file", fileResponse.status === 201 && document?.available === true && !("data" in document));
  const documentPath = `${tenancyPath}/documents/${document?._id}`;
  res = await request(tenancyPath, { cookie: buyerCookie });
  expect("tenant sees shared document metadata without file bytes",
    res.data?.documents?.some((item) => item._id === document?._id && !("data" in item) && !("url" in item)));
  const downloadDoc = (cookie) => fetch(BASE_URL + documentPath, { headers: cookie ? { Cookie: cookie } : {} });
  let download = await downloadDoc(buyerCookie);
  expect("tenant downloads the exact file through a private attachment",
    download.status === 200 && download.headers.get("Cache-Control")?.includes("no-store") &&
    download.headers.get("Content-Disposition")?.startsWith("attachment") &&
    png.equals(Buffer.from(await download.arrayBuffer())));
  const guestDownload = await downloadDoc();
  const outsiderDownload = await downloadDoc(outsiderCookie);
  expect("guest and unrelated document responses are private and cannot be cached",
    guestDownload.status === 401 && outsiderDownload.status === 404 &&
    [guestDownload, outsiderDownload].every((response) => response.headers.get("Cache-Control") === "private, no-store"));

  res = await request(tenancyPath, { method: "PATCH", cookie: landlordCookie,
    body: { status: "ended", endDate: `${year}-05-15` } });
  expect("landlord can end the tenancy", res.status === 200 && res.data?.status === "ended" && !res.data.nextRentDue);
  res = await request("/api/tenancy/mine", { cookie: buyerCookie });
  expect("ended tenancy and shared document stay available to its tenant",
    res.data?.tenancies?.some((item) => item._id === tenancy?._id && item.status === "ended") &&
    (await downloadDoc(buyerCookie)).status === 200);
  const renewed = await startTenancy({});
  res = await request(`/api/tenancy/${renewed.data?._id}/documents/${document?._id}`, { cookie: buyerCookie });
  expect("a file cannot be downloaded through another tenancy the user can access",
    renewed.status === 201 && res.status === 404);
  res = await request(tenancyPath, { method: "PATCH", cookie: landlordCookie, body: { status: "active" } });
  expect("an ended tenancy cannot reopen when a renewal is active", res.status === 409);

  const legacyUrl = "https://example.test/previous-rental-document.pdf";
  await Tenancy.updateOne({ _id: renewed.data?._id }, {
    $push: { documents: { name: "Previously linked file", url: legacyUrl } },
  });
  res = await request(`/api/tenancy/${renewed.data?._id}`, { cookie: buyerCookie });
  expect("legacy link names remain visible without exposing the URL",
    res.data?.documents?.some((item) => item.name === "Previously linked file" && item.available === false) &&
    !JSON.stringify(res.data).includes(legacyUrl));
  res = await request("/api/dashboard/summary", { cookie: buyerCookie });
  expect("the dashboard never exposes legacy document URLs", res.status === 200 && !JSON.stringify(res.data).includes(legacyUrl));
  res = await request(documentPath, { method: "DELETE", cookie: buyerCookie });
  expect("tenant cannot remove shared documents", res.status === 403);
  res = await request(documentPath, { method: "DELETE", cookie: landlordCookie });
  expect("landlord can remove a document and revoke its download",
    res.status === 200 && (await downloadDoc(buyerCookie)).status === 404);

  const savedSearchQuery = "/?beds=2&maxPrice=1500&priceCurrency=USD&sort=price_asc&type=rent";
  const saveSearch = (query) => request("/api/user/saved-searches", {
    method: "POST",
    cookie: buyerCookie,
    body: { label: "Two-bedroom rentals", query },
  });

  res = await request("/api/user/saved-searches");
  expect("saved searches require sign-in", res.status === 401, `status ${res.status}`);
  res = await saveSearch("/about");
  expect("saved searches must link to property results", res.status === 400, `status ${res.status}`);

  const saveAttempts = await Promise.all([saveSearch(savedSearchQuery), saveSearch(savedSearchQuery)]);
  const savedSearch = saveAttempts.find((attempt) => attempt.status === 201)?.data;
  expect(
    "concurrent saves create one named search with the original filter URL",
    saveAttempts.map((attempt) => attempt.status).sort().join(",") === "201,409" &&
      savedSearch?.label === "Two-bedroom rentals" &&
      savedSearch?.query === savedSearchQuery,
  );
  res = await request("/api/user/saved-searches", { cookie: buyerCookie });
  expect(
    "saved search can be loaded from the account",
    res.status === 200 && res.data?.savedSearches?.length === 1 &&
      res.data.savedSearches[0]._id === savedSearch?._id,
    `status ${res.status}`,
  );
  res = await request("/api/dashboard/summary", { cookie: buyerCookie });
  expect(
    "dashboard counts the saved search",
    res.status === 200 && res.data?.buyer?.savedSearchCount === 1,
    `status ${res.status}`,
  );
  res = await request("/api/user/saved-searches", { cookie: ownerCookie });
  expect(
    "saved searches are private to each account",
    res.status === 200 && res.data?.savedSearches?.length === 0,
    `status ${res.status}`,
  );
  res = await request("/api/admin/users", { cookie: ownerCookie });
  const buyerAccount = Array.isArray(res.data) && res.data.find((user) => user.email === buyerUser.email);
  expect(
    "admin account list omits private saved filter details",
    res.status === 200 && buyerAccount && !("savedSearches" in buyerAccount),
    `status ${res.status}`,
  );
  const savedSearchRoute = `/api/user/saved-searches/${savedSearch?._id}`;
  res = await request(savedSearchRoute, { method: "DELETE", cookie: ownerCookie });
  expect("another account cannot delete the saved search", res.status === 404, `status ${res.status}`);
  res = await request(savedSearchRoute, { method: "DELETE", cookie: buyerCookie });
  expect("account can delete its saved search", res.status === 200, `status ${res.status}`);
  res = await request("/api/user/saved-searches", { cookie: buyerCookie });
  expect(
    "deleted search no longer appears in the account",
    res.status === 200 && res.data?.savedSearches?.length === 0,
    `status ${res.status}`,
  );

  const token = randomBytes(32).toString("base64url");
  const passwordResetHash = createHash("sha256").update(token).digest("hex");
  const buyerFilter = { email: buyerUser.email };
  await User.updateOne(buyerFilter, {
    $set: { passwordResetHash, passwordResetExpiresAt: new Date(Date.now() - 1000) },
  });
  const replacementPassword = "smoke-test-replacement-password";
  const redeem = () => request("/api/auth/reset-password", {
    method: "POST",
    body: { token, password: replacementPassword },
  });

  res = await redeem();
  expect("password reset rejects an expired link", res.status === 400, `status ${res.status}`);

  await User.updateOne(buyerFilter, {
    $set: { passwordResetExpiresAt: new Date(Date.now() + 60_000) },
  });
  res = await request("/api/auth/me", { cookie: buyerCookie });
  expect(
    "account responses omit password recovery and session metadata",
    res.status === 200 &&
      !("passwordResetHash" in res.data) &&
      !("passwordResetExpiresAt" in res.data) &&
      !("sessionVersion" in res.data),
    `status ${res.status}`,
  );

  const pendingListing = await request("/api/listing/create", {
    method: "POST",
    cookie: buyerCookie,
    body: listingPayload({ name: `Smoke Test ${suffix} Reset Session Listing` }),
  });
  const pendingListingId = pendingListing.data?._id;
  if (pendingListingId) createdListingIds.push(pendingListingId);
  expect("old session can open its pending listing before reset",
    pendingListing.status === 201 &&
      (await request(`/api/listing/${pendingListingId}`, { cookie: buyerCookie })).status === 200,
  );

  const attempts = await Promise.all([redeem(), redeem()]);
  expect(
    "only one concurrent attempt can consume a reset link",
    attempts.map((attempt) => attempt.status).sort().join(",") === "200,400",
  );

  res = await redeem();
  expect("password reset rejects a used link", res.status === 400, `status ${res.status}`);
  res = await request("/api/auth/me", { cookie: buyerCookie });
  expect("password reset revokes the old session", res.status === 401, `status ${res.status}`);
  res = await request(`/api/listing/${pendingListingId}`, { cookie: buyerCookie });
  expect("public listing routes ignore a revoked session", res.status === 404, `status ${res.status}`);

  res = await request("/api/auth/signin", {
    method: "POST",
    body: { email: buyerUser.email, password: buyerUser.password },
  });
  expect("password reset invalidates the old password", res.status === 401, `status ${res.status}`);
  res = await request("/api/auth/signin", {
    method: "POST",
    body: { email: buyerUser.email, password: replacementPassword },
  });
  expect(
    "replacement password starts a valid session",
    res.status === 200 && (await request("/api/auth/me", { cookie: res.cookie })).status === 200,
    `status ${res.status}`,
  );
  const recoveredCookie = res.cookie;
  const profileUpdate = (body, cookie = recoveredCookie) => request(`/api/user/${buyerId}/update`, {
    method: "PUT", cookie, body,
  });
  expect("credential changes require current-password confirmation",
    (await profileUpdate({ password: "new-smoke-password" })).status === 400 &&
    (await profileUpdate({ email: `changed_${suffix}@example.com`, currentPassword: "wrong-password" })).status === 403);
  const newProfilePassword = "new-smoke-password";
  const changePassword = () => profileUpdate({ password: newProfilePassword, currentPassword: replacementPassword });
  const changes = await Promise.all([changePassword(), changePassword()]);
  const securedProfile = changes.find((attempt) => attempt.status === 200);
  expect("confirmed password change replaces the current session and revokes the old one",
    securedProfile?.status === 200 && !("sessionVersion" in securedProfile.data) &&
    changes.some((attempt) => [401, 409].includes(attempt.status)) &&
    (await request("/api/auth/me", { cookie: recoveredCookie })).status === 401 &&
    (await request("/api/auth/me", { cookie: securedProfile.cookie })).status === 200);

  const attemptLogin = () => request("/api/auth/signin", {
    method: "POST", body: {}, headers: { "x-forwarded-for": testClient(28) },
  });
  for (let index = 0; index < 30; index += 1) await attemptLogin();
  expect("repeated sign-in requests are limited", (await attemptLogin()).status === 429);

  if (process.env.TEST_RESET_MAIL_FAILURE === "1") {
    const requestReset = (email) => request("/api/auth/forgot-password", {
      method: "POST", body: { email }, headers: { "x-forwarded-for": testClient(29) },
    });
    const known = await requestReset(buyerUser.email);
    const missing = await requestReset(`missing_${suffix}@example.com`);
    const disabled = await requestReset(secondServiceProvider.email);
    expect("recovery requests give a uniform response for active, missing, and disabled accounts",
      [known, missing, disabled].every((attempt) => attempt.status === 202 && attempt.data?.message === known.data?.message));
    let state;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      state = await User.findOne(buyerFilter).select("+passwordResetHash +passwordResetExpiresAt").lean();
      if (state?.passwordResetExpiresAt && !state.passwordResetHash) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect("SMTP failure invalidates the reset token and preserves the resend cooldown",
      state?.passwordResetExpiresAt && !state.passwordResetHash);
    await requestReset(buyerUser.email);
    const retried = await User.findOne(buyerFilter).select("+passwordResetExpiresAt").lean();
    expect("immediate recovery retry leaves the existing cooldown in place",
      state?.passwordResetExpiresAt?.getTime() === retried?.passwordResetExpiresAt?.getTime());
  }

  const pendingToken = randomBytes(32).toString("base64url");
  await User.updateOne(buyerFilter, { $set: {
    passwordResetHash: createHash("sha256").update(pendingToken).digest("hex"),
    passwordResetExpiresAt: new Date(Date.now() + 60_000),
  } });
  const updatedEmail = `changed_${suffix}@example.com`;
  const changedProfile = await profileUpdate({ email: updatedEmail, currentPassword: newProfilePassword }, securedProfile?.cookie);
  const previousReset = await request("/api/auth/reset-password", {
    method: "POST", body: { token: pendingToken, password: replacementPassword },
  });
  expect("changing email revokes the existing reset link and earlier sessions",
    changedProfile.status === 200 && changedProfile.data?.email === updatedEmail && previousReset.status === 400 &&
    (await request("/api/auth/me", { cookie: securedProfile?.cookie })).status === 401 &&
    (await request("/api/auth/me", { cookie: changedProfile.cookie })).status === 200);

  let confirmation;
  for (let attempt = 0; attempt <= 10; attempt += 1) {
    confirmation = await profileUpdate({ password: "followup-fixture-password", currentPassword: "wrong-password" }, changedProfile.cookie);
    if (confirmation.status === 429) break;
  }
  expect("profile password confirmations are throttled without blocking preference changes",
    confirmation?.status === 429 && confirmation.headers.has("retry-after") &&
    (await profileUpdate({ preferredCurrency: "AED" }, changedProfile.cookie)).status === 200);
};

const cleanup = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    await Report.deleteMany({ listingRef: { $in: createdListingIds } });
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
    await CompanyInvite.deleteMany({
      email: new RegExp(`${suffix}@example\\.com`, "i"),
    });
    await Company.deleteMany({
      name: new RegExp(`Smoke Agency ${suffix}`),
    });
    const providers = await User.find({ email: { $in: [providerUser.email, secondServiceProvider.email] } }).select("_id");
    await ProviderProfile.deleteMany({ userRef: { $in: providers.map((provider) => provider._id) } });
    const services = await ServiceRequest.find({ title: `Smoke Service ${suffix}` }).select("_id");
    const serviceIds = services.map((service) => service._id);
    const landlord = await User.findOne({ email: landlordUser.email }).select("_id");
    if (landlord) {
      const managed = await Tenancy.find({ ownerRef: landlord._id }).select("_id");
      const tenancyIds = managed.map((tenancy) => tenancy._id);
      await TenancyDocument.deleteMany({ tenancyRef: { $in: tenancyIds } });
      await Tenancy.deleteMany({ _id: { $in: tenancyIds } });
    }
    await Review.deleteMany({ serviceRequestRef: { $in: serviceIds } });
    await Quote.deleteMany({ serviceRequestRef: { $in: serviceIds } });
    await ServiceRequest.deleteMany({ _id: { $in: serviceIds } });
    await User.deleteMany({
      email: new RegExp(`smoke_.*${suffix}@example\\.com`, "i"),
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
