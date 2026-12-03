# Ferdous Estate

A MERN real-estate app: Express + MongoDB API in `api/`, React + Vite client in `client/`.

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

3. Start both servers in separate terminals:

   ```bash
   npm run dev                 # API on http://localhost:3000
   cd client && npm run dev    # Vite client, proxies /api to port 3000
   ```

4. Optional: with both servers and MongoDB running, exercise the main API
   flows (auth, roles, listing CRUD, filters, admin actions) against a
   disposable dataset:

   ```bash
   npm run test:api
   ```

   The smoke test creates temporary users and listings and deletes them when
   it finishes.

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

## API overview

- `POST /api/auth/signup`, `POST /api/auth/signin`, `POST /api/auth/signout`, `GET /api/auth/me`
- `PUT /api/user/:userId/update` — requires auth, owner only
- `GET /api/listing/get`, `GET /api/listing/:id`
- `GET /api/listing/mine` — requires auth, returns the signed-in user's listings
- `POST /api/listing/create`, `PUT /api/listing/update/:id`, `DELETE /api/listing/delete/:id` — require auth, owner or admin for update/delete

`GET /api/listing/get` supports `searchTerm`, `offer`, `furnished`, `parking`, `type`, `minPrice`, `maxPrice`, `beds`, `baths`, `sort`, `limit`, and `startIndex`. The Home page exposes these as a filter panel and keeps the selected filters in the URL, so filtered results can be shared or bookmarked.

## Notes

- Signup and signin both set an httpOnly `access_token` cookie; the client stores the user in React context and rehydrates it via `/api/auth/me`.
- Emails are trimmed and lowercased on signup, signin, and profile update. On startup, a repeatable migration normalizes existing emails and logs any duplicates it has to skip instead of crashing.
- Signup supports buyer, property owner, and agent accounts; admin accounts must be assigned separately. Only owners and agents can create listings: owners can create rentals, while agents can create rentals and sales. Admins can edit or delete any listing but never change its owner.
- `/profile`, `/create-listing`, and `/update-listing/:id` are protected on the client by `RequireAuth`; `/update-listing/:id` also allows admins. The API independently verifies the cookie on every protected route.
- Home keeps filters in the URL and loads pages of 12 listings with a "Load more" button (`startIndex` under the hood).
- Profile includes a "My Listings" section with edit and delete actions.
- Money, dates, numbers, and areas are formatted through `client/src/utils/format.js`. Client-side rendering errors are caught by a global error boundary.
- Client checks: `cd client && npm run lint` and `npm run build`.
