# Aashiana API Reference

The Express API is mounted under `/api`. This guide documents the current endpoints, including interfaces whose v1 client screens are still pending. The route implementations are in [api/routes](../api/routes), with access and validation logic in [api/controllers](../api/controllers).

## Authentication and errors

Sign-up and sign-in issue the HTTP-only `access_token` cookie. Send that cookie on protected routes. `GET /api/auth/me` restores the signed-in session, and sign-out revokes that session and clears its cookie. Browser account changes use the same origin as the app. Admin access is provisioned separately.

For handled errors, responses use fields such as `success`, `statusCode`, and `message`. A protected request can return `401` for an invalid session, `403` for a disallowed role or action, or `404` for a missing or inaccessible record, depending on the route.

## Marketplace and account endpoints

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`, `GET /api/auth/me` | Account sessions and account creation. |
| `POST /api/auth/forgot-password` | Accepts `email`. Returns the same `202` acknowledgment for valid addresses regardless of account status. Requires configured reset mail. |
| `POST /api/auth/reset-password` | Accepts the emailed `token` and a new `password`. Returns `200` after consuming the token and ending earlier sessions. Invalid, expired, or used links return `400`. |
| `PUT /api/user/:userId/update`, `GET /api/user/favorites` | Update one's profile and read favorites. Changing email or password requires the current password and revokes earlier sessions and reset links. Password confirmations are limited to ten per account per 15 minutes per API process. |
| `GET /api/user/saved-searches`, `POST /api/user/saved-searches`, `DELETE /api/user/saved-searches/:id` | Manage the account's own saved searches. Creation takes `label` and a Home search path in `query`, such as `/?type=rent&beds=2`. Each account can keep up to 20 searches. |
| `GET /api/listing/get`, `GET /api/listing/:id`, `GET /api/listing/:id/public` | Search properties and read a listing subject to visibility. The public detail route includes public poster fields. |
| `POST /api/listing/:id/reveal-phone`, `POST /api/listing/:id/favorite` | Reveal the public contact phone or toggle a signed-in user's favorite. |
| `GET /api/listing/mine`, `POST /api/listing/create`, `PUT /api/listing/update/:id`, `DELETE /api/listing/delete/:id` | Private listing management with route and record checks. |
| `POST /api/listing/upload` | Upload up to ten JPG, PNG, or WEBP photos, each up to 5 MB, as multipart `images`. |
| `PATCH /api/listing/:id/status`, `PATCH /api/listing/:id/feature` | Manage lifecycle or feature a listing. Featuring is admin-only. |
| `POST /api/inquiry`, `GET /api/inquiry`, `GET /api/inquiry/unread-count`, `GET /api/inquiry/:id` | Submit a public inquiry or access the protected inbox. |
| `PATCH /api/inquiry/:id/status`, `PATCH /api/inquiry/:id/assign` | Update inquiry status or assign an agency lead, subject to authorization. |
| `GET /api/company`, `GET /api/company/:id` | Browse approved companies. The detail handler accepts a public slug. |
| `GET/POST/PATCH /api/company/me`, `GET /api/company/me/listings`, `GET /api/company/me/stats` | Signed-in agency workspace, listings, and stats. |
| `POST /api/company/me/members`, `GET /api/company/me/invites`, `DELETE /api/company/me/invites/:id`, `PATCH/DELETE /api/company/me/members/:userId` | Manage agency invitations and members. |
| `POST /api/company/join`, `POST /api/company/accept-invites` | Accept an invitation with its private `token` and the signed-in account for the invited email. The compatibility endpoint returns zero accepted invitations if called without a token. |
| `POST /api/report` | Submit a listing report. |
| `GET /api/admin/users`, `PATCH /api/admin/users/:userId/role`, `PATCH /api/admin/users/:userId/status` | Search and moderate user accounts as an admin. Disabling or re-enabling an account revokes its prior sessions and pending password reset links. |
| `GET /api/admin/companies`, `PATCH /api/admin/companies/:id/approval` | Review company profiles as an admin. |
| `GET /api/admin/reports`, `PATCH /api/admin/reports/:id` | Review the admin report queue and record moderation actions. |
| `GET /api/dashboard/summary` | Read the signed-in account's dashboard information. |
| `GET /api/locations/countries`, `GET /api/locations/regions`, `GET /api/locations/cities`, `GET /api/rates`, `GET /api/health` | Location data, cached rate data, and API health. |

### Read examples

```text
GET /api/listing/get?country=PK&type=rent&beds=2&limit=12&startIndex=0
GET /api/locations/regions?country=PK
GET /api/locations/cities?region=REGION_ID&q=Pes
```

Listing search returns an object with `listings` and `total`. For a healthy local API, `GET /api/health` returns a response shaped like:

```json
{
  "success": true,
  "db": true,
  "uptime": 30
}
```

## Providers, services, and tenancy

| Method and path | Purpose |
| --- | --- |
| `GET /api/provider`, `GET /api/provider/:id`, `GET /api/provider/me`, `PUT /api/provider/profile` | Browse approved profiles for active provider accounts or manage the signed-in provider’s profile. The directory accepts `category` and `page`, and returns `providers` and `hasMore`. Saving changes sends a profile back to pending review. |
| `GET /api/admin/providers`, `PATCH /api/admin/providers/:id/approval` | Admin provider queue and decisions. Send the reviewed `updatedAt` value as `reviewedUpdatedAt` to reject a decision on an outdated profile with `409`. |
| `GET /api/provider/jobs`, `GET /api/provider/assignments`, `GET /api/provider/quotes`, `GET /api/provider/reviews` | Provider workflow data. |
| `POST /api/provider/jobs/:id/quote`, `DELETE /api/provider/quotes/:id` | An approved provider can submit or update a pending quote on matching work. The quote owner can withdraw it while the request is open. |
| `POST /api/service-requests`, `GET /api/service-requests/mine`, `GET /api/service-requests/:id` | Create or read authorized requests. Creation takes a supported `category`, `title`, and `description` and accepts an optional `tenancyId` for participants. |
| `PATCH /api/service-requests/:id/status`, `POST /api/service-requests/:id/quotes/:quoteId/accept`, `POST /api/service-requests/:id/review` | The assigned provider can send `status: "done"` to complete accepted work. The requester can then submit one review with a `rating` from 1 to 5 and an optional `comment`. A duplicate review returns `409`. Quote acceptance optionally takes the quote’s `updatedAt` as `reviewedUpdatedAt`. An unavailable or changed quote returns `409`. |
| `GET /api/tenancy/mine`, `GET /api/tenancy/owned`, `GET /api/tenancy/:id` | Read tenancy records scoped to the requesting account and route. |
| `POST /api/tenancy`, `PATCH /api/tenancy/:id` | Create or update a tenancy as an eligible property owner or admin. |
| `POST /api/tenancy/:id/documents`, `GET /api/tenancy/:id/documents/:documentId`, `DELETE /api/tenancy/:id/documents/:documentId` | Landlords share PDF, PNG, or JPG files up to 5 MB using multipart `document` and optional `name`. Tenancy participants can download files as private attachments. Landlords can remove shared files. |

See the [technical plan](TPD.md) for planned API work and the [release checklist](release-checklist.md) for verification.
