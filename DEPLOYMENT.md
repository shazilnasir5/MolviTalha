# MolviTalha deployment

The repository root is a Vercel monorepo deployment: Vite builds the existing
frontend from `fronted`, and the root `api/[...path].js` function forwards API
requests to the existing Express application in `ecommerce-backend/server.js`.
MongoDB Atlas stores products, orders, and feedback. Firebase Authentication
handles admin sign-in, and Firebase Admin verifies server-side ID tokens.

## Vercel project settings

Use these settings for the existing `molvitalha.vercel.app` project:

- **Root Directory:** repository root (`.`); do not select `fronted` or
  `ecommerce-backend`.
- **Framework Preset:** Other.
- **Install Command:** `npm install` (the root npm workspaces and lockfile install
  both applications' dependencies).
- **Build Command:** `npm run build`.
- **Output Directory:** `fronted/dist`.

The checked-in `vercel.json` sets the framework, build command, output directory,
and SPA fallback. The fallback explicitly excludes `/api` and all `/api/...`
paths, so API requests cannot be rewritten to the frontend HTML. Vercel
discovers `api/[...path].js` as a serverless function; it exports the existing
Express application, which handles the API routes and returns JSON for unknown
API paths. The Express app only opens a listening port when run directly for
local development.

## Environment variables

Add these in **Vercel → Project Settings → Environment Variables** for
Production and for Preview if preview deployments need a working API:

- `MONGODB_URI`: MongoDB Atlas connection string for this application's
  database. Use an Atlas URI, not a local MongoDB address. `MONGO_URI` remains
  supported as a legacy alias.
- `FIREBASE_PROJECT_ID`: Firebase project ID used by the Admin SDK.
- `FIREBASE_CLIENT_EMAIL`: Firebase service-account client email.
- `FIREBASE_PRIVATE_KEY`: Firebase service-account private key. Store the key
  only in Vercel; literal `\n` sequences are converted to newlines. If you
  split the value for your environment provider, numbered
  `FIREBASE_PRIVATE_KEY_1`, `FIREBASE_PRIVATE_KEY_2`, etc. are also supported.
- `ADMIN_EMAIL`: email address allowed to administer the store. The Firebase
  user must exist in the same project.
- `FRONTEND_URL` (optional): comma-separated browser origins only if the
  frontend is hosted on a different origin from this API. Same-origin requests
  on the Vercel deployment do not need CORS configuration.

Never put MongoDB credentials or Firebase Admin credentials in frontend
variables, source files, or `.env.example` files. The Firebase web configuration
in `fronted/src/firebase.js` is public client configuration, not an Admin
credential. `serviceAccountKey.json` is ignored and is only a local-development
fallback; production requires the Firebase environment variables.

The frontend uses same-origin `/api/...` requests in production. Leave
`VITE_API_URL` unset in Vercel. For local frontend development, set
`VITE_API_URL=http://localhost:5000` in `fronted/.env.local`; run the backend
locally with its own environment variables. Safe placeholders are in
`ecommerce-backend/.env.example` and `fronted/.env.example`.

For Atlas connectivity, allow Vercel function egress in the Atlas Network
Access settings, and restrict the database user to this application's database.
Vercel Hobby deployments do not have a stable outbound IP for Atlas allowlists;
choose Atlas network access accordingly and use a strong unique database
password.

Ensure the Vercel deployment domain is an authorized domain in Firebase
Authentication. Configure `FIREBASE_PROJECT_ID` to match the public Firebase
project used by the frontend and set `ADMIN_EMAIL` to the authorized admin
account's email.

## Local checks

From the repository root:

```sh
npm install
npm run typecheck
npm run build
```

Run the backend locally from `ecommerce-backend` with `npm start`. The backend
requires MongoDB and Firebase credentials; it can also load the ignored local
`serviceAccountKey.json` file when not running in production.

## Production verification

After setting Vercel environment variables and redeploying:

1. Load `https://molvitalha.vercel.app/`, refresh the page, and confirm product
   images and static assets load.
2. Check `https://molvitalha.vercel.app/api/products` returns JSON.
3. Sign in through the Admin Portal, then confirm saved products and orders load.
4. Create a test COD order and verify it appears in the admin order list and in
   MongoDB Atlas; update its status.
5. Add, edit, change stock for, and delete a test product; confirm changes
   persist after a refresh.
6. Export orders to Excel while signed in. Confirm an unauthenticated request
   receives HTTP 401 and an authenticated admin request downloads `Orders.xlsx`.
7. Submit and moderate feedback using a delivered order; confirm public feedback
   includes only approved, purchase-verified entries.
8. Check Vercel Function logs if an API request fails. Database connection
   failures return a generic HTTP 503 response; secrets and internal errors
   should not be sent to the browser.

## Dependency audit note

The production dependency audit currently reports six moderate transitive
`glob`/`minimatch` advisories under Firebase/Google Cloud packages. No forced
major dependency updates were applied. Recheck `npm audit --omit=dev` when
upstream packages publish compatible fixes. The Excel export uses ExcelJS and
generates workbooks only; it does not parse user-uploaded spreadsheet files.
