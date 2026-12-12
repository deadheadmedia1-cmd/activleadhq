# Project brief
**Date:** 2026-12-10
**Status:** Phase A, Phase B, and Phase C are in this workspace, with the v3.1 landing page and visual shell. January 1, 2027 is the private pilot (soft launch). January 30, 2027 is the public hard launch. Neither date is a verified release until its gates pass and a founder names the candidate. The upload package is `release/activleadhq-source.zip` (2026-12-10, 207,432 bytes). It limits new businesses to emails on `private.pilot_allow` and has not been uploaded. Unzip it at `/var/www/activleadhq`, then `npm ci` and `npm run build`. Add each pilot email with `npm run pilot:allow -- <email>` before that person opens `/signup`.

ActivLead HQ helps an owner of a 2–15 person service business see which inquiry needs attention and take the next contact action without CRM complexity.

**Direction:** Operational Minimalism. Simple by default. Powerful on demand.

**Mode:** Lean MVP. The fictional demo stays in the browser. Phase B adds local accounts. Phase C adds plan records, founder counts, and reviewed draft templates. The January 1 pilot starts with the founder's own business, then 5 to 10 external interviews. Launch intake is manual entry and the embeddable inquiry form. Violet is the default palette. Cobalt, Teal, and Indigo remain. The Starter interview bar is reported met. Paid billing still waits for a verified billing notice in `doc/v3.0/STRATEGY.md`, and the $29 price is validated only after one pilot pays. Growth at $59 and Agency at $129 stay uncharged until their features exist. Live AI is a later release. Live mail waits for January 30. Device support is whatever a real-device pass records. CSV, webhooks, and connected email wait for a later grant.

**AI boundary:** reviewed templates after an owner opts in. No external model is named, so no customer text is sent to a provider. Copy is not send.

**Source:** `doc/ActivLead_HQ_Cursor_Handoff_v2.0/ActivLead_HQ_Cursor_Handoff/`. Governing framework: `source/Master-AI-Architect-Product-Operating-System-v5.12.md`. CTC-001 and Option C are approved in that source. This workspace’s grants are the Phase A, Phase B, and Phase C records in `03-active-context.md`.
