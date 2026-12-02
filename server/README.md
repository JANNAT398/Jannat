# FunGearBD API server

Shared backend for the storefront (`frontend/frontend`) and the admin dashboard (`dashboard`).
It implements the `/api/admin/*` endpoints the dashboard already calls, plus the public
storefront endpoints, and stores data in a JSON file (`data/db.json`).

## Run

```bash
cd server
npm install
npm start            # http://localhost:5000/api
```

The first start creates `data/db.json` from `data/seed.json` (same catalogue, orders,
banners, content and settings both apps shipped with). `npm run reset-db` restores the seed.

Then point both apps at it (`.env` / `.env.local`, or your hosting provider's env settings):

```bash
# frontend/frontend and dashboard
VITE_API_BASE_URL=http://localhost:5000/api
```

Without `VITE_API_BASE_URL` both apps keep working on browser localStorage as before.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | HTTP port |
| `ADMIN_TOKEN` | _(empty)_ | When set, `/api/admin/*` requires `Authorization: Bearer <token>` (enter it in Dashboard → Settings & API) |
| `DATA_DIR` | `./data` | Where `db.json` is stored |
| `UPLOAD_DIR` | `./uploads` | Where uploaded images are stored (served at `/uploads`) |

Seeded demo customer accounts use the password `Customer@123`.

## Endpoints

Storefront: `GET /api/store`, `POST /api/orders`, `GET /api/orders?userId=&email=`,
`PATCH /api/orders/:id/cancel`, `POST /api/contact`, `POST /api/reviews` (saved as pending),
`POST /api/questions`, `POST /api/auth/register|login|change-password`, `PUT /api/account/profile`.

Admin: `GET /api/admin/bootstrap` plus the endpoints listed in Dashboard → Settings & API,
including `PATCH|DELETE /api/admin/messages/:id` and `POST /api/admin/uploads`.

`npm run seed` regenerates `data/seed.json` from the dashboard seed data and storefront catalogue.
