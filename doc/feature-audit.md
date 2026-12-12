# ActivLead HQ feature audit

**Date:** 2026-12-10
**Scope:** the working application in `src/`. `release/source` is an older copy and is not this audit.
**Repository:** this workspace is not a git repository, so there is no commit history or CI record.

The last test run recorded in this workspace was 10 December 2026: `npm test` passed 32 tests, and `npm run build` passed. Those tests were not run again when this file was written, because the database tests clear the local database.

## Implemented

**Public site.** The landing page, split sign-in, signup, terms, and privacy are real pages. Production builds send `/demo` to `/signup`. The sample workspace on the landing page stays in the browser and does not write to an account.

**Accounts.** Signup, an on-screen verification link, password sign-in, sign-out, and a time-based authenticator are implemented against Postgres. Passwords use Argon2id. The session cookie is HttpOnly. Row-level security keeps one business from reading another. Email is not sent, so the verification link is shown on the page.

**Workspace at `/app`.** An owner can add and edit inquiries, reassign them, record a contact, schedule the next follow-up, mark won, lost, or closed, and reopen. The queue, reports, and onboarding checklist come from those saved records. The four figures are New inquiries, Needs attention, First response, and Won opportunities. Settings save the business name, hours, palette (violet is the default for a new account; cobalt, teal, and indigo remain), and the public form. Checkout stays closed until billing is verified. A website form at `/f/[publicId]` can store one inquiry. When the owner marks it configured, the settings drawer shows an iframe snippet. `/f` may be framed. The rest of the site sends `X-Frame-Options: DENY`. A second person can be invited with a link shown on screen. The owner can delete the business by typing its name.

**Drafts.** An owner can turn on reviewed templates. The draft route calls the template generator with no external model. Copying records that a draft was copied. It does not send the message. The policy blocks prices, discounts, guarantees, and appointment times.

**Billing code, not a live charge.** Signed Stripe notices can update a plan. A checkout return cannot. Checkout and the billing portal call Stripe only when the server has Stripe keys. Without those keys they return “Stripe is not configured.”

**Founder page.** `/founder` shows counts after `npm run founder:grant -- <email>`. The app cannot grant that access itself.

**Installable site.** The manifest, icons, and service worker are present. The worker caches only the icons and `og.png`. `/app` and `/api` are not cached. Offline work is not saved.

**Local demo.** `/demo` is the same workspace stored in the browser. `npm run dev` still serves it. A production build redirects it to signup.

## Not implemented

Mail and text sending, CSV import, inbound webhooks, and connected email intake are absent. No external AI model is called. There is no qualification flag and no open pipeline amount, so “Qualified leads” and “Active pipeline value” are not in the product. Pipeline, Lead Sources, and Lead Tools are not routes. Dark mode is not a saved preference. Screen-reader certification, a 200% zoom lab, and field LCP, CLS, and INP were never recorded.

## Tests

Six test files, 32 cases:

| File | Cases | What they check |
|---|---|---|
| `src/domain/demo.test.ts` | 19 | Metrics, contact, scheduling, onboarding, contrast, fixtures |
| `src/domain/draft-policy.test.ts` | 3 | Purpose choice and blocked prices, discounts, guarantees, appointments |
| `src/server/account.test.ts` | 2 | Password and email rules, authenticator test vector |
| `src/server/phase-b.test.ts` | 3 | Tenant isolation, repeated saves, member limits, one public inquiry |
| `src/server/phase-c.test.ts` | 3 | Plan changes only from a signed notice, template drafts after opt-in, owner delete |
| `src/server/stripe.test.ts` | 2 | Bad signatures, and a checkout return that must not activate a plan |

The same day, `npm run typecheck` and `npm run lint` passed before the production-copy edits. The run after those edits recorded tests and the production build only.
