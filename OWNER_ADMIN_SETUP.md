# Roohi-Hub Single Owner Admin Setup

This project uses a serverless Netlify backend and MongoDB. The React/Vite frontend
never contains the owner password, recovery code, database URI, or session secret.

## 1. Create a MongoDB database

1. Create a MongoDB Atlas project and database user.
2. Allow the Netlify deployment's serverless functions to reach the cluster.
3. Create a database named `roohi_hub` or choose another name.
4. Copy the MongoDB connection string.

## 2. Generate secure owner secret hashes

Run these commands from the project root:

```powershell
npm run owner:hash -- "YOUR_REAL_OWNER_PASSWORD"
npm run owner:hash -- "YOUR_REAL_RECOVERY_CODE"
```

Use a long, unique password and recovery code. The command prints an `scrypt$...`
hash. Save the output, not the original secret.

## 3. Configure Netlify server-only environment variables

In Netlify, open **Site configuration → Environment variables** and add:

```text
MONGODB_URI=<your MongoDB connection string>
MONGODB_DB=roohi_hub
OWNER_EMAIL=<your real owner email>
OWNER_PASSWORD_HASH=<the password hash from step 2>
OWNER_RECOVERY_HASH=<the recovery-code hash from step 2>
OWNER_SESSION_SECRET=<a long random secret of at least 32 bytes>
```

Do not prefix these variables with `VITE_`. Do not put any of them in React
source code or in a committed `.env` file.

Generate a session secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## 4. Deploy

The included `netlify.toml` configures:

- `npm run build`
- `dist` as the publish directory
- `netlify/functions` as the serverless function directory
- `/api/admin/*` to the protected owner API
- `/api/public/*` to the public analytics/settings API
- SPA fallback to `index.html`

Deploy the repository to Netlify after setting the environment variables.

## 5. First login

Open:

```text
https://YOUR-SITE.netlify.app/owner/login
```

Sign in with the exact `OWNER_EMAIL` and the real password used to generate
`OWNER_PASSWORD_HASH`.

The backend creates the one owner record on first login. There is no public
registration, invitation, moderator, staff, or second-administrator flow.

## 6. Password change and recovery

- Password change is available in **Owner Settings** and requires the current
  password.
- Recovery requires the exact `OWNER_RECOVERY_HASH` code configured in Netlify.
- A recovery resets the database password and revokes existing owner sessions.
- The owner email is immutable and comes from `OWNER_EMAIL`.

## 7. Production checks

Before using the panel:

1. Confirm `/api/public/health` returns `{"ok":true}`.
2. Confirm `/api/admin/me` without a session returns `401`.
3. Confirm only the configured owner email can log in.
4. Confirm MongoDB has the `owner`, `owner_sessions`, `analytics_events`,
   `visitors`, `app_settings`, `announcements`, `islamic_content`,
   `owner_activity`, and `users` collections as data is created.
5. Confirm PWA `appinstalled` events are recorded only after browser confirmation.
6. Confirm the owner session cookie is `HttpOnly`, `SameSite=Strict`, and
   `Secure` on production HTTPS.

If MongoDB or Netlify environment variables are unavailable, the backend returns
a safe configuration error instead of exposing credentials or granting access.
