"use client";

import { useState } from "react";
import { summarizePwa } from "@/domain/remaining";
import { AD_PLATFORMS } from "@/domain/remaining";
import { useDemo } from "@/state/demo-store";

export function CapturePanels() {
  const { state, mode, apply } = useDemo();
  const [phone, setPhone] = useState("");
  const [adName, setAdName] = useState("");
  const [adContact, setAdContact] = useState("");
  const [platform, setPlatform] = useState<(typeof AD_PLATFORMS)[number]>("Google");
  const [scanUrl, setScanUrl] = useState("");
  const [html, setHtml] = useState("");
  const [scanNote, setScanNote] = useState("");
  if (!state) return null;

  async function scanAccount() {
    const response = await fetch("/api/tools/scan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-activlead-request": "1" },
      body: JSON.stringify({ url: scanUrl, kind: "pwa" }),
    });
    const body = (await response.json().catch(() => null)) as { status?: string; note?: string; url?: string; message?: string } | null;
    if (!response.ok || !body) {
      setScanNote(body?.message ?? "The scan did not complete.");
      return;
    }
    const note = body.note ?? "The scan did not complete.";
    setScanNote(note);
    await apply({ type: "record-scan", url: body.url || scanUrl, status: body.status === "recorded" ? "recorded" : "blocked", note });
  }

  return (
    <>
      <section className="panel">
        <h2>PWA check</h2>
        <p className="muted">The page is not executed. A private address is blocked.</p>
        {mode === "remote" ? (
          <>
            <div className="field"><label htmlFor="pwa-url">Public address</label>
              <input id="pwa-url" value={scanUrl} onChange={(event) => setScanUrl(event.target.value)} />
            </div>
            <button type="button" className="btn" onClick={() => { void scanAccount(); }}>Check site</button>
          </>
        ) : (
          <>
            <p>A live site check runs from a signed-in account. Paste public page HTML here to check it on this computer.</p>
            <textarea aria-label="Public page HTML" value={html} onChange={(event) => setHtml(event.target.value)} rows={4} />
            <button type="button" className="btn" onClick={() => {
              const summary = summarizePwa(html);
              setScanNote(summary.note);
              void apply({ type: "record-scan", url: "pasted-html", status: "recorded", note: summary.note });
            }}>Check pasted HTML</button>
          </>
        )}
        {scanNote ? <p>{scanNote}</p> : null}
      </section>
      <section className="panel">
        <h2>Advertising</h2>
        <p className="muted">Advertising accounts are not connected. Nothing is pulled from an ad platform.</p>
        <div className="field"><label htmlFor="ad-name">Customer</label>
          <input id="ad-name" value={adName} onChange={(event) => setAdName(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="ad-contact">Phone or email</label>
          <input id="ad-contact" value={adContact} onChange={(event) => setAdContact(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="ad-platform">Platform</label>
          <select id="ad-platform" value={platform} onChange={(event) => setPlatform(event.target.value as (typeof AD_PLATFORMS)[number])}>
            {AD_PLATFORMS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <button type="button" className="btn" onClick={() => { void apply({ type: "add-ad-lead", name: adName, contact: adContact, platform }); }}>Save inquiry by hand</button>
      </section>
      <section className="panel">
        <h2>Missed call</h2>
        <p className="muted">This records a follow-up. It does not call or text the number.</p>
        <div className="field"><label htmlFor="missed-phone">Phone</label>
          <input id="missed-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </div>
        <button type="button" className="btn" onClick={() => { void apply({ type: "add-missed-call", phone }); }}>Save missed call</button>
      </section>
    </>
  );
}
