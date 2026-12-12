# Product strategy — v3.0
## Approved decisions
1. Unified lead acquisition and conversion platform.
2. All service-based businesses with industry-specific configurations.
3. AI-assisted prospect discovery with human approval.
4. Branded embeddable tools with tier-based access.
5. MyProjectDiscovery.com remains independent; connect through API and webhooks.
6. Organic acquisition, direct outreach and agency partnerships.
## Positioning
Find more leads. Follow up faster. Win more business.
Internal pilot: founder's PWA, website, mobile application and automation development business. First commercial beachhead: software developers and digital agencies, then selected local service verticals. Do not market every vertical simultaneously.
## Acquisition playbook
Inbound: service pages, SEO, quote forms, audit scanner, estimator, tagged social links, discovery portal. Outbound: permitted business directories, manual website audits, professional network, public RFPs, targeted approved communications. Referrals: agency partners, customers, independent designers, networking events. Track source, campaign, cost, qualification, closed-won and collected revenue separately. No assumption that a prospect consented to marketing.
Pilot weekly targets (hypotheses): 20 researched businesses, 10 approved personalized contacts, 3 discovery conversations, 1 proposal; revise using actual results. Start outreach before software completion. Avoid paid advertising until conversion is measured.
## Commercial hypotheses
Prices are unvalidated. The public page and checkout do not list them until the rule below is met, and a tier is sold only when every feature in that tier is running.
Starter, $29 per month, is the launch price under test. It covers one business, manual entry, one embeddable form, follow-ups, and the four dashboard figures already shipped. Reviewed template drafts are included only after the owner opts in. No live model is included.
Growth, $59 per month, is an interview question. Advanced forms, branded tools, and an AI allowance are not running, so this price is not charged on January 30.
Agency, $129 per month, is an interview question. Separate client workspaces and partner reporting are not running. The current account is one business and two people, so this price is not charged on January 30.
Validation: the first pilot is the founder's own business. After that use, ask 5 to 10 developers, agencies, or automation consultants whether they would pay $29 for the workspace that is running, $59 only after the Growth features exist, and $129 only after separate client workspaces exist. Record the role, the tool they use now, and the answer for each price. A price is validated when at least 3 of those interviews say yes for a bundle that is already running, and at least one pilot business pays it after January 30. The March target of one paid client stays a target. Gate advanced discovery by usage caps and unit economics.
2026-12-10 founder report: 10 conversations with developers and agencies are complete, and those participants will pay $29 for the running workspace. That meets the interview count and the three-yes bar for Starter willingness. Role, current tool, and separate answers for $59 and $129 were not itemized. Starter is authorized for checkout only after billing is verified. It is not commercially validated until one pilot business pays $29 after January 30. Growth and Agency stay uncharged.
Paid onboarding stays closed until billing is verified in that environment: Stripe keys are set and a signed billing notice has been accepted, then `BILLING_VERIFIED` is set to `verified`. Keys alone do not open checkout.
Live AI, scoring, and a named model ship in a later release, after manual entry, the embeddable form, follow-ups, and billing verification are accepted. The reviewed template is not that release.
Supported browsers and devices are the pairs recorded in a real-device pass. No version is supported until that pass names it.
## Success
North star: qualified opportunities with a completed next action. Measure time to first response (business hours and elapsed), qualification rate, win rate, source-level CAC, collected revenue, churn and gross margin. Denominators and cohort windows must be explicit. Internal pilot target: at least one paid client attributable to system by March; not guaranteed.
