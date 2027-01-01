# Aashiana

A MERN real-estate app: Express + MongoDB API in `api/`, React + Vite client in `client/`.

## Project documents

| Document | What it covers |
| --- | --- |
| [Product requirements](docs/PRD.md) | The full v1 scope, user roles, and acceptance criteria. |
| [Technical plan and decisions](docs/TPD.md) | Current architecture, technical decisions, and implementation sequence. |
| [UI/UX design](docs/ui-ux-design.md) | Page layouts, shared patterns, and responsive behavior. |
| [Agent instructions](AGENTS.md) | What coding agents can change and how they verify their work. |
| [API reference](docs/api.md) | Request examples, authentication, and endpoint families. |
| [Release checklist](docs/release-checklist.md) | Staging checks required for the full v1 release. |
| [Operations runbook](docs/runbook.md) | Deployment, health checks, recovery, and rollback. |

The marketplace, service workflow, and tenancy management are implemented.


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

5. Start the API and client together, or in separate terminals:

   ```bash
   npm run dev:all             # API + Vite client together (concurrently)

   # or separately:
   npm run dev                 # API on http://localhost:3000
   cd client && npm run dev    # Vite client, proxies /api and /uploads to port 3000
   ```

6. Optional: with both servers and MongoDB running, exercise the main API
   flows (auth, roles, listing CRUD, filters, admin actions, inquiries, and the
   listing lifecycle) against a dedicated test database. Set MONGO_URI to that database for both the running API and the smoke-test process:

   ```bash
   npm run test:api
   ```

   The smoke test creates temporary users, companies, invitations, listings,
   inquiries, and reports, and deletes them when it finishes. It also checks
   `/api/health`, the inquiry honeypot, the 7-day duplicate rule, duplicate
   phone attachment to a shared agency inbox, inquiry assignment rules,
   company/invite isolation and expiry, report permissions and moderation
   logging, the per-IP inquiry rate limit, and pending-listing visibility.

## Courtyard browser review

Use a local or dedicated test database with an active rental, a seller account,
and an agency manager account. Start the app with `npm run dev:all`, open the
client URL printed by Vite, and check that `/api/health` reports `"db": true`.

Run these checks in an iPhone-sized WebKit view and a laptop-sized Chromium view:

| Journey | What to verify |
| --- | --- |
| Rental discovery | Search by neighborhood. Apply a budget and open a rental. Check monthly rent, deposit, agent fee, and the last seller confirmation. Use **Back to listings** and confirm the original filters and budget currency return. |
| Inquiry | Open **Send inquiry** on a rental. Use test contact details. Confirm the message appears in the intended seller or agency inbox and an authorized agency manager can assign it. |
| Listing editor | Create or edit a rental. Submit with a missing price, then try a photo upload that fails. Confirm the form keeps entered details and existing photos, then recover and check the status shown after saving. |

Record the browser, viewport, route, and reproduction steps for each failure.
The [release checklist](docs/release-checklist.md) covers the separate staging
checks for email, storage, and other integrations.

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
| `APP_URL` | For password reset | — | Public web origin used for reset links. Use HTTPS in production. |
| `TRUSTED_PROXIES` | Behind a trusted proxy | — | Comma-separated proxy IPs or CIDRs for per-client throttling when the proxy sets forwarding headers. |
| `EXCHANGE_RATE_API_URL` | No | `https://api.frankfurter.app/latest?from=USD` | Primary free exchange-rate source (no key). Open ER API is used as fallback. |
| `CLOUDINARY_CLOUD_NAME` | No | — | Enables Cloudinary uploads when set together with the key and secret |
| `CLOUDINARY_API_KEY` | No | — | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | No | — | Cloudinary API secret |
| `CLOUDINARY_FOLDER` | No | — | Optional Cloudinary folder for uploads |
| `SMTP_HOST` | For password reset | — | SMTP host for reset emails and optional inquiry notifications |
| `SMTP_PORT` | No | `587` | SMTP port (`465` enables TLS) |
| `SMTP_USER` | For password reset | — | SMTP username |
| `SMTP_PASS` | For password reset | — | SMTP password |
| `SMTP_FROM` | No | `SMTP_USER` | From address for inquiry emails |
| `INQUIRY_RATE_LIMIT_MAX` | No | `5` | Public inquiries allowed per IP per window |
| `INQUIRY_RATE_LIMIT_WINDOW_MS` | No | `3600000` | Inquiry rate-limit window in milliseconds |
| `VITE_CONTACT_EMAIL` | No | `hello@aashiana.com` | Footer email address |
| `VITE_CONTACT_PHONE` | No | `+920000000000` | Footer `tel:` link |
| `VITE_CONTACT_PHONE_DISPLAY` | No | `+92 000 0000000` | Footer phone text |
| `VITE_CONTACT_LOCATION` | No | Peshawar, Khyber Pakhtunkhwa, Pakistan | Footer address |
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
- `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` — request a one-time email link and set a new password. Links expire after 30 minutes. Resetting a password ends existing sessions.
- `PUT /api/user/:userId/update` — requires auth, owner only
- `GET /api/user/favorites` — requires auth, returns saved listing IDs and listings
- `GET /api/listing/get`, `GET /api/listing/:id` — `:id` is visibility-aware (owners/admins can read non-active listings)
- `GET /api/listing/:id/public` — listing plus only the safe public poster fields (username, role, agency, languages, member since)
- `POST /api/listing/:id/reveal-phone` — returns the poster's phone and increments `phoneReveals`
- `POST /api/listing/:id/favorite` — requires auth, toggles a saved listing
- `GET /api/listing/mine` — requires auth, returns the signed-in user's listings
- `POST /api/listing/create`, `PUT /api/listing/update/:id`, `DELETE /api/listing/delete/:id` — require auth, owner or admin for update/delete
- `PATCH /api/listing/:id/status` — poster lifecycle actions (sold/rented/archived/reactivate) and admin moderation (approve/reject/archive)
- `PATCH /api/listing/:id/feature` — admin only, toggles featured
- `POST /api/listing/upload` — requires an agent, owner, company-owner, or admin session; multipart field `images`, up to 10 files, 5 MB each, JPG/PNG/WEBP only
- `POST /api/inquiry` — public inquiry (honeypot, rate limit, self-inquiry and 7-day duplicate rules; duplicate phones attach to the agency's open lead)
- `GET /api/inquiry`, `GET /api/inquiry/unread-count`, `GET /api/inquiry/:id`, `PATCH /api/inquiry/:id/status` — require auth; posters see their own inquiries, company members share their agency inbox, admins see all
- `PATCH /api/inquiry/:id/assign` — company owner/manager or admin sets the single assignee; every change is appended to the inquiry's reassignment log
- `GET /api/company`, `GET /api/company/:slug` — public approved company directory and company page (about, city, contact, team, active listings)
- `GET|POST|PATCH /api/company/me` — signed-in company workspace: read, create (one company per owner), and edit
- `GET /api/company/me/listings`, `GET /api/company/me/stats` — agency-wide listings and totals
- `POST /api/company/me/members`, `GET /api/company/me/invites`, `DELETE /api/company/me/invites/:id` — invite by email, list, revoke (7-day link)
- `PATCH|DELETE /api/company/me/members/:userId` — change a teammate's role or remove them
- `POST /api/company/join`, `POST /api/company/accept-invites` — accept a private invitation token as the signed-in account with the invited email
- `POST /api/report` — public listing report (signed-in users are limited to one report per listing; guests are rate-limited)
- `GET /api/admin/reports`, `PATCH /api/admin/reports/:id` — admin report queue and moderation actions (`reviewing`, `hide`, `dismiss`, `ban`, `resolve`) with an action log
- `GET /api/admin/companies`, `PATCH /api/admin/companies/:id/approval` — admin company approval queue
- `GET /api/locations/countries`
- `GET /api/locations/regions?country=PK`
- `GET /api/locations/cities?region=<regionId>&q=<prefix>`
- `GET /api/rates` — latest cached USD exchange rates (free provider, cached in MongoDB)
- `GET /api/health` — reports `{ db: true|false }`; used by the client status banner

`GET /api/listing/get` supports `searchTerm`, `offer`, `furnished`, `parking`, `type`, `propertyKind`, `rentPeriod`, `listingStatus` (default `active`), `country`, `region`, `city`, `area`, `lat`, `lng`, `radiusKm`, `minPrice`, `maxPrice`, `priceCurrency` (interprets min/max in that currency), `beds`, `baths`, `sort`, `limit`, and `startIndex`. The Home page exposes these as a filter panel and keeps the selected filters in the URL, so filtered results can be shared or bookmarked. `lat`/`lng` with `radiusKm` (default 50 km) do a radius search around a point.

## Notes

- Signup and signin both set an httpOnly `access_token` cookie; the client stores the user in React context and rehydrates it via `/api/auth/me`.
- Emails are trimmed and lowercased on signup, signin, and profile update. On startup, a repeatable migration normalizes existing emails and logs any duplicates it has to skip instead of crashing.
- Signup supports buyer, property owner, agent, company-owner, and service-provider accounts. Admin accounts must be assigned separately. Owners can create rent listings, agents can create rentals and sales, company owners and admins can create either. New agent/owner/company listing submissions start `pending` and must be approved by an admin. Admin-created listings go live immediately. Admins can edit or delete any listing while preserving its owner.
- Listing lifecycle: `pending → active → sold/rented → archived`, with reactivation. Posters manage status from Profile ("My Listings"); admins moderate from Admin → Listings (approve, reject with a reason the poster can see, feature, archive, delete). Public search, home, and detail pages only expose `active` listings; posters and admins can still open their own non-active listings.
- `/profile`, `/create-listing`, and `/update-listing/:id` are protected on the client by `RequireAuth`. Agents, property owners, and company owners can use the create form. The edit form and inbox also admit admins. The API independently verifies the cookie on protected routes.
- Home keeps filters in the URL and loads pages of 12 listings with a "Load more" button (`startIndex` under the hood).
- Listings store a structured `location` (ISO country code, region, city, area, street, postal code, coordinates, and a GeoJSON point). The listing form uses cascading country/region/city selects, free address search (Nominatim by default), and a Leaflet map pin; the listing page shows the pin. A startup migration gives pre-existing listings a default PK / Khyber Pakhtunkhwa / Peshawar location without overwriting values that already exist.
- Home supports country filtering plus "near me" radius search; the header country switcher stores the visitor's preferred country in `localStorage`.
- Listings store `currency` (ISO 4217) and a computed `priceUsd` for cross-currency sorting/filtering. Exchange rates come from a free provider (frankfurter.app, fallback open.er-api.com), are cached in MongoDB, refreshed daily by a scheduler, and fall back to the last cached rates on failure.
- Visitors can pick a display currency (header/profile). The choice is saved in `localStorage` and in the signed-in user's profile (`preferredCurrency`). Prices show the original currency and an approximate converted value (e.g. "AED 1,200,000 (about USD 326,000)").
- Money uses `Intl.NumberFormat` per currency/locale. Lakh/crore wording is used only for PKR, INR, BDT, NPR, and LKR.
- Area is stored in square meters and can be displayed as sq ft, sq m, marla, kanal, acre, or hectare. Rent listings include a period (month/week/year/night). Listings also include property kind, floors, year built, furnishing, amenities, and listing status (draft/pending/active/sold/rented/archived). A repeatable startup migration backfills safe Phase 3 defaults and `priceUsd` for existing listings.
- Profile includes a "My Listings" section with edit, delete, mark sold/rented, archive, and reactivate actions. Profile also stores optional contact fields (phone in E.164, agency name, languages) shown on the public contact card.
- Each listing page has a contact card (sticky sidebar on desktop, bottom bar on mobile). "Show phone" reveals the poster's number and counts the reveal; "WhatsApp" opens `wa.me` with a prefilled listing title and URL; "Send inquiry" posts to the public inquiry endpoint. Posters see "This is your listing" instead.
- Inquiries are stored per listing and poster, with `new`/`contacted`/`closed` status, search, and a header unread badge. The public endpoint uses a honeypot, a per-IP rate limit, blocks self-inquiries, and merges duplicate phone + listing submissions within 7 days. Agency leads are shared: the same phone number attaches to the agency's existing open inquiry (showing the current assignee) instead of creating a duplicate. If SMTP is configured, the poster also gets an email.
- Company workspace: one company per owner. Owners and managers share a private 7-day invitation link with each teammate. The teammate opens it and signs up or signs in with the invited email to join. Owners and managers can change team roles or remove people. All agency members see the shared inbox and agency listings; only owners/managers can reassign a lead, and agents see "Assigned to <name>" read-only. Each inquiry has one assignee and a log of who changed it, when, and from/to whom. Companies are public at `/company/:slug` after admin approval and can be used as a search filter on Home (`?company=<slug>`).
- Listing reports: any visitor can report a listing with a reason and an optional note. Signed-in users can report each listing once; guests are rate-limited. Admins review reports in Admin → Reports and can mark reviewing, hide the listing, dismiss the report, resolve it, or ban the poster; every action is logged with the admin name and note.
- Providers set up their business profile at `/provider/profile`. Admins review submissions in Admin → Providers. The public directory at `/providers` only shows approved profiles for active provider accounts. Profile edits go back through review. Providers can see the rejection reason and resubmit.
- Customers can submit and track work at `/service-requests`. Approved providers use `/provider/jobs` to see matching work and manage their quotes. The selected provider sees the exact address once assigned.
- Assigned providers mark jobs complete from Provider jobs. Customers can then leave one rating and optional feedback from My service requests. Public profiles show the aggregate rating, and the customer and assigned provider can read the feedback.
- Property owners manage their rental tenancies at `/tenancies`. Tenants can see their rent schedule and download shared PDFs, PNGs, or JPGs. Files are limited to 5 MB and stored privately in MongoDB. Ended tenancies stay available to their participants.
- Photo uploads accept up to 10 JPG/PNG/WEBP files of 5 MB each. Files are checked by their actual bytes, not just the extension. Cloudinary is used when `CLOUDINARY_*` is configured; otherwise files are stored in `api/uploads/` (gitignored) and served from `/uploads`. Removed images and deleted listings clean up their stored files. Pasted image URLs still work.
- Signed-in users can save listings with the heart on cards and detail pages, then review them on `/saved`. Guests are sent to sign in and returned to the listing. Each card shows its save count.
- Signed-in users can name and save the current property filters from Home. They can reopen or delete searches from the Saved searches view at `/saved?view=searches`. Reopening a search preserves its budget currency.
- Client routes are code-split with `React.lazy`/`Suspense`, keeping the initial bundle under 500 kB. `npm run dev:all` starts the API and client together.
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
