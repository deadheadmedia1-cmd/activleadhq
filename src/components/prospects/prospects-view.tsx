"use client";

import { useState } from "react";
import { useDemo } from "@/state/demo-store";

export function ProspectsView() {
  const { state, ready, mode, apply, notify } = useDemo();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [note, setNote] = useState("");
  const [contact, setContact] = useState("");
  const [service, setService] = useState("");
  const [leadId, setLeadId] = useState("");
  const [company, setCompany] = useState("");
  const [city, setCity] = useState("");
  const [site, setSite] = useState("");
  if (!ready || !state) return <p role="status">Loading your workspace.</p>;
  const selected = leadId || state.leads[0]?.id || "";
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Prospects</h1>
          <p>A prospect stays separate from an inquiry until you review it and convert it.</p>
        </div>
        <span className="badge">{mode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      <section className="panel">
        <h2>Add a prospect</h2>
        <p className="muted">No source is searched. Add a business you already have permission to contact.</p>
        <button type="button" className="btn" onClick={() => notify("No prospect source is connected. Add a business you already have permission to contact.", "error")}>Find prospects</button>
        <div className="field"><label htmlFor="prospect-name">Business</label>
          <input id="prospect-name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="prospect-site">Website (optional)</label>
          <input id="prospect-site" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="prospect-note">Note</label>
          <input id="prospect-note" value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { void apply({ type: "save-prospect", name, website, note }); }}>Save prospect</button>
        <ul>
          {state.prospects.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong> · {item.status}
              {item.website ? ` · ${item.website}` : ""}
              {item.status === "pending" ? (
                <span className="row">
                  <button type="button" className="btn" onClick={() => { void apply({ type: "set-prospect", id: item.id, status: "reviewed" }); }}>Mark reviewed</button>
                  <button type="button" className="btn" onClick={() => { void apply({ type: "set-prospect", id: item.id, status: "rejected" }); }}>Reject</button>
                </span>
              ) : null}
              {item.status === "reviewed" ? (
                <span className="row">
                  <input aria-label={`Contact for ${item.name}`} value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Phone or email" />
                  <input aria-label={`Service for ${item.name}`} value={service} onChange={(event) => setService(event.target.value)} placeholder="Service" />
                  <button type="button" className="btn" onClick={() => { void apply({ type: "convert-prospect", id: item.id, contact, service }); }}>Convert to inquiry</button>
                  <button type="button" className="btn" onClick={() => { void apply({ type: "set-prospect", id: item.id, status: "rejected" }); }}>Reject</button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>Details you already know</h2>
        <p className="muted">Enrichment is not connected. These fields save only what you type.</p>
        <button type="button" className="btn" onClick={() => notify("Enrichment is not connected. Enter the details you already know.", "error")}>Look up</button>
        <select aria-label="Inquiry to enrich" value={selected} onChange={(event) => setLeadId(event.target.value)}>
          {state.leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name}</option>)}
        </select>
        <div className="field"><label htmlFor="enrich-company">Company</label>
          <input id="enrich-company" value={company} onChange={(event) => setCompany(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="enrich-city">City</label>
          <input id="enrich-city" value={city} onChange={(event) => setCity(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="enrich-site">Website</label>
          <input id="enrich-site" value={site} onChange={(event) => setSite(event.target.value)} />
        </div>
        <button type="button" className="btn" disabled={!selected} onClick={() => { void apply({ type: "save-enrichment", leadId: selected, company, city, website: site }); }}>Save details</button>
        <ul>
          {state.enrichments.map((item) => {
            const lead = state.leads.find((entry) => entry.id === item.leadId);
            return <li key={item.leadId}>{lead?.name ?? "Inquiry"}: {[item.company, item.city, item.website].filter(Boolean).join(" · ")}</li>;
          })}
        </ul>
      </section>
    </>
  );
}
