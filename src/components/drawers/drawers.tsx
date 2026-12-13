"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { allowsEstimate, defaultPurpose, generateDraft } from "@/domain/draft";
import type { DraftChannel, DraftLength, DraftPurpose, DraftTone } from "@/domain/draft";
import { memberName } from "@/domain/fixtures";
import type { ContactInput, LeadInput } from "@/domain/reduce";
import { formatWhen, isOutsideBusinessHours, nextWorkingSlot, parseHourMinute, toDateTimeLocalValue, zonedWallTimeToUtc } from "@/domain/time";
import type { ContactMethod, Lead, Qualification, Stage } from "@/domain/types";
import { METHODS, QUALIFICATIONS, SOURCES, STAGES, outcomesFor } from "@/domain/types";
import { inquiryEmbedMarkup } from "@/domain/embed";
import { OFFLINE_CONTACT_KEY } from "@/domain/remaining";
import { FormCode } from "@/components/tools/form-qr";
import { PALETTE_TOKENS } from "@/domain/palette";
import { useDemo } from "@/state/demo-store";

export type DrawerRequest =
  | { type: "add" | "profile" | "hours" | "form" }
  | { type: "edit" | "contact" | "draft" | "reschedule" | "history" | "reassign" | "reopen" | "pipeline"; leadId: string }
  | { type: "terminal"; leadId: string; action: "won" | "lost" | "closed" };

const DrawerContext = createContext<(request: DrawerRequest | null) => void>(() => undefined);

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<DrawerRequest | null>(null);
  return (
    <DrawerContext.Provider value={setRequest}>
      {children}
      <DrawerHost request={request} />
    </DrawerContext.Provider>
  );
}

export function useOpenDrawer(): (request: DrawerRequest | null) => void {
  return useContext(DrawerContext);
}

function DrawerHost({ request }: { request: DrawerRequest | null }) {
  const open = useOpenDrawer();
  const { state } = useDemo();
  if (!request || !state) return null;
  const lead = "leadId" in request ? state.leads.find((item) => item.id === request.leadId) : undefined;
  const close = () => open(null);
  if ("leadId" in request && !lead) {
    return <DrawerFrame title="Customer unavailable" onClose={close}><p>That customer is not in this demo.</p></DrawerFrame>;
  }
  switch (request.type) {
    case "add":
      return <LeadFormDrawer mode="add" onClose={close} />;
    case "edit":
      return lead ? <LeadFormDrawer key={lead.id} mode="edit" lead={lead} onClose={close} /> : null;
    case "contact":
      return lead ? <ContactDrawer key={lead.id} lead={lead} onClose={close} /> : null;
    case "draft":
      return lead ? <DraftDrawer key={lead.id} lead={lead} onClose={close} /> : null;
    case "reschedule":
    case "reopen":
      return lead ? <ScheduleDrawer key={`${request.type}-${lead.id}`} lead={lead} mode={request.type} onClose={close} /> : null;
    case "history":
      return lead ? <HistoryDrawer key={lead.id} lead={lead} onClose={close} /> : null;
    case "reassign":
      return lead ? <ReassignDrawer key={lead.id} lead={lead} onClose={close} /> : null;
    case "terminal":
      return lead ? <TerminalDrawer key={`${request.action}-${lead.id}`} lead={lead} action={request.action} onClose={close} /> : null;
    case "pipeline":
      return lead ? <PipelineDrawer key={lead.id} lead={lead} onClose={close} /> : null;
    case "profile":
      return <ProfileDrawer onClose={close} />;
    case "hours":
      return <HoursDrawer onClose={close} />;
    case "form":
      return <FormDrawer onClose={close} />;
    default:
      return null;
  }
}

function DrawerFrame({
  title,
  subtitle,
  onClose,
  children,
  footer,
  onSubmit,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onSubmit?: () => void | Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const requestClose = (event: Event) => {
      event.preventDefault();
      closeRef.current();
    };
    const onBackdrop = (event: Event) => {
      if (event.target === dialog) closeRef.current();
    };
    dialog.addEventListener("cancel", requestClose);
    dialog.addEventListener("click", onBackdrop);
    return () => {
      dialog.removeEventListener("cancel", requestClose);
      dialog.removeEventListener("click", onBackdrop);
      if (dialog.open) dialog.close();
      previous?.focus();
    };
  }, []);

  return (
    <dialog ref={ref} className="drawer" aria-labelledby={titleId}>
      <form
        className="drawer-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit?.();
        }}
      >
        <div className="drawer-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle ? <p className="muted">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer ? <div className="drawer-foot">{footer}</div> : null}
      </form>
    </dialog>
  );
}

function useCloseGuard(dirty: boolean, close: () => void): () => void {
  return () => {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    close();
  };
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function LeadFormDrawer({ mode, lead, onClose }: { mode: "add" | "edit"; lead?: Lead; onClose: () => void }) {
  const { state, apply } = useDemo();
  const suggested = state ? toDateTimeLocalValue(nextWorkingSlot(new Date(), state.timezone), state.timezone) : "";
  const [name, setName] = useState(lead?.name ?? "");
  const [contact, setContact] = useState(lead?.contact ?? "");
  const [service, setService] = useState(lead?.service ?? "");
  const [source, setSource] = useState(lead?.source ?? "Manual entry");
  const [description, setDescription] = useState(lead?.description ?? "");
  const [ownerId, setOwnerId] = useState(lead?.ownerId ?? state?.members.find((member) => member.role === "Owner")?.id ?? "");
  const [dueLocal, setDueLocal] = useState(lead?.dueAt && state ? toDateTimeLocalValue(lead.dueAt, state.timezone) : suggested);
  const [overrideHours, setOverrideHours] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const requestClose = useCloseGuard(dirty, onClose);
  if (!state) return null;
  const terminal = lead ? lead.lifecycle === "Won" || lead.lifecycle === "Lost" || lead.lifecycle === "Closed" : false;
  const mark = () => setDirty(true);

  async function save() {
    if (!state) return;
    const input: LeadInput = { name, contact, service, source, description, ownerId, dueLocal, overrideHours };
    if (mode === "add" && state.offlineCapture && typeof navigator !== "undefined" && !navigator.onLine) {
      const raw = window.localStorage.getItem("activlead-offline-queue");
      const items = raw ? JSON.parse(raw) as unknown[] : [];
      items.push({
        idempotencyKey: crypto.randomUUID(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        name, contact, service, source,
      });
      window.localStorage.setItem("activlead-offline-queue", JSON.stringify(items));
      onClose();
      return;
    }
    const result = mode === "add" || !lead
      ? await apply({ type: "add-lead", input })
      : await apply({ type: "edit-lead", leadId: lead.id, expectedVersion: lead.version, input });
    if (!result.ok) setError(result.message);
    else onClose();
  }

  return (
    <DrawerFrame
      title={mode === "add" ? "Add Lead" : "Edit customer"}
      subtitle={mode === "add" ? "A potential customer" : lead?.name}
      onClose={requestClose}
      onSubmit={save}
      footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">{mode === "add" ? "Save lead" : "Save changes"}</button></>}
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <Field id="lead-name" label="Customer name"><input id="lead-name" value={name} onChange={(event) => { setName(event.target.value); mark(); }} /></Field>
      <Field id="lead-contact" label="Phone or email"><input id="lead-contact" value={contact} autoComplete="off" onChange={(event) => { setContact(event.target.value); mark(); }} /></Field>
      <Field id="lead-service" label="Service"><input id="lead-service" value={service} onChange={(event) => { setService(event.target.value); mark(); }} /></Field>
      <Field id="lead-source" label="Source">
        <select id="lead-source" value={source} onChange={(event) => { setSource(event.target.value); mark(); }}>
          {SOURCES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </Field>
      <Field id="lead-owner" label="Owner">
        <select id="lead-owner" value={ownerId} onChange={(event) => { setOwnerId(event.target.value); mark(); }}>
          {state.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
        </select>
      </Field>
      {terminal ? <p className="muted">Reopen this inquiry to change the follow-up time.</p> : (
        <>
          <Field id="lead-due" label="Follow-up (Orlando time)"><input id="lead-due" type="datetime-local" value={dueLocal} onChange={(event) => { setDueLocal(event.target.value); mark(); }} /></Field>
          <label className="row"><input type="checkbox" checked={overrideHours} onChange={(event) => { setOverrideHours(event.target.checked); mark(); }} /> Schedule outside business hours</label>
        </>
      )}
      <Field id="lead-note" label="Note (optional)"><textarea id="lead-note" value={description} onChange={(event) => { setDescription(event.target.value); mark(); }} /></Field>
    </DrawerFrame>
  );
}

function ContactDrawer({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { state, apply, notify } = useDemo();
  const [method, setMethod] = useState<ContactMethod>("Phone");
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [next, setNext] = useState<ContactInput["next"]>("schedule");
  const [dueLocal, setDueLocal] = useState(state ? toDateTimeLocalValue(nextWorkingSlot(new Date(), state.timezone), state.timezone) : "");
  const [overrideHours, setOverrideHours] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [version] = useState(lead.version);
  const requestClose = useCloseGuard(dirty, onClose);
  if (!state) return null;
  const outside = isOutside(state.timezone, state.hoursStart, state.hoursEnd, dueLocal);

  async function save() {
    if (!state) return;
    if (state.offlineCapture && typeof navigator !== "undefined" && !navigator.onLine) {
      if (next !== "schedule") {
        setError("Marking won, lost, or closed needs a connection.");
        return;
      }
      if (!outcome) {
        setError("Choose what happened.");
        return;
      }
      const raw = window.localStorage.getItem(OFFLINE_CONTACT_KEY);
      const items = raw ? JSON.parse(raw) as unknown[] : [];
      items.push({
        idempotencyKey: crypto.randomUUID(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        leadId: lead.id,
        expectedVersion: version,
        method,
        outcome,
        notes,
        dueLocal,
        overrideHours,
      });
      window.localStorage.setItem(OFFLINE_CONTACT_KEY, JSON.stringify(items));
      notify("Contact saved on this device. It will sync when you reconnect.");
      onClose();
      return;
    }
    const result = await apply({
      type: "record-contact",
      leadId: lead.id,
      expectedVersion: version,
      input: { method, outcome, notes, next, dueLocal, overrideHours, amount, reason },
    });
    if (!result.ok) setError(result.message);
    else onClose();
  }

  return (
    <DrawerFrame
      title="Record Contact"
      subtitle={lead.name}
      onClose={requestClose}
      onSubmit={save}
      footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save Contact</button></>}
    >
      <p>Record what actually happened with {lead.name}.</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <Field id="method" label="Contact method">
        <select id="method" value={method} onChange={(event) => { setMethod(event.target.value as ContactMethod); setOutcome(""); setDirty(true); }}>
          {METHODS.map((item) => <option key={item}>{item}</option>)}
        </select>
      </Field>
      <Field id="outcome" label="What happened?">
        <select id="outcome" value={outcome} onChange={(event) => { setOutcome(event.target.value); setDirty(true); }}>
          <option value="">Choose outcome</option>
          {outcomesFor(method).map((item) => <option key={item}>{item}</option>)}
        </select>
      </Field>
      <details>
        <summary>Add contact notes (optional)</summary>
        <Field id="notes" label="Notes"><textarea id="notes" value={notes} onChange={(event) => { setNotes(event.target.value); setDirty(true); }} /></Field>
      </details>
      <Field id="next" label="What happens next?">
        <select id="next" value={next} onChange={(event) => { setNext(event.target.value as ContactInput["next"]); setDirty(true); }}>
          <option value="schedule">Schedule follow-up</option>
          <option value="won">Mark as won</option>
          <option value="lost">Mark as lost</option>
          <option value="closed">Close inquiry</option>
        </select>
      </Field>
      {next === "schedule" ? (
        <>
          <Field id="due" label="Follow-up date and time (Orlando)"><input id="due" type="datetime-local" value={dueLocal} onChange={(event) => { setDueLocal(event.target.value); setDirty(true); }} /></Field>
          {outside ? <label className="row"><input type="checkbox" checked={overrideHours} onChange={(event) => { setOverrideHours(event.target.checked); setDirty(true); }} /> This is outside business hours. Schedule it anyway.</label> : null}
        </>
      ) : null}
      {next === "won" ? <Field id="amount" label="Recorded job value (optional USD)"><input id="amount" inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setDirty(true); }} /></Field> : null}
      {next === "lost" || next === "closed" ? <Field id="reason" label="Reason (optional)"><input id="reason" value={reason} onChange={(event) => { setReason(event.target.value); setDirty(true); }} /></Field> : null}
    </DrawerFrame>
  );
}

function DraftDrawer({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { state, notify, mode } = useDemo();
  const open = useOpenDrawer();
  const [channel, setChannel] = useState<DraftChannel>("text");
  const [purpose, setPurpose] = useState<DraftPurpose>(defaultPurpose(lead.lifecycle, lead.service));
  const [tone, setTone] = useState<DraftTone>("professional");
  const [length, setLength] = useState<DraftLength>("concise");
  useEffect(() => {
    if (mode !== "remote") return;
    void fetch("/api/settings/ai", { headers: { "x-activlead-request": "1" } }).then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { tone?: string; length?: string };
      if (body.tone === "professional" || body.tone === "friendly" || body.tone === "direct") setTone(body.tone);
      if (body.length === "concise" || body.length === "detailed") setLength(body.length);
    });
  }, [mode]);
  const [instructions, setInstructions] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [generated, setGenerated] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const dirty = body !== generated && body !== "";
  const requestClose = useCloseGuard(dirty, onClose);
  if (!state) return null;
  const estimate = allowsEstimate(lead.service);

  function applyTemplate(message: string) {
    const result = generateDraft({
      businessName: state?.businessName ?? "",
      service: lead.service,
      channel,
      purpose,
      tone,
      length,
      allowEstimate: estimate,
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setError("");
    setBody(result.draft.body);
    setSubject(result.draft.subject);
    setGenerated(result.draft.body);
    setNotice(message);
    setCopied(false);
  }

  async function generate() {
    if (dirty && !window.confirm("Replace the current draft?")) return;
    if (mode !== "remote") {
      applyTemplate("");
      return;
    }
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "content-type": "application/json", "x-activlead-request": "1" },
        body: JSON.stringify({ leadId: lead.id, channel, purpose, tone, length, instructions }),
      });
      const payload = (await response.json()) as { subject?: string; body?: string; notice?: string; message?: string };
      if (!response.ok) {
        applyTemplate(payload.message ?? "The template is shown instead.");
        return;
      }
      setBody(payload.body ?? "");
      setSubject(payload.subject ?? "");
      setGenerated(payload.body ?? "");
      setNotice(payload.notice ?? "");
      setCopied(false);
    } finally {
      setWorking(false);
    }
  }

  async function copy() {
    const text = channel === "email" ? `Subject: ${subject}\n\n${body}` : body;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify("Message copied. ActivLead HQ did not send it.");
      if (mode === "remote") {
        void fetch("/api/ai/copied", { method: "POST", headers: { "x-activlead-request": "1" } });
      }
    } catch {
      areaRef.current?.select();
      setCopied(false);
      notify("Copy was blocked. The message is selected so you can copy it manually.", "error");
    }
  }

  return (
    <DrawerFrame
      title="Draft Reply"
      subtitle={lead.name}
      onClose={requestClose}
      footer={
        <>
          <button type="button" className="btn" onClick={requestClose}>Cancel</button>
          <button type="button" className="btn" disabled={working} onClick={() => { void generate(); }}>{working ? "Writing draft" : "Generate draft"}</button>
          <button type="button" className="btn btn-primary" disabled={!body} onClick={() => void copy()}>Copy message</button>
          {copied ? <button type="button" className="btn" onClick={() => open({ type: "contact", leadId: lead.id })}>Record Contact</button> : null}
        </>
      }
    >
      <p className="drawer-note">{mode === "remote"
        ? `Create a message for ${lead.name}. A saved account uses the reviewed template until an external model is named. Copying does not send it.`
        : `Create a message for ${lead.name}. Replies use templates on this computer, not a live AI service.`}</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <Field id="channel" label="Communication channel">
        <select id="channel" value={channel} onChange={(event) => setChannel(event.target.value as DraftChannel)}>
          <option value="text">Text message</option>
          <option value="email">Email</option>
        </select>
      </Field>
      <Field id="purpose" label="Message purpose">
        <select id="purpose" value={purpose} onChange={(event) => setPurpose(event.target.value as DraftPurpose)}>
          <option value="follow-up">Follow up with a customer</option>
          <option value="initial">Respond to a new inquiry</option>
          {estimate ? <option value="estimate">Follow up on an estimate</option> : null}
          <option value="final">Send a final follow-up</option>
        </select>
      </Field>
      <details>
        <summary>Customize message</summary>
        <Field id="tone" label="Tone">
          <select id="tone" value={tone} onChange={(event) => setTone(event.target.value as DraftTone)}>
            <option value="professional">Professional</option>
            <option value="friendly">Friendly</option>
            <option value="direct">Direct</option>
          </select>
        </Field>
        <Field id="length" label="Length">
          <select id="length" value={length} onChange={(event) => setLength(event.target.value as DraftLength)}>
            <option value="concise">Concise</option>
            <option value="detailed">Detailed</option>
          </select>
        </Field>
        {mode === "remote" ? (
          <Field id="instructions" label="Optional instructions">
            <textarea id="instructions" value={instructions} maxLength={500} onChange={(event) => setInstructions(event.target.value)} />
          </Field>
        ) : null}
        <p className="muted">{mode === "remote"
          ? "Instructions are untrusted. They cannot add a price, discount, guarantee, or appointment."
          : "Additional instructions stay out of the template. Edit the message yourself. This demo will not add prices, discounts, or appointment times."}</p>
      </details>
      {notice ? <p className="drawer-note" role="status">{notice}</p> : null}
      {channel === "email" ? <Field id="subject" label="Subject"><input id="subject" value={subject} onChange={(event) => setSubject(event.target.value)} /></Field> : null}
      <Field id="draft-body" label="Your message">
        <textarea id="draft-body" ref={areaRef} value={body} onChange={(event) => { setBody(event.target.value); setCopied(false); }} />
      </Field>
      <p className="drawer-note">{body.length} characters. Review the message before you send it yourself. Copying does not record a contact.</p>
    </DrawerFrame>
  );
}

function ScheduleDrawer({ lead, mode, onClose }: { lead: Lead; mode: "reschedule" | "reopen"; onClose: () => void }) {
  const { state, apply } = useDemo();
  const [dueLocal, setDueLocal] = useState(state ? toDateTimeLocalValue(nextWorkingSlot(new Date(), state.timezone), state.timezone) : "");
  const [overrideHours, setOverrideHours] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [version] = useState(lead.version);
  const requestClose = useCloseGuard(dirty, onClose);
  if (!state) return null;

  async function save() {
    const input = { dueLocal, overrideHours };
    const result = mode === "reopen"
      ? await apply({ type: "reopen", leadId: lead.id, expectedVersion: version, input })
      : await apply({ type: "reschedule", leadId: lead.id, expectedVersion: version, input });
    if (!result.ok) setError(result.message);
    else onClose();
  }

  return (
    <DrawerFrame
      title={mode === "reopen" ? "Reopen inquiry" : "Reschedule"}
      subtitle={lead.name}
      onClose={requestClose}
      onSubmit={save}
      footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save follow-up</button></>}
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <p className="muted">Times use Orlando hours ({state.timezone}). Saving replaces the current follow-up.</p>
      <Field id="reschedule-due" label="Follow-up date and time (Orlando)"><input id="reschedule-due" type="datetime-local" value={dueLocal} onChange={(event) => { setDueLocal(event.target.value); setDirty(true); }} /></Field>
      <label className="row"><input type="checkbox" checked={overrideHours} onChange={(event) => { setOverrideHours(event.target.checked); setDirty(true); }} /> Schedule outside business hours</label>
    </DrawerFrame>
  );
}

function HistoryDrawer({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { state } = useDemo();
  const [page, setPage] = useState(0);
  const events = [...lead.events].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.id.localeCompare(a.id)));
  const pageSize = 20;
  const slice = events.slice(page * pageSize, page * pageSize + pageSize);
  return (
    <DrawerFrame title="Full history" subtitle={lead.name} onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <ol className="activity">
        {slice.map((event) => (
          <li key={event.id}>
            <span>{event.text}{event.notes ? ` — ${event.notes}` : ""}<small>{state ? formatWhen(event.at, state.timezone) : event.at}</small></span>
          </li>
        ))}
      </ol>
      {events.length > pageSize ? (
        <div className="row">
          <button type="button" className="btn" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <button type="button" className="btn" disabled={(page + 1) * pageSize >= events.length} onClick={() => setPage((value) => value + 1)}>Next</button>
        </div>
      ) : null}
    </DrawerFrame>
  );
}

function ReassignDrawer({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { state, apply } = useDemo();
  const [ownerId, setOwnerId] = useState(lead.ownerId);
  const [error, setError] = useState("");
  const [version] = useState(lead.version);
  if (!state) return null;
  return (
    <DrawerFrame
      title="Reassign"
      subtitle={lead.name}
      onClose={onClose}
      onSubmit={async () => {
        const result = await apply({ type: "reassign", leadId: lead.id, expectedVersion: version, ownerId });
        if (!result.ok) setError(result.message);
        else onClose();
      }}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" type="submit">Save owner</button></>}
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <Field id="reassign-owner" label="Owner">
        <select id="reassign-owner" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
          {state.members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}
        </select>
      </Field>
      <p className="muted">Current owner: {memberName(state, lead.ownerId)}</p>
    </DrawerFrame>
  );
}

function TerminalDrawer({ lead, action, onClose }: { lead: Lead; action: "won" | "lost" | "closed"; onClose: () => void }) {
  const { apply } = useDemo();
  const [confirmed, setConfirmed] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [version] = useState(lead.version);
  const requestClose = useCloseGuard(dirty, onClose);
  const label = action === "won" ? "won" : action === "lost" ? "lost" : "closed";
  return (
    <DrawerFrame
      title={`Mark ${label}`}
      subtitle={lead.name}
      onClose={requestClose}
      onSubmit={async () => {
        const result = await apply({ type: "set-terminal", leadId: lead.id, expectedVersion: version, input: { action, amount, reason, confirmed } });
        if (!result.ok) setError(result.message);
        else onClose();
      }}
      footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save outcome</button></>}
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <p>This clears the open follow-up. It does not send a message.</p>
      <label className="row"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setDirty(true); }} /> I am marking this inquiry {label}.</label>
      {action === "won" ? <Field id="won-amount" label="Recorded job value (optional USD)"><input id="won-amount" inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setDirty(true); }} /></Field> : null}
      {action !== "won" ? <Field id="terminal-reason" label="Reason (optional)"><input id="terminal-reason" value={reason} onChange={(event) => { setReason(event.target.value); setDirty(true); }} /></Field> : null}
    </DrawerFrame>
  );
}

function ProfileDrawer({ onClose }: { onClose: () => void }) {
  const { state, apply } = useDemo();
  const [name, setName] = useState(state?.businessName ?? "");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const requestClose = useCloseGuard(dirty, onClose);
  return (
    <DrawerFrame title="Business profile" onClose={requestClose} onSubmit={async () => {
      const result = await apply({ type: "save-profile", businessName: name });
      if (!result.ok) setError(result.message);
      else onClose();
    }} footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save profile</button></>}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <Field id="business-name" label="Business name"><input id="business-name" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} /></Field>
    </DrawerFrame>
  );
}

function HoursDrawer({ onClose }: { onClose: () => void }) {
  const { state, apply } = useDemo();
  const [start, setStart] = useState(state?.hoursStart ?? "09:00");
  const [end, setEnd] = useState(state?.hoursEnd ?? "17:00");
  const [target, setTarget] = useState(String(state?.responseTargetMinutes ?? 30));
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const requestClose = useCloseGuard(dirty, onClose);
  return (
    <DrawerFrame title="Business hours" subtitle="Weekdays in Orlando" onClose={requestClose} onSubmit={async () => {
      const result = await apply({ type: "save-hours", start, end, responseTargetMinutes: Number(target) });
      if (!result.ok) setError(result.message);
      else onClose();
    }} footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save hours</button></>}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <p className="muted">Timezone: America/New_York. Saving does not move follow-ups that are already scheduled.</p>
      <Field id="hours-start" label="Opens"><input id="hours-start" type="time" value={start} onChange={(event) => { setStart(event.target.value); setDirty(true); }} /></Field>
      <Field id="hours-end" label="Closes"><input id="hours-end" type="time" value={end} onChange={(event) => { setEnd(event.target.value); setDirty(true); }} /></Field>
      <Field id="response-target" label="Response target (minutes)"><input id="response-target" inputMode="numeric" value={target} onChange={(event) => { setTarget(event.target.value); setDirty(true); }} /></Field>
    </DrawerFrame>
  );
}

function FormDrawer({ onClose }: { onClose: () => void }) {
  const { state, apply, mode, notify } = useDemo();
  const [configured, setConfigured] = useState(state?.formConfigured ?? false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const snippetRef = useRef<HTMLTextAreaElement>(null);
  const requestClose = useCloseGuard(dirty, onClose);
  const address = state?.publicFormId ? `/f/${state.publicFormId}` : "";
  const snippet = origin && address ? inquiryEmbedMarkup(origin, address) : null;
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function copyEmbed() {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      notify("Embed code copied. Paste it on the business website.");
    } catch {
      snippetRef.current?.focus();
      snippetRef.current?.select();
      notify("Copy was blocked. The embed code is selected so you can copy it manually.", "error");
    }
  }

  return (
    <DrawerFrame title="Lead capture form" onClose={requestClose} onSubmit={async () => {
      const result = await apply({ type: "save-form", configured });
      if (!result.ok) setError(result.message);
      else onClose();
    }} footer={<><button type="button" className="btn" onClick={requestClose}>Cancel</button><button className="btn btn-primary" type="submit">Save form status</button></>}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {mode === "remote" ? (
        <>
          <p>Saving marks this form as ready. It accepts an inquiry into this business and does not send email or text.</p>
          {configured && address ? <FormCode path={address} /> : <p className="muted">Save the form as configured to show its address.</p>}
          {configured && snippet ? (
            <div className="field">
              <label htmlFor="form-embed">Embed code</label>
              <textarea id="form-embed" ref={snippetRef} readOnly value={snippet} />
              <button type="button" className="btn" onClick={() => { void copyEmbed(); }}>Copy embed code</button>
            </div>
          ) : null}
        </>
      ) : (
        <p>This demo does not publish a public form or accept inquiries from the internet.</p>
      )}
      <label className="row"><input type="checkbox" checked={configured} onChange={(event) => { setConfigured(event.target.checked); setDirty(true); }} /> {mode === "remote" ? "Accept inquiries from this form" : "Mark the capture form as configured for this demo"}</label>
    </DrawerFrame>
  );
}

function PipelineDrawer({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { apply } = useDemo();
  const [qualification, setQualification] = useState<Qualification>(lead.qualification);
  const [stage, setStage] = useState<Stage | "">(lead.stage ?? "");
  const [value, setValue] = useState(lead.opportunityValueMinor === null ? "" : (lead.opportunityValueMinor / 100).toFixed(2));
  const [reason, setReason] = useState(lead.stageReason);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    const result = await apply({
      type: "set-pipeline",
      leadId: lead.id,
      expectedVersion: lead.version,
      input: { qualification, stage, value, reason },
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onClose();
  }

  return (
    <DrawerFrame
      title="Qualification and stage"
      subtitle={lead.name}
      onClose={onClose}
      onSubmit={() => { void save(); }}
      footer={<button type="submit" className="btn btn-primary">Save</button>}
    >
      {error ? <p className="alert" role="alert">{error}</p> : null}
      <div className="field">
        <label htmlFor="pipe-qualification">Qualification</label>
        <select id="pipe-qualification" value={qualification} onChange={(event) => setQualification(event.target.value as Qualification)}>
          {QUALIFICATIONS.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pipe-stage">Sales stage</label>
        <select id="pipe-stage" value={stage} onChange={(event) => setStage(event.target.value as Stage | "")}>
          <option value="">Not in the pipeline</option>
          {STAGES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pipe-value">Opportunity value</label>
        <input id="pipe-value" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pipe-reason">Reason</label>
        <textarea id="pipe-reason" value={reason} onChange={(event) => setReason(event.target.value)} />
      </div>
      <p className="muted">Disqualified and Lost need a reason. Won and Lost close the inquiry and clear the open follow-up.</p>
    </DrawerFrame>
  );
}

function isOutside(timeZone: string, start: string, end: string, dueLocal: string): boolean {
  const parsed = zonedWallTimeToUtc(dueLocal, timeZone);
  const startMin = parseHourMinute(start);
  const endMin = parseHourMinute(end);
  if (!parsed.ok || startMin === null || endMin === null) return false;
  return isOutsideBusinessHours(parsed.iso, timeZone, Math.floor(startMin / 60), Math.floor(endMin / 60));
}

export const paletteChoices = PALETTE_TOKENS;
