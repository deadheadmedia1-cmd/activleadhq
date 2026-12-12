# ActivLead HQ | Cursor handoff
**Revision 2.0 · December 9, 2026 · Lean MVP · Design/implementation proposal**

**Positioning:** ActivLead HQ helps service businesses turn inquiries into customers without the complexity of traditional CRM software.

**Operational Minimalism — Simple by default. Powerful on demand.** The dashboard must answer: What needs my attention? Who do I need to contact? What action should I take next?

## Start here
1. Open `project-docs/MASTER_CONTEXT.md` for ownership and precedence.
2. Read `CURSOR_HANDOFF.md` and `memory-bank/03-active-context.md` before changing a repository.
3. Review `assets/proposed-dashboard.png` and `assets/proposed-dashboard-expanded.png`. These are browser screenshots of the included local prototype, not production UI. `assets/prior-dashboard-reference.png` is historical inspiration only.
4. Open `prototype/index.html` in a browser (or from the package directory run `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/prototype/`). Dismiss the first-use checklist to see the clean dashboard shown in the screenshots. Use the fictional customer queue, Add Lead, Draft Reply, Record Contact, onboarding, navigation and palette previews. Demo state is browser-local; Reset Demo restores fixtures. No backend, real AI or communication is connected.
5. Confirm Phase A authorization against the handoff and governing framework before implementation. Do not deploy or connect live services from this package alone.

## Deliverables
- `project-docs/01-VisionDocument.md` — positioning, validation, outcomes.
- `project-docs/02-PRD.md` — revised requirements and acceptance criteria.
- `project-docs/03-MVPScope.md` — phased delivery and stop gates.
- `project-docs/04-UserFlows.md` — onboarding, contact, draft and recovery flows.
- `project-docs/05-TechnicalArchitecture.md` — proposed architecture, API/security/operations.
- `project-docs/06-DatabaseSchema.md` — tenant-owned entities, constraints and events.
- `project-docs/07-DesignSystem.md` — UI improvements, screenshot, progressive disclosure, configurable palettes and accessibility.
- `project-docs/08-FeatureSpecs.md` — screen behavior, detailed module contracts and test matrix.
- `memory-bank/` — proposed baseline and decision/checkpoint records; no invented approvals.
- `source/` — original PRD v1.1 and governing framework v5.12, preserved verbatim.

## What changed from v1.1
Dark wide sidebar becomes a collapsible light rail; default is expanded for beginners (user can collapse). Four compact KPI cards; no duplicate search or promotional block; master-detail queue; contextual AI, editing and scheduling drawers. Onboarding and theme selection are explicit scope. First response distinguishes attempts from successful contact. Future integrations remain deferred. Pricing remains a hypothesis. The north-star metric is refined to successful first contact; first attempt is reported separately.
