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
- [ ] An agency manager invites a teammate, receives an inquiry, and assigns it. An ordinary team member and a second agency encounter their intended access limits.
- [ ] A customer opens a service request. An eligible provider submits a quote. The customer accepts one quote, follows completion, and adds a review. Two simultaneous acceptance attempts still produce a single assignment.
- [ ] A landlord sets up a tenancy. The tenant sees their record and approved documents. An unrelated account cannot access the record or download its documents. Ending a tenancy updates the participant views correctly.
- [ ] Repeat key flows on desktop and mobile. Check keyboard navigation, inline validation, and loading, empty, and failure states.

## Integrations and operations

- [ ] Verify mail delivery for the approved recovery and notification paths, map and location behavior, a live rate refresh or the expected conversion fallback, and upload persistence after restart.
- [ ] Verify the official support address, phone, and public launch region settings.
- [ ] Confirm backup and restore for MongoDB and assets, check migration behavior against representative existing data, and record the rollback target.
- [ ] Run the [post-deployment checks](runbook.md#post-deployment-checks) and record the evidence for release sign-off.

## Prior local evidence

The audit passed the production frontend build and 119 marketplace API smoke checks. Lint had three warnings and zero errors. The browser preview timed out, and exchange rates used USD fallback. Recheck the full v1 release with a representative staging deployment.
