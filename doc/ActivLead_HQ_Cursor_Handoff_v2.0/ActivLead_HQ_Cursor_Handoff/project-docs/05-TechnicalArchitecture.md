# Technical architecture (proposed)
## Stack and boundaries
Preserve compatible existing repo; inspect versions, lockfile, migrations and working tree before choosing implementation. Default Next.js + React + strict TypeScript, Tailwind and shadcn/ui, PostgreSQL + Prisma, maintained auth, server-side Stripe and AI adapters. Modular monolith; scheduled worker only if reminders require it. Hostinger VPS candidate, not confirmed infrastructure. Separate staging/prod identities, secrets, data and networks. One reverse proxy TLS ingress, private DB, health/readiness, process supervision, off-host encrypted backups, alerts. Apply framework §6–9, including TLS 1.3 and AES-256, RLS, protected CI, restore and incident plan. Proposed pilot recovery targets RPO 24h/RTO 4h, verify and obtain approval; no deployment in Phase A.

## Lean API contract
All authenticated requests resolve actor, membership, role, entitlement and tenant server-side. Never trust tenant from body. Strict runtime schemas and field allowlists; private/no-store; bounded pagination (default 25/max 100); stable sort/cursor; error envelope `{code,message,fieldErrors?,requestId}`; no secrets or PII in errors. Mutations require CSRF where cookie auth, idempotency key and optimistic version where relevant; 401/403/404 scoped, 409 conflict, 422 validation, 429 rate limits, 503 transient. Request cancellation and correlation IDs. Define exact schemas in repository before implementing.

| Endpoint / operation | Contract |
|---|---|
| GET /api/dashboard?from&to | Four metrics with scope, asOf, sample, denominator and queue summary; now-based attention independent of period. |
| GET /api/leads?q&status&owner&source&due&cursor | Tenant-scoped bounded search; no unrestricted sensitive retrieval. |
| POST /api/leads | Name, contact channel, service, source, optional description; assigns owner/deadline transactionally. |
| POST /api/public/forms/:publicId/leads | Public allowlisted fields, size/anti-spam/rate limit, dedupe; generic acknowledgement only. |
| GET/PATCH /api/leads/:id | Scoped detail/edit/version; terminal changes explicit audited operation. |
| POST /api/leads/:id/contact | Method/outcome/occurredAt/notes/nextAction/followupAt/optional value or reason; atomic activity/lifecycle/reminder/audit; idempotency. |
| POST /api/leads/:id/reschedule | Future zoned instant, version; atomically replace active reminder. |
| GET /api/leads/:id/activity | Paginated chronological authorized activity. |
| POST /api/leads/:id/drafts | Channel/purpose/tone/length/instructions; actor permission, AI opt-in, quotas, sanitized context; returns subject/body and request ID only. No send endpoint. |
| GET /api/reports | Defined cohort metrics and recorded won value with currency and freshness. |
| GET/PATCH /api/settings | Typed user or tenant scope; owner-only business/team/forms; safe personal preference writes. |
| GET /api/onboarding | Server-derived task states and dismissal preference; no arbitrary task completion writes. |
| POST /api/billing/checkout, /portal, /webhook | Server price ID; signed fresh webhook, unique provider event ID, reconcile actual status. |
| GET /api/founder/overview | Founder role + auditable read, aggregate by default. |

## AI policy
L1 drafts only; no tool calls or external dispatch. Adopt AI-SEC-001–012 from governing framework, including gateway, data minimization, protected credentials, quotas/atomic spend, injection defense, policy validation, explicit opt-in, audits, versioned evals and coding-agent boundaries. Provider/model/region/data terms and quotas pending decision. No customer phone/email unless strictly necessary and approved; exclude secrets and unrelated notes; treat lead text and custom instructions as untrusted. Schema validate body/subject, cap input/output, block unsupported promises with review/manual fallback. No training on customer data by default. Draft generation sends only authorized minimal fields to separately approved provider; no live calls before approval and tests. Audit IDs and policy results, not raw message body. Proposed eval: ≥50 representative synthetic cases, 100% no invented commitments/cross-tenant leakage, ≥90% acceptable relevance by human rubric, injection/timeout/limit/revocation tests. Missing mandatory evidence blocks release.

## Settings control contract
| Setting | Scope / owner | Default / recovery |
|---|---|---|
| Business profile/hours/timezone/response target | Tenant / owner | Explicit onboarding; proposed weekday 9–5 and 30 business min; validate IANA zone, audit previous values; do not silently retroactively reschedule existing deadlines. |
| Team/form source | Tenant / owner | Two seats; form disabled until configured; revoke invitation/form, audit. |
| Reminder/digest | Tenant / owner | In-app enabled; digest off; changes audited and job reconciled. |
| AI preferences | Tenant owner enables; user tone/length | AI disabled until approved/opted in; Professional/Concise; revocation blocks queued calls. |
| Appearance/navigation/onboarding dismissal | User / self | Cobalt light, labels expanded, checklist visible; reset, audit setting metadata, revalidate cache; per-user isolation. |
| Billing | Tenant / owner | Verified entitlement only; provider portal and audited events. |
| Security policy and secrets | Platform authorized operator | Not editable from tenant UI; approved deployment/config change only. |

Use typed setting values, ownership checks, version/audit, reset or restore previous value, cache invalidation and denied-edit tests. Environment manifest `ENV.md` and `.env.example` must contain names only, no values: DATABASE_URL, auth secret, allowed origin, provider key/model, Stripe secret/webhook secret/price IDs, optional internal mail credentials. Document actual approved names/versions/owners/limits at implementation. Production no debug or private source maps, hardened headers/CORS/CSRF, encrypted backup restore, capacity/cost and alert thresholds before release.
