# Deploy frontend and backend on Vercel

The Vercel project serves the Vite website and the Express API from the same
deployment URL. MongoDB Atlas remains the database provider, and Firebase
Authentication remains in use for admin sign-in.

## Configure Vercel

1. In Vercel, keep the project root directory at the repository root. The
   included `vercel.json` builds the Vite app from `fronted` and runs the
   Express API from `ecommerce-backend`.
2. In **Project Settings → Environment Variables**, add these values for
   Production (and Preview if you use preview deployments):
   - `MONGODB_URI`: MongoDB Atlas connection string (the legacy `MONGO_URI`
     name is also accepted). Configure Atlas Network
     Access to allow the Vercel function to connect. Vercel Hobby does not
     provide a stable outbound IP for Atlas allowlisting; if Atlas requires
     `0.0.0.0/0`, use a unique strong database password and a database user
     restricted to this app's database.
   - `FIREBASE_PROJECT_ID` and `FIREBASE_CLIENT_EMAIL`: Firebase service-account
     values.
   - `FIREBASE_PRIVATE_KEY`: the service account's private key, including its
     BEGIN/END lines. If entered with literal `\n`, the backend converts them.
   - `ADMIN_EMAIL`: the Firebase admin user's email.
   - `FRONTEND_URL`: comma-separated allowed browser origins when the frontend
     is hosted on a different origin from the API. For this same-origin Vercel
     deployment, the API requests do not require CORS.
3. Ensure `FIREBASE_PROJECT_ID` is the same Firebase project used by the
   frontend (`molvitalha-dae94`), and `ADMIN_EMAIL` matches the admin account.
   Firebase ID tokens are sent as `Authorization: Bearer ...` for protected
   API requests.
4. Redeploy after adding the variables. The frontend calls `/api/...` on the
   same Vercel deployment, so leave `VITE_API_URL` unset in Production. If it
   is set to a URL ending in `/api`, the frontend removes that suffix before
   appending endpoint paths.
5. Add the deployed Vercel domain to Firebase Authentication's authorized
   domains if it is not already listed.

If an API request returns HTTP 503 with `Database connection failed.`, check
the Vercel Function logs for the MongoDB connection error, verify the
`MONGODB_URI` value is a MongoDB Atlas URI, and confirm the Atlas database
user and Network Access settings permit the Vercel connection. This response
comes from the backend's database connection middleware, not API path routing.

For local development, set `VITE_API_URL=http://localhost:5000` in
`fronted/.env.local`, run the frontend commands from `fronted`, and run the
Express server from `ecommerce-backend`. Firebase credentials can be supplied
with the environment variables above, or by placing the Firebase service-account
file at `ecommerce-backend/serviceAccountKey.json`. That file is ignored by Git
and must never be committed.

Never put Firebase Admin private keys or MongoDB credentials in frontend
variables, source files, or a public repository. The frontend Firebase config
is separate from the private Admin service-account key. Vercel Hobby is free
for personal projects and has usage and eligibility limits; check Vercel's
current plan terms before using it for a commercial store.
