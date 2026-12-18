# Aashiana development plan — 18 December 2026

1. **Owner workspace.** Give owners a route from the dashboard to their listings, with status filters and a direct edit link. Verify loading, empty, and retry states.
2. **Verification.** Run build and lint, check the owner and buyer flows on iPhone WebKit emulation and laptop Chromium, and run the API smoke suite against disposable MongoDB data.
3. **Publish.** Push the verified owner workflow to main.
4. **Local follow-through.** Check the homepage and API against local MongoDB. Complete a buyer session with real sign-in, saved searches, and favorites. Record which browser and data source were used.

The owner workflow, build, lint, and both browser configurations passed on the [GitHub Actions run](https://github.com/ferdousali12/Mern-stack-real-estate-project/actions/runs/50286679095). The browser checks use test API responses. All 218 API smoke checks passed separately against a disposable local database.
