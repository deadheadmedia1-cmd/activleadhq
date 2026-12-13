"use client";

import { useState } from "react";
import { discoveryEvent, previewCsv, pushCopy, quoteTotal, scoreInquiry, verifyWebhook } from "@/domain/expansion";
import { inquiryEmbedMarkup } from "@/domain/embed";
import { FormCode } from "@/components/tools/form-qr";
import { CapturePanels } from "@/components/tools/capture-panels";
import { EMPTY_SCORE, SOURCES } from "@/domain/types";
import type { ScoreEvidence } from "@/domain/types";
import { useDemo } from "@/state/demo-store";

export function ToolsView() {
  const { state, ready, mode, apply } = useDemo();
  const [csv, setCsv] = useState("name,contact,service,source\n");
  const [preview, setPreview] = useState<ReturnType<typeof previewCsv> | null>(null);
  const [contact, setContact] = useState("");
  const [reason, setReason] = useState("");
  const [secret, setSecret] = useState("");
  const [signature, setSignature] = useState("");
  const [body, setBody] = useState('{"id":"evt-1"}');
  const [webhookNote, setWebhookNote] = useState("");
  if (!ready || !state) return <p role="status">Loading your workspace.</p>;
  const formPath = state.publicFormId ? `/f/${state.publicFormId}` : "";
  const embed = formPath ? inquiryEmbedMarkup("https://activleadhq.com", formPath) : null;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tools</h1>
          <p>Import, suppress, and check a webhook. Nothing here sends a message.</p>
        </div>
        <span className="badge">{mode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      <section className="panel">
        <h2>CSV import</h2>
        <p className="muted">Preview first. Invalid rows and duplicates are reported and are not written.</p>
        <textarea aria-label="CSV" value={csv} onChange={(event) => setCsv(event.target.value)} rows={6} />
        <div className="row">
          <button type="button" className="btn" onClick={() => setPreview(previewCsv(csv, state.leads))}>Preview</button>
          <button type="button" className="btn btn-primary" disabled={!preview || preview.accepted.length === 0} onClick={() => {
            if (!preview) return;
            const ownerId = state.members[0]?.id ?? "";
            for (const row of preview.accepted) {
              void apply({
                type: "add-lead",
                input: { name: row.name, contact: row.contact, service: row.service, source: row.source, description: "", ownerId, dueLocal: "2027-06-15T10:00", overrideHours: true },
              });
            }
          }}>Commit accepted rows</button>
        </div>
        {preview ? (
          <>
            <p>{preview.accepted.length} accepted. {preview.rejected.length} rejected.</p>
            <ul>{preview.rejected.map((row) => <li key={`${row.line}-${row.message}`}>Line {row.line}: {row.message}</li>)}</ul>
          </>
        ) : null}
      </section>
      <section className="panel">
        <h2>Form address</h2>
        {mode === "remote" && state.formConfigured && formPath ? <FormCode path={formPath} /> : null}
        {mode === "remote" && state.formConfigured && !formPath ? <p>This business has no form address yet.</p> : null}
        {mode === "remote" && !state.formConfigured ? <p>Mark the form as configured before sharing a code.</p> : null}
        {mode !== "remote" ? <p>This demo does not publish a scannable form.</p> : null}
        {formPath && mode !== "remote" ? <p><strong>{formPath}</strong></p> : null}
        {embed ? <p className="muted">The embed stays limited to this form path.</p> : null}
      </section>
      <section className="panel">
        <h2>Suppression</h2>
        <div className="field"><label htmlFor="suppress-contact">Contact</label>
          <input id="suppress-contact" value={contact} onChange={(event) => setContact(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="suppress-reason">Reason</label>
          <input id="suppress-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
        </div>
        <button type="button" className="btn" onClick={() => { void apply({ type: "suppress-contact", contact, reason }); }}>Suppress</button>
        <ul>{state.suppressions.map((row) => <li key={row.contactKey}>{row.contactKey}: {row.reason}</li>)}</ul>
      </section>
      <section className="panel">
        <h2>Webhook check</h2>
        <p className="muted">The secret stays in this form. It is not stored in the demo.</p>
        <textarea aria-label="Webhook body" value={body} onChange={(event) => setBody(event.target.value)} rows={3} />
        <div className="field"><label htmlFor="hook-secret">Secret</label>
          <input id="hook-secret" value={secret} onChange={(event) => setSecret(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="hook-signature">Signature</label>
          <input id="hook-signature" value={signature} onChange={(event) => setSignature(event.target.value)} />
        </div>
        <button type="button" className="btn" onClick={() => {
          void verifyWebhook({ body, signature, secret, nowSeconds: Math.floor(Date.now() / 1000), seenEventIds: [] }).then((result) => {
            setWebhookNote(result.ok ? `Accepted ${result.eventId}.` : result.message);
          });
        }}>Check signature</button>
        {webhookNote ? <p>{webhookNote}</p> : null}
      </section>
      <CapturePanels />
      <ScorePanel />
      <EstimatePanel />
      <DiscoveryPanel />
      <p className="muted">Sources: {SOURCES.join(", ")}. Push copy, when enabled: {state.pushOptIn ? pushCopy() : "Off."} Blank score: {scoreInquiry(EMPTY_SCORE).missing.join(", ")}.</p>
    </>
  );
}

function ScorePanel() {
  const { state, apply } = useDemo();
  const [leadId, setLeadId] = useState(state?.leads[0]?.id ?? "");
  const [evidence, setEvidence] = useState<ScoreEvidence>({ ...EMPTY_SCORE });
  if (!state) return null;
  const lead = state.leads.find((item) => item.id === leadId);
  const score = scoreInquiry(evidence);
  return (
    <section className="panel">
      <h2>Score</h2>
      <p className="muted">Missing factors stay blank. Saving a score does not disqualify the inquiry.</p>
      <select aria-label="Inquiry to score" value={leadId} onChange={(event) => setLeadId(event.target.value)}>
        {state.leads.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {(["service", "budget", "need", "authority", "urgency", "engagement"] as const).map((key) => (
        <div className="field" key={key}><label htmlFor={`score-${key}`}>{key}</label>
          <input id={`score-${key}`} value={evidence[key] ?? ""} onChange={(event) => {
            const raw = event.target.value.trim();
            setEvidence({ ...evidence, [key]: raw === "" ? null : Number(raw) });
          }} />
        </div>
      ))}
      <p>Total of entered factors: {score.total}. Missing: {score.missing.join(", ") || "none"}.</p>
      <button type="button" className="btn" disabled={!lead} onClick={() => {
        if (!lead) return;
        void apply({ type: "set-score", leadId: lead.id, expectedVersion: lead.version, evidence });
      }}>Save score</button>
    </section>
  );
}

function EstimatePanel() {
  const { state, apply } = useDemo();
  const [leadId, setLeadId] = useState(state?.leads[0]?.id ?? "");
  const [labor, setLabor] = useState("0");
  const [materials, setMaterials] = useState("0");
  const [note, setNote] = useState("");
  if (!state) return null;
  const laborMinor = Math.round(Number(labor) * 100);
  const materialsMinor = Math.round(Number(materials) * 100);
  const total = quoteTotal(Number.isFinite(laborMinor) ? laborMinor : -1, Number.isFinite(materialsMinor) ? materialsMinor : -1);
  return (
    <section className="panel">
      <h2>Estimate</h2>
      <p className="muted">This worksheet does not change the inquiry amount until you edit that amount yourself.</p>
      <select aria-label="Inquiry to estimate" value={leadId} onChange={(event) => setLeadId(event.target.value)}>
        {state.leads.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <div className="field"><label htmlFor="estimate-labor">Labor dollars</label><input id="estimate-labor" value={labor} onChange={(event) => setLabor(event.target.value)} /></div>
      <div className="field"><label htmlFor="estimate-materials">Materials dollars</label><input id="estimate-materials" value={materials} onChange={(event) => setMaterials(event.target.value)} /></div>
      <div className="field"><label htmlFor="estimate-note">Note</label><input id="estimate-note" value={note} onChange={(event) => setNote(event.target.value)} /></div>
      <p>{total.ok ? `Worksheet total ${total.totalMinor / 100}` : total.message}</p>
      <button type="button" className="btn" onClick={() => { void apply({ type: "save-estimate", leadId, laborMinor, materialsMinor, note }); }}>Save worksheet</button>
    </section>
  );
}

function DiscoveryPanel() {
  const { state, apply } = useDemo();
  const [projectId, setProjectId] = useState("");
  const [eventType, setEventType] = useState("requested");
  const [summary, setSummary] = useState("");
  const [signed, setSigned] = useState(false);
  const [message, setMessage] = useState("");
  if (!state) return null;
  return (
    <section className="panel">
      <h2>Discovery</h2>
      <p className="muted">An acknowledgment is not a signed scope. Only a real signature can be saved as scope signed.</p>
      <div className="field"><label htmlFor="discovery-project">External project id</label><input id="discovery-project" value={projectId} onChange={(event) => setProjectId(event.target.value)} /></div>
      <div className="field"><label htmlFor="discovery-type">Event</label>
        <select id="discovery-type" value={eventType} onChange={(event) => setEventType(event.target.value)}>
          <option value="requested">requested</option>
          <option value="submitted">submitted</option>
          <option value="updated">updated</option>
          <option value="scope_signed">scope signed</option>
          <option value="acknowledged">acknowledged</option>
        </select>
      </div>
      <div className="field"><label htmlFor="discovery-summary">Summary</label><input id="discovery-summary" value={summary} onChange={(event) => setSummary(event.target.value)} /></div>
      <label><input type="checkbox" checked={signed} onChange={(event) => setSigned(event.target.checked)} /> A signature exists</label>
      <button type="button" className="btn" onClick={() => {
        const checked = discoveryEvent({ eventType, externalProjectId: projectId, summary, signed });
        if (!checked.ok) {
          setMessage(checked.message);
          return;
        }
        void apply({ type: "record-discovery", externalProjectId: projectId, eventType, summary, signed });
        setMessage("Discovery summary saved.");
      }}>Save discovery summary</button>
      {message ? <p>{message}</p> : null}
      <ul>{state.discoveries.map((row) => <li key={row.id}>{row.externalProjectId}: {row.eventType}</li>)}</ul>
    </section>
  );
}
