# 🇮🇳 JanSetu

AI-assisted civic complaint reporting and tracking platform built with React, Vite, Express and MongoDB.

## Included fixes

- Removed the hard-coded MongoDB connection string. Configure `MONGO_URI` through environment variables.
- Added administrator login backed by environment credentials and signed JWTs. The previous hard-coded demo passwords are removed.
- Protected administrator APIs; public users can submit and view civic reports without admin privileges.
- Added the missing Express/server dependencies and the missing API endpoints used by the dashboard.
- Replaced localhost-only API URLs with same-origin `/api/...` paths so the app works on Render.
- Added server-side validation, upload MIME/size limits, rate limits, security headers, and a health endpoint.
- Added latitude/longitude fields so map pins can use actual coordinates.

## Requirements

- Node.js 22 or later
- MongoDB Atlas database (or another reachable MongoDB deployment)

## Run locally

1. Install Node.js 22 LTS.
2. In this folder, run `npm install`.
3. Copy `.env.example` to `.env` and fill in `MONGO_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET`.
4. Generate a JWT secret, for example with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
5. Start the API: `npm run dev:server`.
6. In a second terminal, run `npm run dev`.
7. Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

The Vite development server is already configured to proxy `/api` and `/uploads` requests to the local Express server on port 5000.

## Deploy to Render

This repository is configured as a single Render Node web service: Express serves the built React files and the API from the same public URL.

1. Push the project folder to a GitHub repository. Do not commit `.env`, passwords, MongoDB credentials, `node_modules`, or `uploads`.
2. In MongoDB Atlas, create a dedicated database user with a strong password and access only to the JanSetu database. Add Render's outbound IP access as appropriate; for a quick test Atlas Network Access can allow `0.0.0.0/0`, but use the narrowest available access policy for production. Copy the connection string and replace its placeholders.
3. In Render, choose **New + → Web Service**, connect the GitHub repository, and select the project root directory.
4. Select **Node** as the runtime. Use build command `npm install && npm run build` and start command `npm start`.
5. Set the environment variables in Render → your service → **Environment**:
   - `MONGO_URI`: your MongoDB Atlas connection string.
   - `ADMIN_EMAIL`: the administrator email used on the login page.
   - `ADMIN_PASSWORD`: a long, unique password (not the old demo password).
   - `JWT_SECRET`: a random secret of at least 32 characters. Render can generate one.
   - `UPLOAD_DIR`: `/var/data/uploads` only if you attach a persistent disk at `/var/data`; otherwise leave it unset.
6. Click **Create Web Service** and wait for the build and deploy to finish. Render will show a public `https://<service-name>.onrender.com` URL.
7. Open `https://<service-name>.onrender.com/api/health`. It should return `status: ok` and `database: connected`.
8. Open the site URL. Choose **Continue as a citizen** to submit a complaint, or enter the `ADMIN_EMAIL` and `ADMIN_PASSWORD` to open the admin dashboard.
9. Test complaint submission, the public reports page, image display, admin login, and status changes. Test from a phone or another network to confirm it is publicly reachable.

### Important: uploaded image persistence

The default Render free web service filesystem is ephemeral. Uploaded photos can disappear when the service restarts or redeploys. For persistent uploads, attach a Render persistent disk to the web service, mount it at `/var/data`, and set `UPLOAD_DIR=/var/data/uploads`. Persistent disks may require a paid Render plan. An object-storage provider such as Cloudinary or S3 is another production option.

### Security and production notes

- The MongoDB password previously embedded in `server.js` was exposed in the uploaded project. Rotate/revoke that database user's password in MongoDB Atlas immediately, then set the replacement only in Render Environment and local `.env`.
- Do not commit `.env` or put secrets in Vite variables (`VITE_*` values are public in browser code).
- The citizen session is a lightweight front-end access choice, not verified citizen identity. The administrator API is separately protected by JWT.
- Keep Node dependencies updated and review `npm audit` before production releases.
- Render's free service may sleep after inactivity; the first request after sleep can take longer.

## Scripts

- `npm run dev` — Vite frontend development server
- `npm run dev:server` — Express API with Node watch mode
- `npm run build` — production frontend build
- `npm start` — production Express server
- `npm run lint` — ESLint
