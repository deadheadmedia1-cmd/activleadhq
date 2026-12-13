"use client";

import { useEffect, useRef, useState } from "react";
import { applyDemo } from "@/domain/reduce";
import type { DemoAction, Meta } from "@/domain/reduce";
import { dashboardMetrics } from "@/domain/metrics";
import { wallParts } from "@/domain/time";
import type { DemoState, Lead } from "@/domain/types";

function nextOpenAfternoon(now: Date): string {
  for (let step = 1; step <= 8; step += 1) {
    const parts = wallParts(new Date(now.getTime() + step * 24 * 60 * 60 * 1000), "America/New_York");
    if (parts.weekday === 0 || parts.weekday === 6) continue;
    return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}T15:00`;
  }
  return "2026-12-14T15:00";
}

function sampleLead(id: string, name: string, service: string, source: string, contact: string, createdAt: string, dueAt: string): Lead {
  return {
    id,
    name,
    service,
    source,
    contact,
    ownerId: "member-owner",
    description: "",
    lifecycle: "New",
    dueAt,
    createdAt,
    firstAttemptAt: null,
    firstSuccessAt: null,
    wonAt: null,
    wonAmountMinor: null,
    qualification: "Unreviewed",
    firstTouchSource: source,
    score: { service: null, budget: null, need: null, authority: null, urgency: null, engagement: null },
    stage: null,
    opportunityValueMinor: null,
    stageReason: "",
    version: 1,
    createdByUser: false,
    hoursStartAtReceipt: "09:00",
    hoursEndAtReceipt: "17:00",
    events: [{ id: `${id}-received`, kind: "received", text: "Lead received", at: createdAt, byUser: false }],
  };
}

function initialPreview(now: Date): DemoState {
  const created = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const overdue = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const laterToday = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const tomorrow = new Date(now.getTime() + 26 * 60 * 60 * 1000).toISOString();
  return {
    schemaVersion: 1,
    businessName: "Sample studio",
    timezone: "America/New_York",
    hoursStart: "09:00",
    hoursEnd: "17:00",
    responseTargetMinutes: 30,
    profileSaved: true,
    hoursSaved: true,
    formConfigured: true,
    palette: "violet",
    appearanceMode: "light",
    campaigns: [],
    consents: [],
    suppressions: [],
    estimates: [],
    scans: [],
    discoveries: [],
    prospects: [],
    enrichments: [],
    offlineCapture: false,
    pushOptIn: false,
    whiteLabel: false,
    publicLabel: "",
    intakeMailbox: "",
    railCompact: false,
    onboardingDismissed: true,
    members: [{ id: "member-owner", name: "Sample owner", role: "Owner" }],
    operationDigests: {},
    publicFormId: null,
    leads: [
      sampleLead("sample-1", "Northwind Studio", "Website rebuild", "Website form", "northwind@example.com", created, overdue),
      sampleLead("sample-2", "Harbor & Co", "Mobile app estimate", "Manual entry", "harbor@example.com", created, laterToday),
      sampleLead("sample-3", "Lumen Consulting", "Automation review", "Website form", "lumen@example.com", created, tomorrow),
    ],
  };
}

export function ProductPreview() {
  const [model, setModel] = useState<DemoState | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [selectedId, setSelectedId] = useState("sample-1");
  const [note, setNote] = useState("Select an inquiry, add a sample, or record a contact. Nothing is sent or saved to an account.");
  const ids = useRef(0);

  useEffect(() => {
    const clock = new Date();
    setNow(clock);
    setModel(initialPreview(clock));
  }, []);

  function run(action: DemoAction) {
    if (!model || !now) return;
    const clock = new Date();
    const meta: Meta = {
      now: clock,
      operationId: `preview-${ids.current}`,
      nextId: () => `preview-id-${ids.current}-${Math.random().toString(36).slice(2, 7)}`,
    };
    ids.current += 1;
    const result = applyDemo(model, action, meta);
    setModel(result.state);
    setNow(clock);
    setNote(result.message);
    if (action.type === "add-lead" && result.ok) {
      const added = result.state.leads[0];
      if (added) setSelectedId(added.id);
    }
  }

  const metrics = model && now ? dashboardMetrics(model, "last-7-days", now) : null;
  const selected = model?.leads.find((lead) => lead.id === selectedId) ?? null;
  const visible = model?.leads.filter((lead) => lead.lifecycle !== "Won" && lead.lifecycle !== "Lost" && lead.lifecycle !== "Closed").slice(0, 5) ?? [];

  return (
    <div className="preview-card" aria-label="Sample product preview">
      <aside className="pv-rail" aria-hidden="true">
        <strong>ActivLead</strong>
        <span>Overview</span>
        <span>Leads</span>
        <span>Follow-ups</span>
      </aside>
      <div className="pv-main">
        <div className="pv-head">
          <div>
            <p className="pv-kicker">Sample studio</p>
            <strong>Good morning</strong>
          </div>
          <span className="sample-flag">Sample data</span>
        </div>
        <div className="pv-metrics">
          <article className="pv-metric"><strong>{metrics ? metrics.newInquiries : "…"}</strong><p>New inquiries</p></article>
          <article className="pv-metric"><strong>{metrics ? metrics.needsAttention : "…"}</strong><p>Needs attention</p></article>
          <article className="pv-metric"><strong>{metrics ? (metrics.medianSuccessMinutes === null ? "—" : `${metrics.medianSuccessMinutes}`) : "…"}</strong><p>First response</p></article>
          <article className="pv-metric"><strong>{metrics ? metrics.won : "…"}</strong><p>Won</p></article>
        </div>
        <div className="pv-split">
          <div className="pv-list" role="listbox" aria-label="Sample inquiries">
            {visible.map((lead) => (
              <button
                key={lead.id}
                type="button"
                className="pv-row"
                role="option"
                aria-selected={lead.id === selectedId}
                onClick={() => setSelectedId(lead.id)}
              >
                <span><strong>{lead.name}</strong><small>{lead.service}</small></span>
                <span className={`pill ${lead.lifecycle === "New" ? "pending" : "success"}`}>{lead.lifecycle}</span>
              </button>
            ))}
          </div>
          <div className="pv-detail">
            <p className="pv-kicker">{selected?.source ?? "Sample"}</p>
            <strong>{selected?.name ?? "Select an inquiry"}</strong>
            <p>{selected ? selected.service : "Choose a row to see the next step."}</p>
            <div className="pv-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (!selected || !now) {
                    setNote("Select an inquiry first.");
                    return;
                  }
                  run({
                    type: "record-contact",
                    leadId: selected.id,
                    expectedVersion: selected.version,
                    input: {
                      method: "Email",
                      outcome: "Customer replied",
                      notes: "Recorded in the browser preview.",
                      next: "schedule",
                      dueLocal: nextOpenAfternoon(now),
                      overrideHours: false,
                      amount: "",
                      reason: "",
                    },
                  });
                }}
              >
                Record contact
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (!now) return;
                  const stamp = Date.now().toString(36);
                  run({
                    type: "add-lead",
                    input: {
                      name: `Sample inquiry ${stamp.slice(-4)}`,
                      contact: `sample-${stamp}@example.com`,
                      service: "Follow-up review",
                      source: "Manual entry",
                      description: "",
                      ownerId: "member-owner",
                      dueLocal: nextOpenAfternoon(now),
                      overrideHours: false,
                    },
                  });
                }}
              >
                Add sample
              </button>
            </div>
          </div>
        </div>
        <p className="preview-note" role="status">{note}</p>
      </div>
    </div>
  );
}
