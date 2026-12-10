# ActivLead HQ

Local product workspace. The fictional demo stays in the browser. A signed-in business is saved in Postgres on this computer. Nothing is emailed or sent as a text. A plan changes only after a signed Stripe notice, and this copy is not deployed.

## Run

```bash
npm ci
npm run db:up
npm run dev
```

Open `http://127.0.0.1:3000`.

- **Open the local demo** uses fictional customers in this browser. Reset Demo restores them.
- **Create a business** saves to the local database. The verification link is shown on screen because no mail service is connected. The owner then confirms an authenticator code.

`npm run db:up` starts the local Postgres container and applies the schema. `npm run db:backup` writes a SQL dump under `backups/`. `npm run db:restore -- backups/<file>.sql --yes` replaces the local database from one of those files. `npm run founder:grant -- <email>` records founder access for an account that already exists. Passwords for that database stay in `.env.local`, which is not committed. The automated tests clear the local database.

## Check

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Specifications live in `doc/ActivLead_HQ_Cursor_Handoff_v2.0/`. This is the local Phase A demo, the Phase B account workspace, and the Phase C billing, draft, and founder records. It is not a production deployment.
