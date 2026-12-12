# Master context — ActivLead HQ 2.0
**Status:** Proposed revised baseline; founder review required for material scope/implementation decisions. User explicitly requested packaging, onboarding and Operational Minimalism adoption; no production permission granted.

## Precedence and ownership
- `../source/Master-AI-Architect-Product-Operating-System-v5.12.md` governs authority, mandatory security, AI-SEC-001–012, Option C and release evidence. CTC-001 and Option C are already approved per source. Framework adoption status is not independently verified.
- `../source/ActivLead_HQ_PRD_v1.1.md` is historical baseline. This revision proposes replacing its product/UI requirements where explicitly identified; until approval, do not silently overwrite a conflicting approved repository contract.
- Vision owns hypotheses/measurement; PRD owns stable FR/NFR IDs; MVP owns phase boundaries; flows own sequence and recovery; architecture owns interfaces/security; schema owns data; design system owns tokens and layouts; feature specs own concrete UI behavior and test references.
- `../CURSOR_HANDOFF.md` is execution instruction, not an authorization grant. `../memory-bank/03-active-context.md` is resume point. Source PNG and local demo are non-authoritative visual/interaction references; specs override them.

## Baseline summary
Multi-tenant web app for 2–15-person service firms. Five destinations: Dashboard, Leads, Follow-Ups, Reports, Settings. Four KPIs. Action queue + selected customer; no always-visible AI, no promotional block. Onboarding, lead capture, record contact, reminders, manual copy of AI draft, reporting, billing, founder control center. Next.js/React/TypeScript, Tailwind/shadcn, PostgreSQL/Prisma, maintained auth, Stripe, server-side AI adapter, Hostinger considered after infrastructure review. No live SMS/email sending or integrations in MVP. All timestamps stored UTC, business timezone for display/due logic. Offline private data caching excluded in MVP; show retry/reconnect, no silent mutation queue.
