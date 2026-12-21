# Aashiana Technical Project Document

This plan supports the [v1 PRD](PRD.md). It records the current system, technical decisions, and the work needed to deliver the full release.

## Current architecture

The React and Vite client runs in `client/`. It calls the Express API under `/api` and uses React Router for public and protected routes. Express uses Mongoose to access MongoDB. In development Vite proxies `/api` and `/uploads` to the API on port 3000. The API serves locally stored listing media under `/uploads`. Cloudinary can be configured for listing uploads.

| Concern | Entry points and data |
| --- | --- |
| Session and authorization | `client/src/context/UserProvider.jsx`, `client/src/App.jsx`, `api/middleware/auth.middleware.js`, and `User`. A JWT is stored in an HTTP-only cookie. Protected requests load the account's role and status. |
| Discovery and listings | `client/src/pages/Home.jsx`, `Listing.jsx`, and `CreateListing.jsx`. The listing API stores structured location, coordinates, original currency, and a USD price for comparison. |
| Agencies, leads, and reports | `Company`, `CompanyInvite`, `Inquiry`, and `Report` models. Membership and the company role affect workspace actions. Public company results require approval. |
| Providers and services | Provider signup leads to `/provider/profile`, admin review is under `/admin?tab=providers`, and approved profiles appear at `/providers`. Customers use `/service-requests` and providers use `/provider/jobs`. Quote writes and assignment share the `ServiceRequest` document so concurrent actions are atomic on standalone MongoDB as well. Older quotes are read from `Quote` and copied into their request on the first write. |
| Tenancy | `Tenancy` binds a rental listing to a tenant and landlord. `TenancyDocument` stores private file bytes separately from tenancy metadata. The authenticated download checks the tenancy participant and document ownership before reading bytes. |
| Integrations | Leaflet and configurable map/geocoder providers, cached exchange rates, optional SMTP inquiry notifications, and optional Cloudinary listing media. |

## Technical decisions

| Decision | Rationale and implementation boundary |
| --- | --- |
| Keep the React, Express, and MongoDB stack for v1 | Existing marketplace flows and the newer services already use it. Extend the normal client routes and API controllers so existing consumers retain their behavior. |
| Use the API as the authority for permissions | Client navigation and route guards should reflect API permissions. Enforce account role, record ownership, agency membership, or tenancy participation at the API as appropriate to the resource. |
| Preserve public listing semantics | Keep pending and other non-active listings out of public discovery. Keep original price and currency available when conversion is unavailable. |
| Serve the production client and API behind a common HTTPS origin | This is the proposed topology for the client's relative API URLs and secure session cookie. The hosting provider and reverse proxy still need selection. Verify asset and SPA routing independently from API and upload routing. |
| Keep private tenancy documents behind participant access checks | Verify authorization for both metadata and file retrieval. Select private storage and an authenticated or short-lived delivery mechanism before enabling document sharing. Keep public listing photos separate. |

## Implementation sequence

1. **Marketplace and account gaps.** Company-owner route access, saved searches, and email password reset are implemented. Saved searches reuse the Home filter URL and preserve the budget currency when reopened. Reset tokens are stored as hashes, expire after 30 minutes, and are consumed in the same database update that changes the password and revokes earlier sessions. Verify password reset delivery through the staging SMTP provider.
2. **Service-provider and request interfaces.** Provider onboarding, the public directory, customer requests, quoting, assignment, completion, and reviews are implemented. Service matching checks approved providers by category, city, and neighborhood. A profile with no neighborhoods covers the whole of each listed city. Older requests without a neighborhood retain city-level matching. An authenticated in-app feed shows recent matching open requests, received, updated, withdrawn, and accepted quotes, completed jobs, and customer reviews for assigned providers. Quote acceptance and completion timestamps are recorded in the same request update as the status transition, so retries do not create duplicate alerts. Quote changes are recorded with the edit or withdrawal in a bounded request history. It refreshes while the app is visible and stores only the account’s read-through timestamp. The API smoke suite covers competing quote acceptance, completion permissions, and duplicate review prevention. The unique index on `Review.serviceRequestRef` enforces one review per job.
3. **Tenancy interfaces and documents.** The `/tenancies` workspace separates managed and rented properties. The API enforces listing ownership for creation, tenancy membership for reads, and landlord permissions for file changes. Legacy document links remain identifiable by name and need a private re-upload. Ended tenancies retain shared files.
4. **Staging and release.** Exercise real SMTP, uploads and file retention, rate refresh, secure cookies over HTTPS, and startup migrations against appropriate staging data. Run the [release checklist](release-checklist.md) before public launch.

## Verification and compatibility

- Use the [API reference](api.md) to check the method, request shape, and access rules when wiring an interface.
- For changes to permissions or status flows, verify both allowed and denied cases, including second-agency and unrelated accounts where applicable.
- Review startup changes under `api/migrations/` against a backup or sanitized copy. Handle existing data and repeated runs.
- GitHub Actions runs the build, lint, API smoke suite, backend safety tests, dependency audit, and browser checks on iPhone WebKit and laptop Chromium. Hosted integrations and production migration behavior are verified separately on staging. Listing-photo cleanup is an offline, dry-run-first maintenance command guarded against concurrent API or seeder access. Cloudinary cleanup requires an app-recorded asset ID and matching provider metadata before deletion.
- Document a new technical decision here when it changes auth, storage, hosting, API compatibility, or release dependencies.
