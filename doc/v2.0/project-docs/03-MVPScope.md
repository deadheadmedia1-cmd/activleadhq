# MVP scope and phase gates
## Phase A — clickable local demo (first authorized batch only after grant)
FR-002/005/006/007/008/010/011/012/015/016 UI behavior with fictional fixtures; add lead, filters, details, lifecycle, history, reschedule, copy templates, onboarding, palette preview, navigation, reset; no live backend or AI. Landing demo route may be included (FR-003). Reconcile counts from fixtures, clearly mark demo. Validate critical interactions, lint/typecheck/build for actual repository implementation; stop for founder decision. Included HTML is a reference prototype, not the production framework implementation.

## Phase B — secure core
FR-001–007, 009–012, 015–016 persistence/auth/RLS, manual + public form ingestion, lead lifecycle and transactional reminders, reports, onboarding task verification, settings authorization; landing and gated entry. AI remains template/manual until Phase C. Validate idempotency, tenancy, time zones/DST, failure recovery and accessibility. Stop for approval before external services.

## Phase C — monetization and paid pilot
FR-008 production AI after AI-SEC/evaluation and provider approval; FR-013 Stripe; FR-014 founder oversight; optional internal notification digest only with separately approved provider/scope. Legal/privacy retention and terms, restore, security, pilot readiness, support owner. Three paying active pilots required before broad expansion. Production release is separate fresh L3 approval with exact candidate, environment, operator, expiry and gates per framework.

## Deferred (not shown as active)
Direct SMS/email, inbound two-way sync, automated outreach, AI calls, booking/dispatch, invoicing, social inbox, CRM migration/integrations, advanced pipeline, lead scoring, custom reporting, multi-location beyond tenant switch, native apps, autonomous external actions. Do not create dead nav items. Existing email/phone quick actions are only explicit external app links if implemented and approved, not an integrated send; contact logs only on confirmation.

## Release gate
Evidence per framework §9: candidate digest, command/procedure, version/env, expected/observed result, reviewer/time. Protected CI, frozen install, lint/typecheck/test/build, dependency/secret/image scans, SBOM, license/provenance, E2E, accessibility, perf, tenant isolation, AI tests, backup restore, staging smoke, operational monitoring and release decision. No unsupported PASS. Pilot gate distinct from technical readiness. No production deployment, secrets, billing or messaging granted by this document.
