# ActivLead HQ — Product Requirements Document
**Version:** 1.1 | **Status:** Proposed for founder approval | **Date:** 2026-12-08
**Domain:** activleadhq.com (founder-secured; deployment not implied)
**Product:** Multi-tenant lead capture and follow-up SaaS for small service businesses

## 1. Product decision
ActivLead HQ helps owner-operated HVAC, plumbing, and related service businesses keep incoming inquiries visible and follow up on time. It is **not** a full CRM, lead-generation marketplace, call center, or autonomous sales agent.

**Core promise:** Every lead has an owner, a next action, and a visible outcome.

**Primary buyer:** Owner/operator of a 2–15-person service business without a dependable lead-response workflow.
**Secondary users:** Dispatcher, office coordinator, salesperson.
**Commercial hypothesis:** Pro at $149/month for two seats, no setup fee. Founding pilot $99/month for three months, then $149/month, disclosed upfront. Prices require market validation.

## 2. Outcomes and guardrails
**North-star metric:** Percentage of actionable leads with a recorded first contact within the business-configured response target.
**Supporting metrics:** new inquiries, uncontacted leads, overdue follow-ups, median time to first recorded contact, leads won/lost, subscription retention.
**Revenue attribution:** Show recorded won value separately from estimated pipeline; never claim recovered revenue or conversion uplift without supporting event data.
**Pilot gate:** Three paying, actively using businesses. No broad expansion before customer evidence.

## 3. Scope — MVP (P0)
1. **Auth and tenancy:** secure sign-up, login, password reset, owner/member roles, two users, organization-scoped authorization on every request.
2. **Onboarding:** business name, timezone, business hours, response target, team invitation.
3. **Lead capture:** manual lead creation and secure, organization-specific embeddable or hosted form. Validate name, contact method, service, source, description; anti-spam, rate limits, idempotency.
4. **Inbox:** search, filter, sort by urgency, assign owner; lead statuses New, Contacted, Follow-Up Due, Won, Lost, Closed. Treat Follow-Up Due as a derived attention state, not a mutually exclusive pipeline stage.
5. **Lead detail:** contact data, source, notes, timeline, owner, due date, status and next action; audit all changes.
6. **Follow-up scheduling:** working-hours-aware deadlines, timezone/DST handling, in-app alerts, optional internal daily digest; snooze, reschedule, complete; stop reminders when closed.
7. **AI draft assistant:** generate editable initial reply and follow-up drafts from minimum necessary lead data; no sending; user must explicitly copy or send via their own channel. Never fabricate availability, prices, or commitments.
8. **Dashboard:** four primary KPI cards, action queue, compact lead overview, contextual draft panel. All numbers derive from organization data; honest empty states.
9. **Basic reports:** source counts, response time where measurable, open/overdue counts, won/lost counts, recorded won value. Clearly label estimates.
10. **Billing:** Stripe-hosted checkout, webhooks, portal, entitlement enforcement, trial and cancellation states; do not activate accounts from client redirects alone.
11. **Founder controls:** basic tenant, plan, error, AI usage and onboarding oversight, strictly authorized.

## 4. Explicitly out of scope (MVP)
Automatic SMS, two-way email sync, automated outbound campaigns, AI calls, appointment booking, dispatch, invoicing, full CRM migration, ServiceTitan/Jobber integrations, cross-channel social inbox, mobile native apps, and autonomous AI decisions. A screenshot may show future navigation; disabled or labeled preview items must not imply working features.

## 5. Revised dashboard design specification
**Design intent:** Premium, calm, operationally actionable. Preserve dark navy sidebar, blue accent, white elevated panels, strong hierarchy.

### Desktop information architecture
- **Left sidebar (224–248px):** Dashboard, Leads, Follow-Ups, Reports, Settings. Keep future sections (Automations, Messages, Pipeline, Integrations) hidden or visibly marked “Coming later” rather than presenting them as live.
- **Top bar:** Organization selector, date scope, search, notifications, profile; primary action “Add Lead.”
- **Hero:** Short greeting and a single sentence explaining urgent work. Avoid redundant CTA buttons.
- **KPI row (4 cards):** New Inquiries, Needs Attention, First Response Time, Won Opportunities. Each card includes period and metric definition; distinguish overdue count. Do not mix pipeline value with actual revenue.
- **Primary content, left ~65%:** “Needs Attention” queue. Each row shows name, service, source, assigned owner, time overdue/due, and one primary Follow Up action. Overdue items first.
- **Primary content, right ~35%:** Contextual “Draft a Reply” card, only populated after lead selection; otherwise useful instructions/empty state. Always labeled “Review before sending.”
- **Secondary content:** Recent Leads table and a small response-performance module. Do not add decorative charts without sufficient data.
- **Status design:** Red = overdue, amber = due soon, blue = new, green = completed/won. Color is never the only status indicator.

### Responsive behavior
- **>=1200px:** Full sidebar and two-column workspace.
- **768–1199px:** Collapsible sidebar, stacked KPIs (2x2), queue above draft panel.
- **<768px:** Compact header, accessible mobile navigation, single-column KPI cards (2x2), queue-first layout; table becomes lead cards; minimum 44px touch targets.

### Accessibility and interaction
WCAG 2.2 AA target, keyboard operation, visible focus, proper labels, text contrast, screen-reader-friendly live status, skeleton/empty/error states, confirmation for destructive actions. Avoid “ready to send” language if nothing is connected.

## 6. Key flows and acceptance criteria
**A. New inquiry:** Valid form -> one organization-scoped lead -> owner/next action set -> appears in inbox and queue. Reject spam/invalid/duplicate submissions gracefully.
**B. Follow-up:** User opens overdue lead -> reviews details -> records contact attempt -> chooses next due date or closes -> queue updates without duplicate reminders.
**C. Draft:** User selects lead -> requests draft -> edits -> copies text. No external communication occurs in the MVP.
**D. Won:** User marks Won -> optional recorded job value -> follow-up reminders cease -> reports update. Value must be labeled “recorded” not “recovered.”
**E. Billing:** Verified Stripe webhook updates tenant subscription exactly once; expired/canceled state enforced server-side.
**F. Tenant security:** Cross-tenant object IDs return no protected information; authorization tests cover reads, writes, drafts, forms and reports.

## 7. Data model (minimum)
Organization, User, Membership, Lead, LeadActivity, FollowUp, FormSource, Notification, Subscription, AIUsage, AuditEvent. Every tenant-owned record has organization_id; indexes support organization + status + due_at. Use unique idempotency keys for ingestion and webhook events. Keep personally identifiable data minimal and apply retention/deletion rules.

## 8. Technical baseline
Next.js + React + TypeScript, Tailwind + shadcn/ui, PostgreSQL + Prisma, proven auth library, Stripe, server-side AI provider adapter, transactional email for internal notifications, deployment on founder-controlled infrastructure. Use server-side permission checks, secure secrets, CSRF protections as applicable, input sanitization, CORS restrictions, rate limiting, audit trails, backups and restore tests, monitoring and dependency scanning. AI autonomy remains advisory; explicit permission for external actions.

## 9. Analytics event taxonomy
`lead_created`, `lead_assigned`, `lead_contact_recorded`, `followup_scheduled`, `followup_overdue`, `lead_status_changed`, `ai_draft_requested`, `ai_draft_copied`, `checkout_started`, `subscription_activated`, `subscription_canceled`. Record tenant scope and timestamps; do not store message content in analytics events.

## 10. Delivery phases and release gates
**Phase A — clickable demo:** Rebuild revised dashboard with fictional data, functioning navigation, add lead, filters, lead detail, follow-up scheduling, draft editing/copying, won/lost, reset. No backend or live integrations. STOP for founder approval.
**Phase B — secure core:** Authentication, tenancy, PostgreSQL, form ingestion, timeline, reminders, reporting, authorization tests.
**Phase C — monetization:** AI drafts, billing, transactional internal notifications, privacy/terms, operational readiness, guided pilots.
**Launch gate:** End-to-end lead capture, reminder, reporting, billing and cross-tenant tests pass; data deletion and backup restore verified; three paying pilots recruited.

## 11. Cursor AI implementation directive
Act as a senior product designer and full-stack engineer. Treat this PRD as the scope authority. First inspect the repository and produce a gap analysis. Build **Phase A only** using the attached dashboard visual as a directional reference, not a literal specification. Implement the redesigned information hierarchy in Section 5. Use the official name **ActivLead HQ** everywhere. Demo data must be clearly fictional and all interactions real within the local demo; do not simulate live AI, SMS, email, billing, or lead capture integrations as if connected. Run typecheck, lint, build, and critical interaction tests; report results and known gaps. Stop for founder approval before backend, production integrations, DNS changes, or deployment. Do not invent API credentials or claim completion of untested behavior.

## 12. Open founder decisions
- Validate $149/month price with target buyers.
- Decide whether email digests are needed for the first paid pilot.
- Approve dashboard information hierarchy and brand design tokens.
- Approve customer privacy/retention policy and trial rules before production.
