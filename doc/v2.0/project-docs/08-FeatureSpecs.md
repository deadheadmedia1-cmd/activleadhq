# Feature specifications and acceptance matrix
## Beginner vocabulary
| Dashboard feature | Plain-language explanation |
|---|---|
| New inquiries | People who have contacted you about a service. |
| Needs attention | People you need to contact or follow up with now/today. |
| First response | How quickly you actually reach customers; attempts reported separately. |
| Won opportunities | People who agreed to do business with you. |
| Follow-up queue | Your daily customer contact to-do list. |
| Customer details | Information about the selected potential customer. |
| Recent activity | What has happened with that customer. |
| Next action | What you should do next. |
| Draft Reply | Helps write a professional message; review, copy, send yourself. |
| Record Contact | Log the attempt and what happened. |
| Add Lead | Add a potential customer. |

Prefer potential customer to prospect, follow up to nurturing, sales progress to pipeline, customer won to conversion, potential job value to opportunity value, response target to SLA, customer history to activity log, capture inquiries to ingestion, reminder settings to workflow configuration, outcome to disposition. Explain "lead" as a potential customer on first use. Use business language in UI, stable internal names in code.

## Components and states
- AppShell/NavRail/Header/GlobalSearch/DateScope: accessible labels, expanded default, keyboard collapse, org switch clears prior selection/cache, no cross-tenant results.
- MetricCard: title, value, scope, definition tooltip, optional valid delta; absent baseline shows —, zero is 0; only actionable cards link filtered page; attention live snapshot; show freshness.
- FollowUpQueue/LeadRow/QueueFilters: explicit status/time, selection, active counts, sorted due, keyboard; show no matching results vs caught up. More filters applied explicitly; no duplicate search.
- LeadDetail/RecentActivity/NextAction/ActionBar: owner/contact/source, due, latest 3, next action, primary Record Contact, secondary Draft Reply/Reschedule, More. Use sticky footer where helpful without obscuring content.
- OnboardingChecklist: progress derived from six real tasks, CTA opens relevant destination, completion verified by persisted business state; optional invitation separate. Dismiss and resume; completion hides; role-specific copy; no mandatory tour. Empty/error recovery. Track first value and completion without PII.
- RecordContactDrawer: method/outcome, optional collapsible notes, required next action; suggest schedule, custom date/time, won amount/lost reason conditionally; validation, save pending/disabled, idempotent retry, conflict recovery, dirty cancel, success feedback. Under 15s target; no false success.
- DraftReplyDrawer: default purpose inferred from lifecycle but editable; Text/Email, purpose, optional Customize, generate, editable subject/body, character count, regenerate/copy, manual fallback, review warning. Draft is not sent; after copy offer Record Contact without assuming outcome. Under 20s target. Settings → AI Assistant controls default tone/length; optional templates future. No chatbot/prompt-first UX. Production uses minimal relevant name/service/business, authorized previous interaction summary/status/preferences; no invented prices/appointments/discounts/guarantees/commitments. No raw contact info by default. Demo uses predefined templates, no fake AI call.
- SettingsAppearance: palette preview/save/reset; permission and contrast checks. Reports and settings separate; no always-on advanced charts.

## Future placement (deferred)
Automated follow-ups → Automations workspace after proven demand; direct SMS/email and replies → customer detail/Messages; third-party integrations → Settings/Integrations; advanced sales pipeline → Leads/Pipeline view; custom reporting → Reports; automation rules → Settings/AI & Automation; multi-location → org selector; lead scoring → Settings/Lead Management. External action requires fresh L3 authorization and appropriate consent. Do not build inactive buttons in MVP.

## Test matrix (all production evidence PENDING)
| IDs | Verify |
|---|---|
| FR-002 | First-run, task state derivation, dismissal/reopen, completion/hide, member role, reload and tenant switch; cannot manually falsify completion |
| FR-004/006 | Valid lead appears once with owner/deadline, bad/spam/duplicate input, search/filters/urgent order, selection updates, empty |
| FR-005/011 | Known event fixture reconciles counts, cohort, denominator, delta, live attention/date independence, no-data vs zero, time zone and first attempt vs success |
| FR-007/009 | No-answer remains New; replied/spoke updates success once; reschedule cancels old, won/lost cancels reminders, invalid date blocked, concurrent save/idempotency, conflict and retry |
| FR-008 | Text/email templates/edit/copy; no send or contact event; customize collapse, cancel/dirty, provider timeout/rate/opt-out/manual fallback, injection/no commitments/cross-tenant context |
| FR-010/015/016 | All five routes, expanded/collapsed labels, tooltip keyboard access, search, More and drawer focus restore, mobile back preserves context |
| FR-012 | All palettes contrast, preview/save/reset, persistence, denied tenant edit, cache isolation |
| FR-001/013/014/NFR-003 | Auth/session/MFA, RLS role matrix, webhook duplicate/invalid signature, founder authorization, AI-SEC controls, secret scans and privacy |
| NFR-001/002/004/005 | 320/768/1024/1440, 200% zoom, keyboard/screen reader, focus, performance/load, backups/recovery, usability tasks and pilot evidence |

Record each observed result with framework evidence format; demo checks do not substitute for production assurance. Usability targets are proposed, not measured.
