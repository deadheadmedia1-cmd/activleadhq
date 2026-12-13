"use client";

import { useState } from "react";
import { formatMoney } from "@/domain/metrics";
import { SOURCES } from "@/domain/types";
import { useDemo } from "@/state/demo-store";

export function SourcesView() {
  const { state, ready, mode, apply } = useDemo();
  const [name, setName] = useState("");
  const [source, setSource] = useState<string>(SOURCES[0]);
  const [cost, setCost] = useState("");
  if (!ready || !state) return <p role="status">Loading your workspace.</p>;
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sources</h1>
          <p>Campaigns record cost. The first source on an inquiry stays fixed.</p>
        </div>
        <span className="badge">{mode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      <section className="panel">
        <h2>Add a campaign</h2>
        <div className="field"><label htmlFor="campaign-name">Name</label>
          <input id="campaign-name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field"><label htmlFor="campaign-source">Source</label>
          <select id="campaign-source" value={source} onChange={(event) => setSource(event.target.value)}>
            {SOURCES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="campaign-cost">Cost in dollars, blank if unknown</label>
          <input id="campaign-cost" value={cost} onChange={(event) => setCost(event.target.value)} inputMode="decimal" />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => {
          const trimmed = cost.trim();
          const costMinor = trimmed === "" ? null : Math.round(Number(trimmed) * 100);
          if (trimmed !== "" && !Number.isFinite(costMinor)) return;
          void apply({ type: "save-campaign", name, source, costMinor });
          setName("");
          setCost("");
        }}>Save campaign</button>
      </section>
      <section className="panel">
        <h2>Saved campaigns</h2>
        {state.campaigns.length === 0 ? <p>No campaign cost is on file. That is missing, not zero.</p> : (
          <ul>
            {state.campaigns.map((campaign) => (
              <li key={campaign.id}>{campaign.name} · {campaign.source} · {campaign.costMinor === null ? "Cost missing" : formatMoney(campaign.costMinor)}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
