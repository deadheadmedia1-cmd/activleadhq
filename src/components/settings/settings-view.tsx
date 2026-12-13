"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PALETTE_TOKENS } from "@/domain/palette";
import type { PaletteId } from "@/domain/types";
import { useOpenDrawer } from "@/components/drawers/drawers";
import { useDemo } from "@/state/demo-store";

export function SettingsView() {
  const { state, ready, preview, setPreview, apply, mode, basePath, viewer } = useDemo();
  const openDrawer = useOpenDrawer();
  const router = useRouter();
  const [label, setLabel] = useState("");
  useEffect(() => () => setPreview(null), [setPreview]);
  useEffect(() => {
    if (state) setLabel(state.publicLabel);
  }, [state]);
  if (!ready || !state) return <p role="status">{mode === "remote" ? "Loading your workspace." : "Loading the local demo."}</p>;
  const selected = preview ?? state.palette;
  const owner = mode === "local" || viewer?.role === "Owner";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Manage your workspace and preferences.</p>
        </div>
        <span className="badge">{mode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      <section className="panel">
        <h2>Getting started</h2>
        <p className="muted">Resume your onboarding checklist whenever you need it. Setup does not include payment.</p>
        <button type="button" className="btn" onClick={() => { void apply({ type: "resume-onboarding" }); router.push(basePath); }}>Resume onboarding</button>
      </section>
      <section className="panel">
        <h2>Business settings</h2>
        {owner ? null : <p>Only an owner can change the business, the form, or the team.</p>}
        <div className="row">
          <button type="button" className="btn" disabled={!owner} onClick={() => openDrawer({ type: "profile" })}>Business profile</button>
          <button type="button" className="btn" disabled={!owner} onClick={() => openDrawer({ type: "hours" })}>Business hours</button>
          <button type="button" className="btn" disabled={!owner} onClick={() => openDrawer({ type: "form" })}>Lead capture form</button>
        </div>
      </section>
      {mode === "remote" && owner ? <TeamInvite /> : null}
      <section className="panel">
        <h2>Appearance</h2>
        <p className="muted">{mode === "remote" ? "Violet is the default for a new account. Cobalt, Teal, and Indigo stay available. Reset returns to Violet. An account that already saved a palette keeps it." : "Violet is the default. Cobalt, Teal, and Indigo stay available. Reset returns to Violet."}</p>
        <div className="swatches" role="group" aria-label="Color palettes">
          {(Object.keys(PALETTE_TOKENS) as PaletteId[]).map((id) => (
            <button key={id} type="button" className="swatch" aria-pressed={selected === id} onClick={() => setPreview(id)}>
              <i style={{ background: PALETTE_TOKENS[id].accent }} aria-hidden="true" />
              {PALETTE_TOKENS[id].label}
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-primary" onClick={() => { void apply({ type: "set-palette", palette: selected }); setPreview(null); }}>Save appearance</button>
          <button type="button" className="btn" onClick={() => { void apply({ type: "set-palette", palette: "violet" }); setPreview(null); }}>Reset palette</button>
          <button type="button" className="btn" aria-pressed={state.appearanceMode === "dark"} onClick={() => { void apply({ type: "set-appearance", mode: state.appearanceMode === "dark" ? "light" : "dark" }); }}>
            {state.appearanceMode === "dark" ? "Use light mode" : "Use dark mode"}
          </button>
          <button type="button" className="btn" aria-pressed={state.offlineCapture} onClick={() => { void apply({ type: "set-offline", enabled: !state.offlineCapture }); }}>
            {state.offlineCapture ? "Turn off offline Quick Add" : "Allow offline Quick Add"}
          </button>
          <button type="button" className="btn" aria-pressed={state.pushOptIn} onClick={() => { void apply({ type: "set-push", enabled: !state.pushOptIn }); }}>
            {state.pushOptIn ? "Turn off push notices" : "Allow generic push notices"}
          </button>
        </div>
      </section>
      <section className="panel">
        <h2>Install the app</h2>
        <p className="muted">Use the browser install option on a supported phone or computer. The site still works in the browser if you skip install. When offline capture is on, a new inquiry or a follow-up note stays on this device and is saved after you reconnect. The count of inquiries that need attention can appear on the installed app icon. Queued records are removed when you sign out. Account pages are not cached.</p>
        <div className="field"><label htmlFor="public-label">Name on the public form</label>
          <input id="public-label" value={label} onChange={(event) => setLabel(event.target.value)} />
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => { void apply({ type: "set-brand", whiteLabel: true, publicLabel: label }); }}>Show this name on the public form</button>
          <button type="button" className="btn" aria-pressed={state.whiteLabel} onClick={() => { void apply({ type: "set-brand", whiteLabel: false, publicLabel: label }); }}>Use the standard form title</button>
        </div>
      </section>
      {mode === "remote" ? <AccountControls owner={owner} founder={viewer?.founder === true} businessName={state.businessName} /> : (
        <section className="panel">
          <h2>AI and billing</h2>
          <p>This demo writes replies from templates on this computer. It does not call an AI provider, send email or text, invite a team, or take payment.</p>
        </section>
      )}
    </>
  );
}

function AccountControls({ owner, founder, businessName }: { owner: boolean; founder: boolean; businessName: string }) {
  const [optIn, setOptIn] = useState(false);
  const [tone, setTone] = useState("professional");
  const [length, setLength] = useState("concise");
  const [plan, setPlan] = useState("local");
  const [configured, setConfigured] = useState(false);
  const [verified, setVerified] = useState(false);
  const [hasCustomer, setHasCustomer] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmName, setConfirmName] = useState("");
  const router = useRouter();

  useEffect(() => {
    const headers = { "x-activlead-request": "1" };
    void fetch("/api/settings/ai", { headers }).then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { optIn?: boolean; tone?: string; length?: string };
      setOptIn(body.optIn === true);
      if (body.tone) setTone(body.tone);
      if (body.length) setLength(body.length);
    });
    void fetch("/api/billing/status", { headers }).then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { status?: string; configured?: boolean; verified?: boolean; hasCustomer?: boolean };
      if (body.status) setPlan(body.status);
      setConfigured(body.configured === true);
      setVerified(body.verified === true);
      setHasCustomer(body.hasCustomer === true);
    });
  }, []);

  async function saveAi() {
    setError("");
    setMessage("");
    const response = await fetch("/api/settings/ai", {
      method: "POST",
      headers: { "content-type": "application/json", "x-activlead-request": "1" },
      body: JSON.stringify({ optIn, tone, length }),
    });
    const body = (await response.json()) as { message?: string };
    if (!response.ok) setError(body.message ?? "Those settings were not saved.");
    else setMessage(body.message ?? "Saved.");
  }

  async function portal() {
    setError("");
    const response = await fetch("/api/billing/portal", { method: "POST", headers: { "x-activlead-request": "1" } });
    const body = (await response.json()) as { message?: string; url?: string };
    if (!response.ok || !body.url) {
      setError(body.message ?? "The billing portal did not open. The plan was not changed.");
      return;
    }
    window.location.assign(body.url);
  }

  async function checkout() {
    setError("");
    const response = await fetch("/api/billing/checkout", { method: "POST", headers: { "x-activlead-request": "1" } });
    const body = (await response.json()) as { message?: string; url?: string };
    if (!response.ok || !body.url) {
      setError(body.message ?? "Checkout did not open. The plan was not changed.");
      return;
    }
    window.location.assign(body.url);
  }

  async function removeBusiness() {
    setError("");
    const response = await fetch("/api/workspace/delete", {
      method: "POST",
      headers: { "content-type": "application/json", "x-activlead-request": "1" },
      body: JSON.stringify({ businessName: confirmName }),
    });
    const body = (await response.json()) as { message?: string };
    if (!response.ok) {
      setError(body.message ?? "The business was not deleted.");
      return;
    }
    router.push("/");
  }

  return (
    <>
      <section className="panel">
        <h2>AI drafts</h2>
        <p>Drafts use a reviewed template. No external model is named, so a provider key is not sent anywhere. Nothing is sent to the customer. A live AI release waits until manual entry, the embeddable form, follow-ups, and billing verification are accepted. The default tone is Professional and the default length is Concise.</p>
        {founder ? <p><a href="/founder">Open founder overview</a></p> : null}
        <label className="row"><input type="checkbox" checked={optIn} disabled={!owner} onChange={(event) => setOptIn(event.target.checked)} /> Allow template drafts for this business</label>
        <div className="row">
          <label htmlFor="ai-tone">Tone</label>
          <select id="ai-tone" value={tone} onChange={(event) => setTone(event.target.value)}>
            <option value="professional">Professional</option>
            <option value="friendly">Friendly</option>
            <option value="direct">Direct</option>
          </select>
          <label htmlFor="ai-length">Length</label>
          <select id="ai-length" value={length} onChange={(event) => setLength(event.target.value)}>
            <option value="concise">Concise</option>
            <option value="detailed">Detailed</option>
          </select>
        </div>
        <button type="button" className="btn" onClick={() => { void saveAi(); }}>Save AI settings</button>
      </section>
      <section className="panel">
        <h2>Reminders</h2>
        <p>Follow-ups stay in the queue. No email or text digest is sent.</p>
      </section>
      <section className="panel">
        <h2>Billing</h2>
        <p>Plan record: {plan}. {verified ? "Billing is verified for this environment. A return from checkout does not change this record." : configured ? "Stripe keys are present. Paid onboarding stays deferred until a signed billing notice is verified in this environment." : "Paid onboarding is deferred until billing is verified. Checkout stays closed."}</p>
        <div className="row">
          {verified ? <button type="button" className="btn" disabled={!owner} onClick={() => { void checkout(); }}>Continue to checkout</button> : null}
          {hasCustomer ? <button type="button" className="btn" disabled={!owner} onClick={() => { void portal(); }}>Open billing portal</button> : null}
        </div>
        {hasCustomer ? null : <p className="muted">The billing portal opens after Stripe confirms a customer. Opening it does not change the plan by itself.</p>}
        <p className="muted"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p>
      </section>
      {owner ? (
        <section className="panel">
          <h2>Delete this business</h2>
          <p>This removes the business and its inquiries. Type {businessName} to confirm.</p>
          <div className="field">
            <label htmlFor="delete-name">Business name</label>
            <input id="delete-name" value={confirmName} onChange={(event) => setConfirmName(event.target.value)} />
          </div>
          <button type="button" className="btn" onClick={() => { void removeBusiness(); }}>Delete business</button>
        </section>
      ) : null}
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {message ? <p role="status">{message}</p> : null}
    </>
  );
}

function TeamInvite() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [joinPath, setJoinPath] = useState("");
  const [error, setError] = useState("");

  async function invite() {
    setError("");
    setMessage("");
    const response = await fetch("/api/team/invite", {
      method: "POST",
      headers: { "content-type": "application/json", "x-activlead-request": "1" },
      body: JSON.stringify({ name, email }),
    });
    const body = (await response.json()) as { message?: string; joinPath?: string };
    if (!response.ok) {
      setError(body.message ?? "The invitation was not created.");
      return;
    }
    setJoinPath(body.joinPath ?? "");
    setMessage(body.message ?? "Invitation created.");
  }

  return (
    <section className="panel">
      <h2>Team</h2>
      <p>A business can include two people. No email is sent. The invitation link appears here because email delivery is not connected.</p>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {joinPath ? <p>Invitation link: <a href={joinPath}>{joinPath}</a></p> : null}
      <div className="field">
        <label htmlFor="invite-name">Name</label>
        <input id="invite-name" value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="invite-email">Email</label>
        <input id="invite-email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <button type="button" className="btn btn-primary" onClick={() => { void invite(); }}>Create invitation</button>
    </section>
  );
}
