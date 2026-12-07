# Ferdous Estate

A MERN real-estate app: Express + MongoDB API in `api/`, React + Vite client in `client/`.

## Setup

1. Install dependencies:

   ```bash
   npm install
   cd client && npm install && cd ..
   ```

2. Create your environment file (never commit it):

   ```powershell
   Copy-Item .env.example .env
   ```

   Then set `JWT_SECRET` to a long random value. Set `MONGO_URI` if you are not using a local MongoDB at `mongodb://127.0.0.1:27017/estate`.

3. Seed the global country / region / city reference data (one-time, safe to
   re-run; it never touches users or listings):

   ```bash
   npm run seed:locations
   ```

4. Optional: give an existing account a set of realistic sample listings.
   This upserts by owner + listing name, so re-running never creates
   duplicates and never deletes your own data:

   ```bash
   npm run seed:listings              # defaults to the "khan" account
   npm run seed:listings -- ali       # or any other existing username
   ```

   If that account is not an owner/agent yet, the script promotes it to
   `agent` so the listings can be managed from the UI.

5. Start both servers in separate terminals:

   ```bash
   npm run dev                 # API on http://localhost:3000
   cd client && npm run dev    # Vite client, proxies /api to port 3000
   ```

6. Optional: with both servers and MongoDB running, exercise the main API
   flows (auth, roles, listing CRUD, filters, admin actions) against a
   disposable dataset:

   ```bash
   npm run test:api
   ```

   The smoke test creates temporary users and listings and deletes them when
   it finishes.

## Admin access

Admin accounts cannot be created from the signup form. Promote an existing
user or create a new admin from the command line:

```powershell
npm run create-admin -- admin admin@example.com your-password
```

If the username or email already exists, that account is promoted and the
password argument is ignored. New accounts need a password of at least 6
characters.

## Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `JWT_SECRET` | Yes | — | Signs the auth cookie token |
| `MONGO_URI` | No | `mongodb://127.0.0.1:27017/estate` | MongoDB connection string |
| `NODE_ENV` | No | `development` | `production` enables the `Secure` cookie flag |
| `EXCHANGE_RATE_API_URL` | No | `https://api.frankfurter.app/latest?from=USD` | Primary free exchange-rate source (no key). Open ER API is used as fallback. |
| `VITE_GEOCODER_PROVIDER` | No | `nominatim` | Address search provider: `nominatim`, `google`, or `mapbox`. Falls back to Nominatim if the chosen provider has no key. |
| `VITE_NOMINATIM_URL` | No | `https://nominatim.openstreetmap.org` | Nominatim endpoint |
| `VITE_NOMINATIM_EMAIL` | No | — | Contact email for the Nominatim usage policy |
| `VITE_GOOGLE_MAPS_API_KEY` | No | — | Enables Google geocoding when the provider is `google` |
| `VITE_MAPBOX_ACCESS_TOKEN` | No | — | Enables Mapbox geocoding when the provider is `mapbox` |
| `VITE_MAP_TILE_URL` | No | OpenStreetMap tiles | Map tile server template |
| `VITE_MAP_ATTRIBUTION` | No | OpenStreetMap attribution | Attribution shown under the map |

The map and address search work with no keys: OpenStreetMap tiles and Nominatim are the free defaults. Google and Mapbox are optional swaps through the variables above.

## API overview

- `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`, `GET /api/auth/me`
- `PUT /api/user/:userId/update` — requires auth, owner only
- `GET /api/listing/get`, `GET /api/listing/:id`
- `GET /api/listing/mine` — requires auth, returns the signed-in user's listings
- `POST /api/listing/create`, `PUT /api/listing/update/:id`, `DELETE /api/listing/delete/:id` — require auth, owner or admin for update/delete
- `GET /api/locations/countries`
- `GET /api/locations/regions?country=PK`
- `GET /api/locations/cities?region=<regionId>&q=<prefix>`
- `GET /api/rates` — latest cached USD exchange rates (free provider, cached in MongoDB)
- `GET /api/health` — reports `{ db: true|false }`; used by the client status banner

`GET /api/listing/get` supports `searchTerm`, `offer`, `furnished`, `parking`, `type`, `propertyKind`, `rentPeriod`, `listingStatus` (default `active`), `country`, `region`, `city`, `area`, `lat`, `lng`, `radiusKm`, `minPrice`, `maxPrice`, `priceCurrency` (interprets min/max in that currency), `beds`, `baths`, `sort`, `limit`, and `startIndex`. The Home page exposes these as a filter panel and keeps the selected filters in the URL, so filtered results can be shared or bookmarked. `lat`/`lng` with `radiusKm` (default 50 km) do a radius search around a point.

## Notes

- Signup and signin both set an httpOnly `access_token` cookie; the client stores the user in React context and rehydrates it via `/api/auth/me`.
- Emails are trimmed and lowercased on signup, signin, and profile update. On startup, a repeatable migration normalizes existing emails and logs any duplicates it has to skip instead of crashing.
- Signup supports buyer, property owner, and agent accounts; admin accounts must be assigned separately. Only owners and agents can create listings: owners can create rentals, while agents can create rentals and sales. Admins can edit or delete any listing but never change its owner.
- `/profile`, `/create-listing`, and `/update-listing/:id` are protected on the client by `RequireAuth`; `/update-listing/:id` also allows admins. The API independently verifies the cookie on every protected route.
- Home keeps filters in the URL and loads pages of 12 listings with a "Load more" button (`startIndex` under the hood).
- Listings store a structured `location` (ISO country code, region, city, area, street, postal code, coordinates, and a GeoJSON point). The listing form uses cascading country/region/city selects, free address search (Nominatim by default), and a Leaflet map pin; the listing page shows the pin. A startup migration gives pre-existing listings a default PK / Khyber Pakhtunkhwa / Peshawar location without overwriting values that already exist.
- Home supports country filtering plus "near me" radius search; the header country switcher stores the visitor's preferred country in `localStorage`.
- Listings store `currency` (ISO 4217) and a computed `priceUsd` for cross-currency sorting/filtering. Exchange rates come from a free provider (frankfurter.app, fallback open.er-api.com), are cached in MongoDB, refreshed daily by a scheduler, and fall back to the last cached rates on failure.
- Visitors can pick a display currency (header/profile). The choice is saved in `localStorage` and in the signed-in user's profile (`preferredCurrency`). Prices show the original currency and an approximate converted value (e.g. "AED 1,200,000 (about USD 326,000)").
- Money uses `Intl.NumberFormat` per currency/locale. Lakh/crore wording is used only for PKR, INR, BDT, NPR, and LKR.
- Area is stored in square meters and can be displayed as sq ft, sq m, marla, kanal, acre, or hectare. Rent listings include a period (month/week/year/night). Listings also include property kind, floors, year built, furnishing, amenities, and listing status (draft/pending/active/sold/rented/archived). A repeatable startup migration backfills safe Phase 3 defaults and `priceUsd` for existing listings.
- Profile includes a "My Listings" section with edit and delete actions.
- Money, dates, numbers, and areas are formatted through `client/src/utils/format.js`. Client-side rendering errors are caught by a global error boundary.
- Client checks: `cd client && npm run lint` and `npm run build`.

## Why the database "looks off" when the backend is stopped

The React client never talks to MongoDB directly. The browser can only call the
Express API, and the API is the only process that holds the Mongoose/MongoDB
connection. So the chain is:

```
Browser (React)  →  Express API (:3000)  →  MongoDB (:27017)
```

- If MongoDB is running but the **API is stopped**, every request fails at the
  browser → API hop. Sign-in and listings look empty or broken even though the
  data is still safely in MongoDB.
- If the API is running but **MongoDB is stopped**, the API starts but queries
  fail; `GET /api/health` reports `{ "db": false }`.
- The client shows a banner when either hop is down (`/api/health`), so you can
  tell the difference instead of assuming the database was wiped.

To recover: start MongoDB, then `npm run dev` in the project root, then reload
the client. Verify with `http://localhost:3000/api/health`.
