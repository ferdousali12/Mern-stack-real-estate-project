# Aashiana development plan — 17 December 2026

## Goal

Verify the v1.11 buyer journey against the local API and start the first owner workflow in Courtyard. The buyer UI is on main and passed iPhone WebKit emulation and laptop Chromium checks with test API responses. The last local launch attempt was blocked by Windows runner error 1920.

| Priority | Work | Acceptance check |
| --- | --- | --- |
| 1 | Start the latest main against local MongoDB. Use regular PowerShell if the Codex runner remains unavailable. | The homepage loads, the API health endpoint reports `"db": true`, and the preview stays running. |
| 2 | Verify the buyer journey with local data. Search for a rental, apply a budget and sort order, then sign in. Save and reopen the search, and save and remove a property. | Filters, sort order, and budget currency survive sign-in and reopening. Verify on laptop and iPhone Safari where available and record the device or emulator used. |
| 3 | Build the first Courtyard owner workflow. Group the owner's listings by status, make status easy to scan, and provide a clear route to edit each listing. Start this work while local startup is blocked if needed. | An owner can find a listing, understand its status, and reach the edit form on phone and laptop. Existing access rules still apply. Verify loading, empty, and error states. |
| 4 | Review and publish the owner changes once tested. | Run build and lint, record the browser checks, and push the tested changes to GitHub. |

The next release gates are v1.12 security and backend review, followed by hosted staging checks for HTTPS, email delivery, storage, and backup restore. See the [design roadmap](v1.10-ui-plan.md) and [release checklist](release-checklist.md).
