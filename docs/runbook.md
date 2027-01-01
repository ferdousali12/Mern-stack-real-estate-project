# Aashiana Operations Runbook

The API defaults to port 3000 and accepts a configured `PORT` and the built client is produced in `client/dist/`. The hosting provider, production domain, alert destination, and backup owner still need to be recorded for the actual deployment.

## Prepare the environment

1. Set production secrets through the hosting environment. Configure `MONGO_URI`, `JWT_SECRET`, and `NODE_ENV=production` for the API. Configure approved SMTP, media, and rate settings as required. See the [README](../README.md#environment-variables) for the supported names.
2. Set public `VITE_*` variables before building the client. They are included in the client bundle. Keep database, JWT, SMTP, and storage secrets on the server.
   Set server-only `APP_URL` to the public HTTPS origin and configure SMTP for reset links. Behind a reverse proxy, configure `TRUSTED_PROXIES` for the proxy addresses that set forwarding headers so password reset limits apply per client. Use a shared limiter before running the public API on multiple replicas. For the isolated API smoke run, set `TRUSTED_PROXIES=loopback` on the loopback-only test API so its synthetic client addresses are interpreted correctly.
3. Run `npm ci`, `npm --prefix client ci`, and `npm --prefix client run build` for the release commit. Start the API with `npm start` from the repo root. Serve the built client with SPA fallback for frontend routes.
4. Route `/api/` to Express behind HTTPS. Route `/uploads/` to Express when using local listing storage. Give local uploads a persistent volume and include it in backups. If using Cloudinary, verify production upload retrieval and deletion.
5. Before API startup on a fresh release, confirm a recent backup and review startup migrations. Record the deployment commit and prior working release. Verify the approved private storage path before enabling tenancy documents.
6. Complete the [release checklist](release-checklist.md) in staging before moving the release to production.

## Post-deployment checks

- Open home, a known public listing, and an authenticated dashboard. Open a client deep link directly and confirm that the browser renders it.
- Request `/api/health` and check the JSON field `db`. The API waits for MongoDB and startup migrations before listening. Once running, the health endpoint returns HTTP 503 if MongoDB is disconnected.
- Check sign-in and sign-out under HTTPS with a designated test account. Confirm that API requests return JSON and a known uploaded property photo loads.
- Check application logs for startup errors, migration failures, and repeated rate or email delivery failures. Use operational test recipients when mail verification is required.

## Clean up unused local listing photos

Run `npm run cleanup:listing-photos` from the API working directory with an explicit `MONGO_URI` for the database that owns the upload volume. The default is a report only. It keeps referenced files from listings in every status, files modified within the last seven days, unknown filenames, symlinks, and external or Cloudinary assets.

To apply the reviewed cleanup, back up the upload volume and stop all API instances, seeders, and other direct listing writers attached to the database and volume. Run `npm run cleanup:listing-photos -- --apply` with the same working directory and database. The command rescans references and refuses to run while a current API instance or seeder holds a writer record. An interrupted writer or cleanup can leave a maintenance record behind. Reconcile it only after confirming every process that could hold it has stopped. Older API versions and ad hoc database writes do not participate in this guard.

## Clean up unused Cloudinary listing photos

Use `npm run cleanup:listing-photos -- --cloudinary` to preview. The same database and Cloudinary account must be configured as on the API. New listing uploads record the immutable Cloudinary asset ID and the public ID issued by Aashiana. The preview only considers those receipts. It verifies each candidate against Cloudinary, skips assets with changed identity, and checks references from listings of every status. Keep Cloudinary assets with missing receipts in place.

Back up the assets, stop listing writers, and add `--apply` only after reviewing the preview. The maintenance lock prevents the current API or seeder from starting during deletion. Pause dashboard or external asset edits for this window as well. Each deletion targets one confirmed asset ID. A failed provider call stops the run. Photos served through separate external proxy aliases need their own retention workflow.

### Run the live Cloudinary cleanup test

Create the GitHub environment `cloudinary-test`. Set `CLOUDINARY_TEST_CLOUD_NAME` as an environment variable, and set `CLOUDINARY_TEST_API_KEY` and `CLOUDINARY_TEST_API_SECRET` as environment secrets. Use a separate Cloudinary product environment with access to upload images, look up resources by asset ID, and delete its test assets. Use credentials scoped to that test environment. A repository maintainer can run **Cloudinary cleanup live test** from `main` and enter the test cloud name to confirm the target.

The workflow uses disposable MongoDB and a unique fixture folder for each run. It creates three synthetic images, verifies a dry run, and removes one unused image. It verifies that a transformed photo still referenced by an archived listing and a recent upload remain in Cloudinary. Those two test fixtures remain available for inspection in the reported folder.

## Diagnose incidents

| Symptom | Check first |
| --- | --- |
| Empty search and connection banner | Check API reachability, `/api/health`, then MongoDB connectivity from the API process. |
| Sign-in succeeds and the session immediately disappears | Check HTTPS, cookie delivery, same-origin routing, and consistent JWT secret configuration. |
| API request returns HTML | Check that proxy rules route `/api/` ahead of the SPA fallback. |
| Photos disappear after redeploy | Check the persistent upload mount or Cloudinary credentials and permissions. |
| A listing photo upload fails while the form is open | Keep the form open. Use **Retry upload** to resend the selected files, or **Discard failed photos** to remove only those files; typed fields and photos that were already uploaded stay in the form. If retry still fails, inspect `POST /api/listing/upload` and the API/proxy/storage path. |
| Inquiries arrive without email | Verify that the inquiry exists and check SMTP configuration, delivery logs, and test recipient. |
| Password reset email is unavailable or never arrives | Check `APP_URL`, SMTP credentials and sender, and provider delivery for a staging account. Verify that the email link opens the public frontend and that a new link can be requested after the one-minute send cooldown. |
| Converted prices are unavailable | Check `/api/rates`, cached rates, configured provider reachability, and the original-currency display. |

### Recover a failed listing photo upload

Do not reload or leave the listing form: its current React state keeps the typed
fields and successfully uploaded photo URLs. A failed selection stays queued and
temporarily disables listing submission so it cannot be silently omitted.

1. Check that each queued file is JPG, PNG, or WEBP, no larger than 5 MB, and
   that the listing will contain no more than 10 photos.
2. Choose **Retry upload**. When the error clears and each new thumbnail appears,
   review the form and submit it normally.
3. If those files are optional, choose **Discard failed photos** instead. This
   clears only the failed selection; existing thumbnails and other form values
   remain available for submission.
4. If retry fails again, inspect the `POST /api/listing/upload` response, confirm
   the user still has an eligible signed-in role, then check API reachability,
   reverse-proxy routing, and local-upload or Cloudinary configuration. The
   endpoint contract is listed in the [API overview](../README.md#api-overview).

The Chromium and WebKit smoke journey in
[`.github/buyer-preview.cjs`](../.github/buyer-preview.cjs) verifies both the
retry and discard paths, including preservation of typed prices and existing
photo thumbnails.

## Back up and roll back

1. Back up MongoDB and local or provider-managed assets under the agreed retention schedule. MongoDB backups now include private tenancy documents. Test recovery in an isolated environment, including document access for the landlord and tenant and denial for an unrelated account.
2. If a release fails, capture the failing request, time, and commit. Return the client and API to the last known working release if the existing database and asset state are compatible.
3. If a migration made rollback unsafe, preserve the current data and confirm the recovery plan with the operator before restoring. Identify which writes since the backup could be lost.
4. Repeat the post-deployment checks, then record the incident and the verified recovery point.
