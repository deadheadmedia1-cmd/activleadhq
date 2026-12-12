"use client";

import { useOpenDrawer } from "@/components/drawers/drawers";
import { formatDollars, isOpenStage, OPEN_STAGES } from "@/domain/types";
import type { Stage } from "@/domain/types";
import { useDemo } from "@/state/demo-store";

export function PipelineView() {
  const { state, ready } = useDemo();
  if (!ready || !state) return <p role="status">Loading your workspace.</p>;
  const qualified = state.leads.filter((lead) => lead.qualification === "Qualified").length;
  const activeValue = state.leads.reduce((sum, lead) => {
    if (!isOpenStage(lead.stage) || lead.opportunityValueMinor === null) return sum;
    return sum + lead.opportunityValueMinor;
  }, 0);
  return (
    <section>
      <h1>Pipeline</h1>
      <p className="lede">Qualification is separate from the sales stage. Active value counts Discovery, Proposal, and Negotiation only.</p>
      <div className="pipeline-summary">
        <div><small>Qualified</small><strong>{qualified}</strong></div>
        <div><small>Active pipeline value</small><strong>{formatDollars(activeValue)}</strong></div>
      </div>
      <div className="pipeline-board">
        {OPEN_STAGES.map((stage) => (
          <StageColumn key={stage} stage={stage} />
        ))}
      </div>
    </section>
  );
}

function StageColumn({ stage }: { stage: Stage }) {
  const { state } = useDemo();
  const openDrawer = useOpenDrawer();
  const leads = state?.leads.filter((lead) => lead.stage === stage) ?? [];
  const total = leads.reduce((sum, lead) => sum + (lead.opportunityValueMinor ?? 0), 0);
  return (
    <section className="pipeline-col" aria-label={stage}>
      <h2>{stage}</h2>
      <p className="muted">{leads.length} · {formatDollars(total)}</p>
      {leads.length === 0 ? <p>None in this stage.</p> : null}
      {leads.map((lead) => (
        <button key={lead.id} type="button" className="btn" onClick={() => openDrawer({ type: "pipeline", leadId: lead.id })}>
          <strong>{lead.name}</strong>
          <small>{lead.qualification}{lead.opportunityValueMinor === null ? "" : ` · ${formatDollars(lead.opportunityValueMinor)}`}</small>
        </button>
      ))}
    </section>
  );
}
