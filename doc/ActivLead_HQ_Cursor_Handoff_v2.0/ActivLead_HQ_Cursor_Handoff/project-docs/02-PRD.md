# Product requirements document — v2.0
**Date:** 2026-12-09 | **Status:** proposed for founder adoption | **Domain:** activleadhq.com (secured per prior brief; not deployment evidence)

## Scope and decisions
Retain v1.1 product scope, pricing hypothesis and demo-first stop gate. Replace previous dark sidebar/always-visible draft with Operational Minimalism light shell, four compact KPI cards and on-demand drawers. Add first-use onboarding and user theme preference. Clarify first successful contact vs attempt. Phase A uses fictional data and no real integrations. See `03-MVPScope.md` for sequencing and `08-FeatureSpecs.md` for controls. Stable IDs below are new for v2.0; map any existing repository IDs before editing.

| ID | Functional requirement | Pass/fail acceptance |
|---|---|---|
| FR-001 | Tenant authentication and roles | Owner/member authenticated; every read/write checks membership and role; cross-tenant IDs denied; secure reset and signout; owner MFA, email verification; two-seat entitlement enforced. |
| FR-002 | First-use onboarding module | New owner sees dismissible checklist with progress from verified tasks, resume link and completion state. Member sees role-appropriate tasks. No fake completion from clicking a checkbox. |
| FR-003 | Landing and entry | Plain-language value proposition, primary CTA leads to correct sign-up/demo, responsive, accessible, no false claims. |
| FR-004 | Lead creation and capture | Manual entry and secure hosted/embedded tenant form create exactly one valid lead with owner and deadline; invalid/spam/duplicate requests handled; source attribution retained. |
| FR-005 | Dashboard | Four compact cards: New inquiries, Needs attention, First response (median successful contact), Won opportunities. Period and sample/definition visible; no-data distinct from zero; only one global search; no persistent AI. Needs attention is a current snapshot, not date-filtered; other cards follow selected cohort/period as defined. |
| FR-006 | Queue and detail | Urgent first, All/Overdue/Due today filters, advanced popover, selected customer detail, owner, source, deadline, recent activity, next action and Record Contact. Keyboard selection, mobile stacked detail. |
| FR-007 | Contact workflow | Method, explicit outcome, optional notes, next action required; suggested working-hours follow-up or explicit won/lost. Save atomically creates one contact event, updates status/reminder and audit. No answer is not successful contact. |
| FR-008 | Draft Reply | Contextual drawer, channel/purpose, optional tone/length/instructions; draft editable, copy only, review warning; no auto-send or implied contact. No invented commitments. Provider error exposes retry/manual fallback. |
| FR-009 | Scheduling and reminders | Business timezone/hours-aware deadlines, due/overdue derived, snooze/reschedule/complete, stop on terminal status. In-app reminders; internal digest optional and separately approved. |
| FR-010 | Leads | Search, filter, sort, assign, edit, close/won/lost, detail and full history; changes recorded; recoverable errors and empty states. |
| FR-011 | Reports | Counts by source, response and attempt time, win/loss, recorded won value, open/overdue, sample and date window; no invented pipeline revenue or attribution. |
| FR-012 | Settings and palette | Business profile/hours/timezone/response target, team, forms, AI preferences, reminder preferences, billing, user appearance. Owner-only tenant edits; personal palette scoped to user; previews and contrast validation; reset defaults. |
| FR-013 | Subscription | Verified Stripe webhooks idempotently update tenant entitlement, trial/cancel/payment failure handled; client redirect never grants access. |
| FR-014 | Founder control center | Authorized founder-only adoption, onboarding, core-flow completion, error/AI usage and subscription visibility; audited tenant access; no routine customer PII. |
| FR-015 | Navigation/disclosure | Exactly five primary destinations; labels default expanded for beginners, 64px collapsed with accessible names/tooltips; contextual menu, drawers, filter popovers, full history and separate reports/settings. No placeholder features masquerading as live. |
| FR-016 | Search and accessibility | Global search tenant-scoped for permitted leads/contact fields/notes; result links preserve context; no duplicate queue search; keyboard, focus management, status labels, empty/loading/error states. |

## Nonfunctional requirements
| ID | Acceptance |
|---|---|
| NFR-001 | WCAG 2.2 AA target; semantic HTML, labeled controls, 44px design target for touch, visible focus, contrast 4.5:1 body text / 3:1 large and nontext controls; no color-only status; 320/768/1024/1440 widths, 200% zoom/reflow, keyboard and screen reader smoke checks. |
| NFR-002 | Web p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 mobile/desktop; prelaunch lab proxies labeled. Proposed p95 dashboard API ≤500ms and lead mutation ≤800ms on representative pilot load; AI deadline 15s with cancel/manual fallback; measure and adjust with evidence. |
| NFR-003 | Governing v5.12 mandatory security and AI-SEC controls, Option C, RLS/non-owner runtime, least privilege, audit, validated inputs, rate limits, protected keys, privacy/retention, secure transport and backups. No High/Critical open findings or missing mandatory evidence at release. |
| NFR-004 | Idempotent writes/webhooks, transactional contact/reminder changes, duplicate suppression, rollback/restore and recovery tests; user-visible retry and conflict handling. |
| NFR-005 | Usability criteria and pilot gate in Vision; no unmeasured score claims. |
| NFR-006 | Responsive design, accessible navigation and consistent semantic tokens; no advertising/PRD content inside signed-in workspace; no private offline cache by default. |

## Status and metric rules
Lead lifecycle: New, Contacted (successful contact), Won, Lost, Closed. Due/overdue/scheduled is orthogonal. Attempts without successful contact preserve New unless already Contacted. Won/Lost/Closed terminal; close outstanding reminders, require explicit human decision. Reopen only authorized explicit action with owner + next action and audit; no automatic reopen. First successful contact means actual two-way interaction (spoke/customer replied), not message sent or voicemail. First attempt reported separately; invalid number/delivery failure logged but not success. Dashboard new = leads created in selected date period; won = leads first transitioned to Won in selected period (dedupe per lead); response = median business minutes from eligible lead creation to first successful contact for leads created in period, include sample and unresolved counts; Needs attention = distinct actionable leads overdue/due today or unassigned exception as of now (unassigned exception must route to owner); no double count. Date selection never hides urgent queue. See schema for event rules.

## Open decisions
Approve revised baseline and implementation scope; pilot pricing; retention/trial; optional internal digest; AI provider/model, terms, quotas and evaluation; infrastructure; exact measurement targets after baseline. Proposed defaults: light cobalt palette, expanded beginner rail, 440px contextual drawer, business hours 9–5 local weekdays editable, first-response target 30 business minutes editable. These are defaults, not commitments or proven preferences.
