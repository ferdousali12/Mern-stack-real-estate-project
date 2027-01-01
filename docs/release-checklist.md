# Aashiana v1 Release Checklist

Run this checklist on a staging build with separate data and test accounts. Record the commit, staging URL, check results, and release owner. The [PRD](PRD.md) includes marketplace, services and quotes, and tenancy in v1.

## Build and baseline

- [ ] Install from both lockfiles. Run the frontend lint and build and review warnings.
- [ ] Run `npm run test:api` against the staging test database or a disposable local database. Set the same `MONGO_URI` for the test API and smoke process.
- [ ] Verify HTTPS, a working client deep link, API JSON under `/api`, and `db: true` from `/api/health`.

## User journeys

- [ ] Guest searches and shares a filtered URL, views photos and details, submits an inquiry, and reports a listing. Pending and archived listings stay out of public search.
- [ ] Buyer signs up, signs in and out, uses the approved recovery flow, edits a profile, saves a property, and reopens or removes a saved search.
- [ ] Owner, agent, and company owner reach the correct forms, upload supported photos, submit a listing, and manage its status. A company owner can reach create, edit, and inbox through normal navigation.
- [ ] An admin approves and rejects a listing, reviews a company and provider, and moderates a report. The affected users see the result.
- [ ] An agency manager shares a private invitation link, the invited teammate opens it and joins, and the manager assigns an inquiry. The invited email alone gives no agency access. An ordinary team member and a second agency encounter their intended access limits.
- [ ] A customer opens a service request. An eligible provider submits a quote. The customer accepts one quote, follows completion, and adds a review. Two simultaneous acceptance attempts still produce a single assignment.
- [ ] A landlord sets up a tenancy. The tenant sees their record and approved documents. An unrelated account cannot access the record or download its documents. Ending a tenancy updates the participant views correctly.
- [ ] Repeat key flows on desktop and mobile. Check keyboard navigation, inline validation, and loading, empty, and failure states.

## Integrations and operations

- [ ] Verify mail delivery for the approved recovery and notification paths, map and location behavior, a live rate refresh or the expected conversion fallback, and upload persistence after restart.
- [ ] Verify the official support address, phone, and public launch region settings.
- [ ] Confirm backup and restore for MongoDB and assets, check migration behavior against representative existing data, and record the rollback target.
- [ ] Run the [post-deployment checks](runbook.md#post-deployment-checks) and record the evidence for release sign-off.

## Latest local evidence

### 31 December 2026 · `38fa2f9`

- Client lint and production build passed on Windows with Node 25.3.0. Lint reported three React `set-state-in-effect` warnings in Company and Admin.
- All 257 API smoke checks passed against an isolated database on local MongoDB 8.3. A supplemental check confirmed the landlord and tenant received the exact uploaded file as a private attachment. An unrelated account received HTTP 404 and a guest received HTTP 401.
- Desktop Chromium, Pixel 7 Chromium emulation, and iPhone 15 WebKit emulation passed rental inquiry submission and agency assignment, quote and completion notification links, and tenancy document sharing, download, and access feedback. These runs used fixture API responses against the local production build.
- Chromium ran on Playwright 1.66.1. The bundled WebKit failed to launch on Windows, so the iPhone checks used Playwright 1.58.2 with WebKit 26.0. That run logged notification fetch errors during the broader fixture suite and passed all notification assertions.
- The isolated API verified the password-reset SMTP failure path and used the USD-only exchange-rate fallback. Live provider delivery and staging sign-off are pending.

See the [13 December 2026 verification record](v1-release-verification.md) for earlier coverage.
