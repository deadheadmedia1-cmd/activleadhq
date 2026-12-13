# Architecture notes — 2026-12-09
**Status:** Phase A demo, Phase B local database, and Phase C plan, draft, and founder records are in this workspace.

**Governing framework:** `doc/Master-AI-Architect-Product-Operating-System-v5.15.md`, adopted 2026-12-11. Product grants stay in `03-active-context.md`. Adoption does not change this stack.

## Topology
- Next.js App Router, strict TypeScript, Tailwind, Zod-free action parsing for workspace mutations, and pure domain functions shared by the demo and the account.
- `/demo` keeps the fictional browser store `activlead-hq-phase-a-v1`.
- `/app` requires a verified session. Owners also need a confirmed authenticator code. The server sets the tenant from the session. Request bodies do not choose the business.
- Postgres 16 runs in Docker on `127.0.0.1:54329`. Queries use `activlead_app`, which is not a superuser and does not bypass row-level security. A signed session binds the database connection to that user and business. Direct reads of password hashes, sessions, and authenticator secrets are denied to the app role.
- Passwords use Argon2id. Sessions are HttpOnly cookies. Mutations from the app send a same-origin custom header.
- Public inquiries use `POST /api/public/forms/:publicId/leads` after the owner marks the form configured. The form is on this computer. It does not send mail.
- First-response figures use weekday business minutes from the hours saved when the inquiry arrived. Changing hours does not move an existing follow-up or rewrite that snapshot.
- Reminders are the follow-up row, cancelled in the same transaction when an inquiry is won, lost, or closed. No outbound reminder is sent.
- A plan changes only in `private.apply_billing_event`, after the Stripe signature check. Checkout and the return page do not write the plan. The app role cannot update `entitlement` directly.
- Drafts go through a server gate: owner opt-in, a daily limit, and a check that blocks prices, discounts, guarantees, and appointments. The message is not stored. No external model is called.
- Founder reads use a definer function that returns counts and business names. Customer contact fields are not in that result. The role is a column the app role cannot set.

## Visual system
- Marketing colors live on `.marketing` and do not replace the signed-in palette.
- Application palettes remain Cobalt, Teal, and Indigo, plus optional Violet. The default stored value is still `cobalt`.
- `/manifest.webmanifest` and `/sw.js` identify the installable app. The service worker caches only `/icons/` and `/og.png`. Account routes and API responses send `Cache-Control: no-store`.

## Not installed
- Mail transport, a named AI model, Stripe keys, and Hostinger.
- Prisma. SQL migrations live in `sql/001_phase_b.sql` and `sql/002_phase_c.sql`.
