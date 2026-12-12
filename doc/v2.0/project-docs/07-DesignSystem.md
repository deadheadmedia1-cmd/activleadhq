# Design system — Operational Minimalism
**Simple by default. Powerful on demand.** Screen job: identify urgent customer and act in seconds. Audience: service business owner with no CRM experience, interrupted workflow, desktop/mobile. Three-second impression: calm, clear, actionable. Signature: compact four-KPI strip above a single master-detail workspace; selected row uses subtle tint. Reference: prior light dashboard in assets; proposed screenshots generated from local demo.

![Proposed compact dashboard](../assets/proposed-dashboard.png)

## Recommended UI improvements
| Before | After |
|---|---|
| Oversized KPIs | Compact 4-card strip, 104–120px target desktop; no 10-card wall |
| Two searches | One global search; queue quick filters and advanced popover |
| Repetitive property icons | Text-first rows, status/time and optional chevron only |
| Nested cards / shadows | One workspace, thin separators, flat surfaces |
| Persistent AI panel | Draft Reply drawer only when requested |
| Full timeline | Latest three events, View full history |
| Large next-action card | Single concise inline next-action recommendation |
| Multiple competing contact buttons | Record Contact primary, Draft Reply and Reschedule secondary, More for remaining actions |
| Heavy bold and saturated color | Semibold labels, restrained cobalt, muted semantic statuses |
| Promotional PRD content | Remove entirely from signed-in app; marketing on landing page only |

## Layout and navigation
Desktop ≥1200: 64px collapsed rail or 208px expanded with labels (default expanded for new users); top header org selector, one search, date scope and Add Lead. Dashboard title and brief context; four equal compact cards; workspace 40% queue / 60% selected detail, divider rather than nested cards. Queue tabs All / Overdue / Due today, Filter button with active count. Urgency first; row name/service and due status/time. Detail header name, service/source, status, More; contact, owner, next action; latest 3 activities; footer actions. Only one dominant CTA per region: Add Lead global, Record Contact context. No decorative charts or greeting that pushes work down. Optional onboarding card appears above queue only until dismissed/completed; accessible resume in Settings. Empty/zero/error states preserve structure.

768–1199: collapsible rail, KPI 2x2, stacked workspace when detail width insufficient. <768: accessible compact header/mobile menu, 2x2 KPI where readable, single column at narrow widths, queue then detail with back; full-screen contextual drawers. 320px no horizontal overflow. Keyboard focus restore and Escape, aria-expanded, aria-current, descriptive labels/tooltips, no hover-only functionality. Dialog focus containment, close button, dirty confirmation, reduced motion. Touch targets ≥44px design target. Test 200% zoom and WCAG 2.2 AA; text contrast ≥4.5:1 and nontext ≥3:1.

Five destinations (always labeled in expanded mode): Dashboard — what needs attention; Leads — who contacted me; Follow-Ups — who/when; Reports — how am I doing; Settings — business and software. Active state includes text/icon and selection indicator. Never expose nonfunctional future destinations.

## Six progressive-disclosure methods
| Mechanism | Location and contents |
|---|---|
| Contextual More menu | Selected lead header; edit, reassign, mark won/lost, close, full details |
| Contextual drawer | Draft Reply, edit lead, reschedule, Record Contact; 440px desktop, full-screen mobile, overlay without navigation loss |
| Advanced filter popover | Queue/Leads Filter; owner, source, service, lifecycle, date; apply/clear, active count |
| Expandable history | Latest three events + View full history drawer; full notes and audit-visible events as authorized |
| Dedicated Reports | Source/response/win/loss/recorded value, no dashboard overload |
| Settings control center | Business profile, team, hours, capture forms, response targets, reminders, AI, appearance, billing, Getting started |

## Semantic tokens and palette switching
Inter (local licensed font or system fallback), body 14px/1.5, labels 12–13px, section 16–18px/600, KPI 28–32px/600 tabular, title 24px/600; mono only for IDs when needed. 4/8/12/16/20/24/32 spacing; 12px cards, 8px controls, 1px borders, no heavy shadows or gradients. Lucide 18–20px consistent strokes, never icon-only without label.

| Token | Cobalt (default) | Teal (optional) | Indigo (optional) |
|---|---|---|---|
| canvas | #F4F6F9 | #F4F6F9 | #F4F6F9 |
| surface | #FFFFFF | #FFFFFF | #FFFFFF |
| surface-subtle | #F8FAFC | #F8FAFC | #F8FAFC |
| border | #E2E8F0 | #E2E8F0 | #E2E8F0 |
| text | #0F172A | #0F172A | #0F172A |
| muted on white | #64748B | #64748B | #64748B |
| muted on canvas | #536378 | #536378 | #536378 |
| accent / focus | #3B66F5 | #0F766E | #4F46E5 |
| accent-soft | #EFF6FF | #F0FDFA | #EEF2FF |
| accent-foreground | #FFFFFF | #FFFFFF | #FFFFFF |
| success fg/bg | #166534 / #DCFCE7 | same | same |
| pending fg/bg | #92400E / #FEF3C7 | same | same |
| overdue fg/bg | #991B1B / #FEE2E2 | same | same |

Settings → Appearance: swatch preview, select predefined accessible palette, Save/Reset; user scope per tenant, persist preference and apply semantic CSS variables globally. Never alter meaning of semantic status; label and cue alongside color. Do not let arbitrary hex values bypass accessibility; future custom palette only with validation across every state. Contrast check actual foreground/background including hover/focus and muted on canvas; strengthen borderline colors as needed. Border is decorative unless needed to identify controls; interactive borders use stronger contrast or other clear affordance. Dark mode deferred until tested, no fake toggle. Logo asset can use accent token; preserve brand name. No web fonts downloaded in demo.

## Expected design outcome
Less scanning, faster urgent recognition, fewer competing actions, beginner-friendly labels and discoverable power features. Measured criteria in Vision; all outcome claims pending test. Do not use invented 95/100 ratings. Design review checks screenshots at 1440/1024/768/320, default/collapsed rail, selected/no selection, drawer and error/empty, onboarding active/dismissed, every palette, keyboard focus and contrast.
