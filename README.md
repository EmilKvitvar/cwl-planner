# CWL Planner

A web app to distribute Clan War League members across a main clan and sub-clans
before sign-up — maximizing participation while giving the main clan the strongest roster.

- `server.js` — hides your CoC token, stores shared state in Postgres, and gates edits behind an admin password.
- `public/index.html` — the whole app (CDN React, no build step).

## Roles
- **Admin** (knows the password) can import, edit, rate, and assign. Changes auto-save to the shared database.
- **Guests** (no password) see the same setup, read-only.

## Environment variables
| Variable | What it is |
|----------|-----------|
| `COC_TOKEN` | Clash of Clans API token (developer.clashofclans.com), with IP `45.79.218.79` whitelisted. |
| `DATABASE_URL` | Neon Postgres connection string (neon.tech). |
| `ADMIN_PASSWORD` | The password that unlocks editing. |
| `COC_BASE` | Optional. Defaults to `https://cocproxy.royaleapi.dev/v1`. |

## Deploy to Render
1. Push this folder to a GitHub repo.
2. Render → New → Web Service → connect the repo. Build: `npm install`. Start: `npm start`.
3. Under Environment, add `COC_TOKEN`, `DATABASE_URL`, and `ADMIN_PASSWORD`.
4. Deploy. The app creates its database table automatically on first run.

(Free tier sleeps after inactivity — the first visit after a pause takes ~30s.)

## Run locally
Put the three variables in a `.env` file (see `.env.example`), then `npm install` and `npm start`.

## Security
`.env` is gitignored — never commit it. Treat `DATABASE_URL` and `COC_TOKEN` like passwords.
If either is ever exposed, rotate it (reset the Neon password / create a new CoC key).
