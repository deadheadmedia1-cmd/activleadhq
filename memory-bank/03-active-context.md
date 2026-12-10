# Active context
**Checkpoint:** 2026-12-10 production source zip is ready to unzip at `/var/www/activleadhq`. The live site is already up. This package replaces the public demo entry with account sign-in and signup.

## UI handoff
- Grant: founder, this session, by “Confirmed. Implement.”
- Scope: public landing page and the authenticated visual shell. Auth, database, tenancy, and existing workflows stay.
- Violet is an optional palette. Cobalt remains the default for new and existing accounts.
- Shipped dashboard figures stay New inquiries, Needs attention, First response, and Won opportunities. Qualified leads and active pipeline value are not in the schema.
- Pipeline, Lead Sources, and Lead Tools are not routes. Mobile navigation maps Today, Leads, Tasks, and More onto the existing pages.
- App dark mode is not stored as a preference, so it is deferred.
- Production deployment was not part of this grant. The handoff requires a screenshot review before a named production candidate.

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
The upload file is `release/activleadhq-source.zip`. Public buttons go to `/signup` and `/signin`. The production build redirects `/demo` to `/signup`. Local `npm run dev` still opens `/demo`. Email delivery, Stripe, and a named AI model stay unset, and the copy says so. Unpack into `/var/www/activleadhq`. Keep `/etc/activleadhq.env`. Then `npm ci`, `npm run build`, migrate, and `pm2 start npm --name activleadhq -- start` on `127.0.0.1:3009`.
