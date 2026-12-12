# ActivLead HQ — UI/UX implementation handoff v3.1
**Date:** 2026-12-10 | **Scope:** public landing page and authenticated PWA visual system
**Status:** design implementation directive; not a product-scope expansion or production deployment approval.

## 1. Cursor mission
Act as senior product designer, React/Next.js engineer and accessibility specialist. Implement a cohesive, premium, conversion-oriented public website and an operationally minimal authenticated PWA. Read the repository, governing Master AI Architect framework, v3.0 STRATEGY.md, PRD.md, ARCHITECTURE.md, CURSOR-HANDOFF.md, existing design system and PWA acceptance matrix before editing. Preserve existing auth, database, tenancy, routes, functionality, dependencies and deployment architecture. Do not rebuild or migrate without justification and approval. Use the current Next.js/React/TypeScript stack; reuse existing component library, Tailwind and Lucide where installed.

Visual reference: https://activlead-hq-launch.damianthevideographe.chatgpt.site (private design preview, illustrative data). Original inspiration: founder-supplied Cue marketing reference. Borrow its design principles, not its exact layout, logo, illustrations or interface. The approved product strategy and PRD override any conflicting sample data, features or menu labels shown in that preview.

## 2. Product positioning and release integrity
Canonical brand: **ActivLead HQ** (no extra e). Domain: activleadhq.com.
Primary narrative: **Find more leads. Follow up faster. Win more business.**
Initial audience: independent developers, web/mobile agencies and automation consultants; expand to selected service verticals after pilot validation. Founder is first internal pilot. Do not market to every vertical simultaneously.
P0: secure lead capture, manual quick add, forms, approved CSV/intake/webhooks as shipped, attribution, pipeline, follow-ups, reporting, PWA installation. P1: AI draft/qualification, website scanner, estimator, discovery connector, authorized email intake, push and limited offline. P2: prospect discovery, telephony, agency white-label. Do not describe deferred capabilities as live. Do not invent testimonials, partner logos, performance statistics, conversion uplift, or prices; pricing hypotheses require founder validation. Feature flags hide unavailable capabilities. No fake success messages.
Design preview is not proof of implementation. No automatic sending, outreach or deployment.

## 3. Visual direction — shared brand, distinct contexts
Marketing: premium midnight navy, violet atmospheric light, white/lavender bento surfaces, generous whitespace, custom product illustrations. Centered, outcome-first hero; don't copy reference geometry. Subtle motion (opacity and transform only), no gratuitous decoration.
Application: calm operational minimalism; primarily flat surfaces, fine borders, compact data hierarchy, restrained violet accent. No marketing gradients, permanent AI panels, oversized KPIs, decorative charts or promotional banners inside signed-in PWA.
Use Inter locally if appropriately licensed/installed, system fallback. Marketing headings 64–76 desktop / 40–48 mobile, weight 500–600, tracking -0.055em, line-height 1.08. Section heading 40–48 / 30–36. Body 16–18, line-height 1.55–1.65. App title 24/600, section 16–18/600, body 14–16, labels 12–14, numeric metrics 28–32 tabular. Use 4px spacing scale, no dense text below 12px.
Layout: marketing max width 1160–1200px, 24px mobile gutter, section padding 80–112 desktop / 48–64 mobile. App uses 16–24px content gutters; adaptive width.

## 4. Semantic tokens
Implement once as CSS variables mapped to existing Tailwind/shadcn theme conventions. Do not duplicate hardcoded palettes throughout components. Violet marketing does not silently remove previously approved Cobalt, Teal and Indigo application themes; add Violet as a selectable palette and make it the proposed branded default for new users only after founder approval. Preserve existing saved preferences.
| Token | Marketing | App light violet | App dark violet |
|---|---|---|---|
| background | #FFFFFF | #F5F6FA | #101223 |
| foreground | #15162B | #17182E | #F3F2FA |
| surface | #FFFFFF | #FFFFFF | #191B30 |
| subtle | #F7F5FE | #F8F7FC | #22243B |
| border | #E8E3F8 | #E4E3EE | #34364E |
| muted | #62657B | #62657B | #B6B8CE |
| primary | #6746DF | #6746DF | #B5A5FF |
| primary foreground | #FFFFFF | #FFFFFF | #17132D |
| primary hover | #5636C8 | #5636C8 | #C6B9FF |
| primary soft | #EEE9FF | #EEE9FF | #30264E |
| focus | #6746DF | #6746DF | #B5A5FF |
| hero base | #090B21 | n/a | n/a |
| hero glow | #8375F0 | n/a | n/a |
| hero text | #FFFFFF | n/a | n/a |
Semantic light status fg/bg: success #166534/#DCFCE7; pending #92400E/#FEF3C7; overdue #991B1B/#FEE2E2; neutral #475569/#F1F5F9. Dark status fg/bg: success #86EFAC/#153523; pending #FCD34D/#3E2D12; overdue #FCA5A5/#421F27; neutral #CBD5E1/#292D41. Verify actual contrast including interaction states, don't assume passing. Never encode lifecycle or urgency solely by color.
Radius: inputs/buttons 8–10px; app cards 12px; marketing cards 16px; large panels 24px. App shadow none except overlays; marketing shadow subtle product mockup only. Icons Lucide, 18–24px, consistent stroke. 44px target minimum for touch. Theme follows system unless user preference exists; persist per user via existing appearance settings, no flash. Dark mode must be tested; defer if incomplete.

## 5. Public landing page build
Integrate on existing public route /, retain existing sign-in and onboarding destinations. Use server-rendered content where practical. Implement in this order:
1. Header: original ActivLead HQ wordmark, Product, How it works, Mobile, FAQ, Sign in if available, primary Explore demo / Get started if live. Compact accessible mobile menu. Sticky only if helpful.
2. Hero: navy-violet radial glow, restrained eyebrow "Lead acquisition and follow-up", H1 "Find more leads. Follow up faster. Win more business." Subcopy: "Capture inquiries, prioritize your next action, and keep opportunities moving in one focused workspace." Primary CTA "Explore the product"; secondary "See how it works". Beneath, an original live-rendered desktop dashboard preview; label sample data conspicuously. Four KPI cards exactly as v3.0 below. Interactive isolated demo can select lead, add sample and record contact; drafts manual at P0. No network writes or real contact details.
3. Audience strip: web developers, digital agencies, consultants and service businesses. Use labels, not invented partner logos.
4. Benefits section heading "Every inquiry has a next step. Make sure it gets taken." Bento grid 3 columns with first feature spanning two, then responsive single column. Five visual cards: Capture (forms/manual/CSV as available), prioritize, pipeline and next actions, source attribution, reporting. Use original miniature HTML/CSS/SVG illustrations with meaningful labels. AI-assisted replies only labeled planned/P1 unless verified shipped.
5. Workflow: Capture → Prioritize → Follow through. Show concrete example from inquiry to recorded next action; not a claim of automated sending.
6. PWA section: paired desktop and mobile preview with dark brand panel, headline "Your office is wherever business happens." Explain optional install, mobile lead actions and browser use; no offline promise at P0.
7. FAQ: audience, CRM distinction, mobile/installation, supported capture, AI release status, availability. Use accessible details/summary or existing accordion.
8. Final CTA: "Don't let the next lead slip away." Link to real product onboarding only when operational, otherwise isolated demo. Footer with real legal/support routes when they exist; no placeholder anchor or fabricated contact info.
9. SEO: unique title, description, canonical production URL only after verified domain configuration, OG image with original branding, semantic landmarks and single H1; robots noindex for private preview. Optimize images, CSS, font loading and hydration. No third-party tracking without consent/configuration.
No paid pricing tiers, revenue calculator or waiting-list collection in this change unless separately approved. Every CTA has a real destination or explicitly labeled demo interaction.

## 6. Authenticated PWA screen contracts (v3.0 wins over v2.2 conflicts)
Desktop >=1200px: Operational Command Center. Expanded 208px rail, optionally collapsible 64px, one global search, org selector, date scope and Quick Add. Destinations: Overview, Leads, Pipeline, Follow-ups, Lead Sources, Lead Tools, Reports, Settings. Hide unavailable modules; group secondary destinations without competing navigation. Four KPI strip exactly: New leads, Pending follow-ups, Qualified leads, Active pipeline value. Use actual scoped aggregate queries, time range labels, currencies and loading/empty/unavailable states. No invented production data. KPI links navigate to matching filters where valid.
Workspace 40% queue / 60% detail. All / Overdue / Due today filters; priority order from current business rules; one advanced filter popover. Queue rows name/service, source, due status/time. Detail header name, status, source and ownership; contact details, next action, recent three timeline events, View full history, More menu. Record Contact primary contextual action, Draft Reply and Reschedule secondary. Quick Add global, one primary action per region. Drawers 440px desktop, focus trap and restore. No nested modal stack.
Tablet 768–1199: collapsible rail; KPI 2x2; split only when readable, otherwise queue/detail navigation.
Mobile <768px: Field Action Center. Top business selector, concise overdue/due counts, prominent Quick Add, Start follow-ups if implemented, actionable queue first. No four KPI wall. Bottom nav exactly v3.0: Today, Leads, Tasks, More; Reports and Settings accessible under More; no dead modules. Selected detail full-screen with Back preserving scroll and filters. Call via tel opens dialer, never marks contact completed. Draft Reply manual P0 / AI only if P1 enabled; record contact persists on confirmed response. Full-screen forms, safe area, sticky contextual action, reserve content padding. Hide nav when keyboard/dialog obstructs. No horizontal overflow at 320px. Mobile nav labels and icons.
Additional screens: Leads table/queue with scope filters and empty states; Pipeline with stages and accessible non-drag move alternative; Follow-ups due groups; Lead Sources attribution and actual capture health; Lead Tools gated by flags; Reports scoped and measured; Settings including org/team, business hours, notifications only if supported, appearance, install app and account.
State contract: skeleton matches layout; distinguish no leads, caught up, no filtered results, unavailable, unauthorized. Errors preserve values and offer retry, no success before server response. Keyboard, screen-reader labels, focus indication, Escape, dirty form warning, reduced motion, 200% zoom. No false real-time badges.

## 7. PWA and security constraints
Inspect existing manifest/service worker first. Keep app identity, scope, icons and start URL unless change justified; provide original 192/512 and maskable icons if missing. HTTPS, optional install, platform-aware instructions; do not block browser usage. Public assets only cached in P0. Auth/private requests and data no-store; never cache tokens, private HTML or tenant API responses. No private offline writes in P0; show "You're offline. Reconnect to save changes." Safe update prompt, don't discard unsaved edits; revalidate data cross-device and after reconnect. Logout clears session/private state. Push/offline queue only P1 after separate acceptance/security review.
Server-side tenant/auth/entitlement controls unchanged. Don't trust client flags or user IDs. No secrets in client bundles, sanitize rendered external content, use existing validation/CSRF/rate limits, redact PII from analytics. Demo data isolated from tenant records. No autonomous outbound messages. Preserve existing security headers and policies.

## 8. Suggested implementation structure (adapt to repo)
- Public route group: landing page; components/marketing/{Header,Hero,ProductPreview,AudienceStrip,FeatureGrid,Workflow,MobilePreview,FAQ,FinalCTA,Footer}
- components/design-system: semantic Button, Badge, Card, Input, Drawer, EmptyState, Skeleton, StatusFeedback; reuse rather than fork.
- components/app: AppShell, NavigationRail, MobileNav, KPI strip, LeadQueue, LeadDetail, QuickAdd, RecordContact, DraftReply, Reschedule.
- styles/tokens.css or existing equivalent; existing theme provider and appearance persistence.
- PWA manifest/icons/service-worker only where missing or inconsistent; no unnecessary dependency upgrades.
- tests: responsive visual screenshots, component interactions, marketing route and CTA e2e, signed-in workflow, tenant regression, cache inspection. Use existing test framework; add minimal tooling only if required.

## 9. Execution sequence and acceptance
Phase 00 audit: record branch/commit, dependencies, routes, existing UI tokens, theme state, verified release flags, known backend gaps; identify conflicts. Create implementation branch, no destructive edits. If v3 navigation or KPI cannot be supported by real data, report blocker; do not fake values. Retain approved behavior until safe migration.
Phase 01: shared tokens, typography, iconography and components, brand assets. Preserve existing palettes; test contrast and theme switching.
Phase 02: landing page and isolated demo. Verify all links, no fake claims, responsive layout and SEO metadata.
Phase 03: desktop, tablet and mobile app shell, dashboard, lead details and contextual actions; then other existing screens. Use actual APIs.
Phase 04: PWA verification and regression. Run repository lint/typecheck/unit/integration/e2e/build commands; collect exact results. No production deployment without explicit founder approval.

| ID | Acceptance evidence |
|---|---|
| UI-01 | Responsive screenshots 1440, 1024, 768, 390, 320px; no overflow, overlap or clipped controls |
| UI-02 | Landing H1, all sections, real CTA targets; demo labeled and isolated |
| UI-03 | Desktop four exact v3 KPIs reconcile to database and date scope; no decorative extras |
| UI-04 | Mobile Today/Leads/Tasks/More; Quick Add, select lead, record contact, reschedule; back preserves state |
| UI-05 | All existing themes work; violet contrast >=4.5:1 normal text, >=3:1 large text and meaningful nontext |
| UI-06 | Keyboard-only navigation; visible focus; dialog focus management; reduced motion; 200% zoom |
| UI-07 | Empty/loading/error/permission/offline states and real server confirmation |
| UI-08 | Manifest valid, icons and install tested on supported devices; service-worker cache public-only; logout purge |
| UI-09 | Existing authorization, tenant isolation, entitlements and follow-up workflows pass regression |
| UI-10 | No broken links, console errors, fake integrations, secrets, PII in tracking, or unavailable features marketed as live |
| UI-11 | Production build passes; document measured performance and accessibility issues; target LCP <=2.5s, CLS <=0.1, INP <=200ms where measurable; distinguish lab from field |
| UI-12 | Founder review of screenshots and change summary before deployment |

## 10. Mandatory Cursor output
Return changed-file inventory, implemented vs deferred features, before/after screenshots at desktop and mobile, test commands with exact outcomes, known failures, accessibility and PWA evidence, risks, any migration/rollback instructions, and next recommended step. Update repository memory bank and decision register. Do not claim production readiness without evidence.

## 11. Founder decisions and reconciliation
The v3.0 PRD defines the current product scope, four KPI labels and mobile four destinations; older v2.2 visual system supplies operational layout, touch, accessibility and palette guidance. The landing preview's KPI values and labels were illustrative and must not be implemented literally. The primary commercial audience comes from v3.0 strategy, not the broader preview industry strip. Violet visual direction is requested; making it the default app palette instead of existing cobalt is proposed, not silently approved. Preserve prior preferences. Pricing, AI P1, lead discovery P2, deployment and any future expansion remain separately gated.
