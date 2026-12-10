# Active context
**Checkpoint:** 2026-12-09 Phase C local monetization and pilot records are in this workspace. No production candidate.

## Grant
- Approver: founder, this session, by “I approved Phase C.”
- Workspace: `c:\_Projects\activleadhq`
- Branch: none. The workspace is still not a git repository. No commit was requested.
- Requirement IDs: FR-008, FR-013, FR-014, plus the Phase C privacy, terms, restore, and pilot-readiness records.
- Environment: local only. Dev server `http://127.0.0.1:3000`. Database `127.0.0.1:54329`.
- End condition: a signed-in business can opt into reviewed drafts, see a plan record that checkout cannot change by itself, and an operator-marked founder can read counts. Reached for the checks in the progress log.
- Stripe changes a plan only after a verified notice. This computer has no Stripe keys, so checkout does not open and does not grant access.
- No external AI model is named. `AI_PROVIDER_KEY` is not called. Drafts stay on the reviewed template.
- Excluded: live mail, SMS or email sending, an internal digest, Hostinger, DNS, and production deployment.
- Founder access is recorded with `npm run founder:grant -- <email>` for an account that already exists. The app cannot grant it from the product. The founder page shows counts, not customer contact details.

## Run
`npm ci`, `npm run db:up`, then `npm run dev`. Open `/`. The demo remains at `/demo`. A business account is `/signup`, then the on-screen verify link, then `/mfa`, then `/app`. `npm run db:backup` writes a local SQL dump. Tests clear the local database.

## Next
The founder asked on 2026-12-09 to move activleadhq.com to production and unpack a build at `/var/www/activleadhq`. A local standalone zip is at `release/activleadhq-production.zip`. It has not been uploaded, and DNS has not been changed. On the server, `pm2 start npm -- start` is the wrong entry. The zip has `server.js` and no `next` command. The chosen listen port is 3009. Nginx for this host is enabled at `/etc/nginx/sites-enabled/activleadhq.com` and proxies to `127.0.0.1:3009`. Certbot issued a certificate for `activleadhq.com` and `www.activleadhq.com` on 2026-12-10, expiring 2027-03-09. `pm2 start` with no file fails because there is no ecosystem file. The server directory still has the old package. A build there on 2026-12-09 used Next.js 16.5.1 and failed because `src/app` was absent. The source package to upload is `release/activleadhq-source.zip`. After unpacking, `src/app/page.tsx` must exist, then `npm ci` and `npm run build`. `npm start` listens on `127.0.0.1:3009`. The public site is `https://activleadhq.com`. Stripe, a named AI model, and mail stay unset. Screen-reader certification, 200% zoom, clipboard permission, and lab performance remain pending.
