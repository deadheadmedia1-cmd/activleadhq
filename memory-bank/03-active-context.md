# Active context
**Checkpoint:** 2026-12-10. Founder set January 1, 2027 as the private pilot (soft launch) and January 30, 2027 as the public hard launch. Mandatory security and workflow gates are due January 1. Paid billing, live mail, and a demonstrated production restore are due January 30. `release/activleadhq-source.zip` now rejects a new business unless that email is on `private.pilot_allow`. It has not been uploaded. Public buttons point at sign-in. `/signup` stays available as a direct address for a named participant.

## UI handoff
- Grant: founder, this session, by “Confirmed. Implement.”
- Scope: public landing page and the authenticated visual shell. Auth, database, tenancy, and existing workflows stay.
- Violet is the default palette for a new account. Cobalt, Teal, and Indigo remain available. An account that already saved a palette keeps it.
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
- Pilot registration is recorded with `npm run pilot:allow -- <email>` and removed with `npm run pilot:revoke -- <email>`. Both use the admin database URL. The app role cannot read or write `private.pilot_allow`. An empty list means no new business can be created. Inviting a member into an existing business is unchanged.

## Run
`npm ci`, `npm run db:up`, then `npm run dev`. Open `/`. The demo remains at `/demo`. A named business is `npm run pilot:allow -- <email>`, then `/signup`, then the on-screen verify link, then `/mfa`, then `/app`. `npm run db:backup` writes a local SQL dump. Tests clear the local database.

## Launch calendar
- The founder reported on 2026-12-10 that 10 conversations with developers and agencies are complete and those participants will pay $29 for the running workspace. That meets the Starter interview bar. Role, current tool, and $59 or $129 answers were not itemized. One paid pilot after January 30 is still required before the price is called validated. Checkout stays closed until billing is verified.
- Paid onboarding stays off the checklist. Checkout and the billing portal stay closed until `BILLING_VERIFIED` is `verified`, which is set only after a signed billing notice succeeds in that environment.
- Live AI ships after manual entry, the embeddable form, follow-ups, and billing verification are accepted. The reviewed template stays available and is not that release.
- Supported devices and browsers are an empty list until a real-device pass records the browser name and version. Do not claim a version that pass has not named.
- January 1, 2027 — private pilot. Named businesses only. `POST /api/auth/signup` rejects anyone who is not on the pilot list. Landing and header buttons stop offering open “Get started,” and the sign-in page stops offering open account creation. The signup screen says this is a private pilot and that the verification link is shown because email is not connected. Stripe stays unset. Public copy does not list $29, $59, or $129. The pilot asks 5 to 10 developers, agencies, or automation consultants whether they would pay $29 for the running workspace, $59 only after Growth features exist, and $129 only after separate client workspaces exist. Record role, current tool, and each answer. A price is validated when at least 3 interviews say yes for a bundle that is already running and at least one pilot business pays it after January 30.
- Intake on January 1 and January 30 is manual entry plus the embeddable form at `/f/{publicId}`. Framing is allowed on `/f` only. The signed-in app, API, and marketing pages stay unframeable. CSV, inbound webhooks, and connected email are not launch channels.
- Hold on that date: tenant isolation, Argon2id, HttpOnly sessions, owner authenticator, one persisted public-form inquiry, duplicates flagged without a destructive merge, Quick Add with a saved confirmation, timezone-aware follow-ups, activity that matches real actions, dashboard figures that match the database, server-side entitlements, no service-worker cache of `/app` or `/api`, logout clearing the session, drafts that cannot send, and no outbound mail. Terms and privacy stay published. Record exact `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` results for the named candidate, plus who deploys it and when that approval expires.
- Deferred from January 1, and still deferred on January 30: CSV, webhooks, connected email, live mail, a named AI model, qualified-lead and pipeline-value cards, formal screen-reader certification, a 200% zoom lab, and field LCP, CLS, and INP.
- January 30, 2027 — public hard launch. Transactional email sends verification and invites, and production no longer shows the verification link. Stripe keys are set. A plan still changes only after a verified billing notice. Checkout may offer Starter at $29 only after the interview bar is met. Growth at $59 and Agency at $129 stay out of checkout until those features exist and the same bar is met. A production backup has been restored in a test. Monitoring has a named owner. Signup is open. The page sells only features that are running. Founder approval names the candidate, environment, operator, and expiry.
- The January 30 review includes how many pilot businesses paid and used the product. That count does not replace the security gates. CSV, webhooks, and connected email stay off the public offer until a later grant.

## Next
Qualification and the sales pipeline are in the local app. The live site still needs a new source zip: unpack it at `/var/www/activleadhq`, run `npm ci`, `npm run build`, `scripts/server-migrate.mjs`, and restart pm2. That migration adds `sql/006_pipeline.sql`. Checkout still opens only when Stripe is configured and `BILLING_VERIFIED` is `verified`.
