# PITBULL backend

This is the reusable ecommerce backend for the PITBULL storefront. The old BM Aesthétique seed data, credentials, branding, and server media are not part of the new setup.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set a new MongoDB URI, a long random `SECRET`, and the new support/admin email values.
3. Add SMTP and payment credentials only when those features are enabled.
4. Install and start the API:

```powershell
npm install
npm run dev
```

The API listens on `PORT` and the frontend origin must be listed in `CLIENT_URL`.

## Resetting old database data

The reset script only clears known PITBULL application collections. It never drops the database and refuses to run without an explicit confirmation token:

```powershell
$env:RESET_DATABASE_CONFIRMATION = "RESET_PITBULL_DATABASE"
npm run reset-data
```

Run this only after `MONGO_URI` points to the intended database. The repository does not contain a database URI, so no remote data has been changed automatically.
