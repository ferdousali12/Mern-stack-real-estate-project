# Aashiana development plan for 2 January 2027

Today’s task is to confirm the release baseline on `main` and record where to resume staging verification.

- The [dependency and repository audit](https://github.com/ferdousali12/Mern-stack-real-estate-project/actions/runs/53120835011) and the [browser and API workflow](https://github.com/ferdousali12/Mern-stack-real-estate-project/actions/runs/53120835020) passed for the 1 January account and session update (`aed4eae`).
- The security review records local checks for password recovery, session revocation, sign-out retry, and agency invitation acceptance. [Local account verification](v1.12-security-review.md#local-account-verification)

## Next staging session

1. Confirm the HTTPS staging URL, release owner, separate test data and accounts, and configured SMTP and media providers. Verify a direct client link, an `/api` JSON response, and `db: true` from `/api/health`. [Operations runbook](runbook.md#post-deployment-checks)
2. Verify sign-in and sign-out over HTTPS. Request a password reset through the configured SMTP provider, open the link on the staging origin, and confirm that resetting the password ends earlier sessions. Verify that the invited account can join an agency with its private link and that an unrelated account is denied. Repeat the account checks on desktop and mobile.
3. Complete the remaining release checks, including upload persistence, private tenancy downloads, and a backup restore in an isolated environment. Record the deployed commit, results, and rollback target for release sign-off. [Release checklist](release-checklist.md)
