# Aashiana v1 release verification

Run date **13 December 2026**. The test baseline was `b4ba1ed681a782fec768c0846f1ffe5b08765fdc` plus the property search retry fix. Verification used a production frontend build and Express in production mode behind loopback HTTPS, with disposable MongoDB data and a local SMTP mailbox. Browser checks used Chromium at 390 px and 1440 px. No staging URL or release owner was supplied.

## Local results

| Checklist area | Evidence |
| --- | --- |
| Build and baseline | Installed from both lockfiles. The production client build and API smoke suite passed. Lint reported zero errors and three existing warnings in the company and admin pages. A browser loaded direct links under HTTPS and the health endpoint returned JSON with `db: true`. Browser sign-up issued a secure, HTTP-only session cookie. |
| Marketplace | A guest opened a shared filtered URL, loaded the uploaded listing photo, sent an inquiry, and reported the listing. API checks covered pending and archived visibility, owner and agent listing access, and location and price filters. The public listing displayed a map pin from stored coordinates. |
| Accounts | Browser checks covered buyer signup, inline validation, profile persistence, favorite saving, sign-out and sign-in, and reopening and deleting saved searches. The reset link reached a local SMTP mailbox and opened the configured HTTPS origin. Resetting the password revoked the existing session. API checks covered expiry and single use. |
| Company and admin | A company owner created and edited a listing on desktop, uploaded a PNG and opened the inbox on mobile. The API smoke suite covered agency invitations, inquiry assignment and isolation, company review, and report moderation. Browser checks verified listing approval, rejection, poster feedback, and public visibility. Browser provider approval covered rejection, resubmission, approval, and public visibility. |
| Services | The browser covered requests, quote submission, withdrawal and resubmission, assignment, completion and review. The API smoke test verified that concurrent quote acceptance produced one assignment. |
| Tenancy | A landlord created and edited a tenancy and shared a file. The tenant downloaded matching bytes on mobile. Ending the tenancy preserved access for the tenant, and removing the file revoked the download. The API suite checked outsider denial. |
| Recovery and persistence | A forced first-page search outage showed an error and a keyboard-activated retry reached the empty state after recovery on both viewport sizes. A test inbox captured reset and inquiry email. The API returned the expected USD fallback and the uploaded photo survived an API restart. |
| Migration and restore rehearsal | Restart backfilled an older account and rental with expected email, role, status, location and pricing defaults. Restored a representative listing and tenancy records into a second disposable database and compared the restored photo byte for byte. The local source rollback reference is `b4ba1ed681a782fec768c0846f1ffe5b08765fdc`. The fix changes client behavior and introduces no migration. |

To repeat the search regression, fail once the first `/api/listing/get` request with a `startIndex=0` query. Open a filtered URL and confirm the error appears. Focus **Try again** and press Enter. Confirm that a new request succeeds using the same filters and that the error is replaced by results or the empty state. Repeat at desktop and mobile widths.

## Staging sign-off pending

- Confirm the staging URL, release owner, approved support email and phone, and public launch region.
- Check the public HTTPS certificate and routing. Repeat the critical journeys and the [post-deployment checks](runbook.md#post-deployment-checks) on the hosted build.
- Verify delivery through the configured SMTP provider, the configured map and geocoding services, and the live exchange-rate provider or approved USD fallback.
- Confirm the hosted storage volumes or media provider. Restore a scheduled MongoDB and asset backup to an isolated instance and verify private tenancy files and their permissions. Confirm the deployed rollback target and owner.

Local evidence supports staging verification. Production sign-off remains open.
