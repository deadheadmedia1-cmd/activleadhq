"use client";

import { MoreHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { MetricStrip } from "@/components/dashboard/metric-strip";
import { useOpenDrawer } from "@/components/drawers/drawers";
import { Checklist } from "@/components/onboarding/checklist";
import { useNow } from "@/components/use-now";
import { memberName } from "@/domain/fixtures";
import { dashboardMetrics } from "@/domain/metrics";
import { activeFilterCount, dueBadge, filterLeads, nextActionCopy } from "@/domain/queue";
import { dueText, formatClock, formatWhen } from "@/domain/time";
import type { Lead, QueueTab } from "@/domain/types";
import { LIFECYCLES, formatDollars, isTerminal } from "@/domain/types";
import { useDemo } from "@/state/demo-store";
import { useWorkspaceQuery } from "@/state/use-query";

export function LeadWorkspace({
  mode,
  title,
  lede,
  showMetrics = false,
  showOnboarding = false,
}: {
  mode: "followups" | "leads";
  title: string;
  lede: string;
  showMetrics?: boolean;
  showOnboarding?: boolean;
}) {
  const { state, ready, mode: accountMode, basePath } = useDemo();
  const { query, update, search } = useWorkspaceQuery();
  const openDrawer = useOpenDrawer();
  const now = useNow();
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const rows = useMemo(
    () =>
      state
        ? filterLeads(state, {
            mode,
            tab: query.tab,
            search: query.q,
            ownerId: query.ownerId,
            source: query.source,
            service: query.service,
            lifecycle: query.lifecycle,
            dueFrom: query.dueFrom,
            dueTo: query.dueTo,
          }, now)
        : [],
    [state, mode, query.tab, query.q, query.ownerId, query.source, query.service, query.lifecycle, query.dueFrom, query.dueTo, now],
  );
  const rowKey = rows.map((lead) => lead.id).join("|");

  useEffect(() => {
    if (!state) return;
    const wide = window.matchMedia("(min-width: 768px)").matches;
    const visible = rows.some((lead) => lead.id === query.lead);
    if (query.lead && !visible) {
      const name = state.leads.find((lead) => lead.id === query.lead)?.name ?? "That customer";
      if (wide && rows[0]) {
        update({ lead: rows[0].id });
        setNotice(`${name} is outside this filter. Showing the next customer.`);
      } else {
        update({ lead: null });
        setNotice(`${name} is outside this filter.`);
      }
      return;
    }
    if (wide && !query.lead && rows[0]) update({ lead: rows[0].id });
  }, [rowKey, query.lead, rows, state, update]);

  if (!ready || !state) {
    return <p role="status">{accountMode === "remote" ? "Loading your workspace." : "Loading the local demo."}</p>;
  }

  const metrics = dashboardMetrics(state, query.scope, now);
  const counts = {
    all: filterLeads(state, { mode, tab: "all", search: query.q, ownerId: query.ownerId, source: query.source, service: query.service, lifecycle: query.lifecycle, dueFrom: query.dueFrom, dueTo: query.dueTo }, now).length,
    overdue: filterLeads(state, { mode, tab: "overdue", search: query.q, ownerId: query.ownerId, source: query.source, service: query.service, lifecycle: query.lifecycle, dueFrom: query.dueFrom, dueTo: query.dueTo }, now).length,
    today: filterLeads(state, { mode, tab: "today", search: query.q, ownerId: query.ownerId, source: query.source, service: query.service, lifecycle: query.lifecycle, dueFrom: query.dueFrom, dueTo: query.dueTo }, now).length,
  };
  const selected = state.leads.find((lead) => lead.id === query.lead) ?? null;
  const filters = activeFilterCount({
    mode,
    tab: query.tab,
    search: query.q,
    ownerId: query.ownerId,
    source: query.source,
    service: query.service,
    lifecycle: query.lifecycle,
    dueFrom: query.dueFrom,
    dueTo: query.dueTo,
  });
  const services = [...new Set(state.leads.map((lead) => lead.service))].sort();
  const asOf = formatClock(now.toISOString(), state.timezone);

  function onQueueKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = rows.findIndex((lead) => lead.id === query.lead);
    const move = (next: number) => {
      const lead = rows[next];
      if (!lead) return;
      event.preventDefault();
      update({ lead: lead.id });
    };
    if (event.key === "ArrowDown") move(Math.min(rows.length - 1, index < 0 ? 0 : index + 1));
    if (event.key === "ArrowUp") move(Math.max(0, index < 0 ? 0 : index - 1));
    if (event.key === "Home") move(0);
    if (event.key === "End") move(rows.length - 1);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{lede}</p>
          <p className="muted">{accountMode === "remote" ? "Saved account" : "Fictional demo"} · as of {asOf}. First response counts weekday business minutes.</p>
        </div>
        <span className="badge">{accountMode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      {showOnboarding ? <Checklist onOpen={openDrawer} leadId={selected?.id ?? rows[0]?.id ?? ""} /> : null}
      {showMetrics ? <MetricStrip metrics={metrics} search={search} /> : null}
      {showMetrics ? (
        <p className="mobile-pulse">
          <strong>{counts.overdue} overdue</strong>
          <span>{counts.today} due today</span>
          <a href="#follow-up-queue">Start follow-ups</a>
        </p>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
      <section className="workspace" id={showMetrics ? "follow-up-queue" : undefined} data-has-lead={selected ? "true" : "false"}>
        <div className="queue">
          <div className="queue-head">
            <h2>{mode === "leads" ? "Customers" : "Follow-up queue"}</h2>
            <div className="popover">
              <button type="button" className="btn" aria-expanded={filterOpen} onClick={() => setFilterOpen((open) => !open)}>
                Filter{filters ? ` · ${filters}` : ""}
              </button>
              {filterOpen ? (
                <FilterPanel
                  services={services}
                  onClose={() => setFilterOpen(false)}
                />
              ) : null}
            </div>
          </div>
          <div className="chips">
            {query.ownerId ? <button type="button" className="chip" onClick={() => update({ ownerId: null })}>Remove owner filter</button> : null}
            {query.source ? <button type="button" className="chip" onClick={() => update({ source: null })}>Remove source filter</button> : null}
            {query.service ? <button type="button" className="chip" onClick={() => update({ service: null })}>Remove service filter</button> : null}
            {query.lifecycle ? <button type="button" className="chip" onClick={() => update({ lifecycle: null })}>Remove status filter</button> : null}
            {query.dueFrom || query.dueTo ? <button type="button" className="chip" onClick={() => update({ dueFrom: null, dueTo: null })}>Remove date filter</button> : null}
          </div>
          <div role="tablist" aria-label="Queue filters" className="tabs" onKeyDown={(event) => {
            const order: QueueTab[] = ["all", "overdue", "today"];
            const index = order.indexOf(query.tab);
            if (event.key === "ArrowRight") update({ tab: order[(index + 1) % order.length] ?? "all" });
            if (event.key === "ArrowLeft") update({ tab: order[(index + order.length - 1) % order.length] ?? "all" });
          }}>
            {(["all", "overdue", "today"] as const).map((tab) => (
              <button key={tab} type="button" role="tab" className="tab" aria-selected={query.tab === tab} onClick={() => update({ tab })}>
                {tab === "all" ? `All (${counts.all})` : tab === "overdue" ? `Overdue (${counts.overdue})` : `Due today (${counts.today})`}
              </button>
            ))}
          </div>
          {rows.length === 0 ? (
            <div className="empty">
              {filters || query.q || query.tab !== "all" ? (
                <>
                  <p>No customers match these filters.</p>
                  <button type="button" className="btn" onClick={() => update({ ownerId: null, source: null, service: null, lifecycle: null, dueFrom: null, dueTo: null, q: null, tab: "all" })}>Clear filters</button>
                </>
              ) : (
                <>
                  <p>You&apos;re caught up.</p>
                  <Link href={`${basePath}/leads`}>Review customers</Link>
                </>
              )}
            </div>
          ) : (
            <div role="listbox" aria-label={mode === "leads" ? "Customers" : "Follow-up queue"} aria-activedescendant={selected ? `option-${selected.id}` : undefined} onKeyDown={onQueueKey}>
              {rows.map((lead) => {
                const badge = dueBadge(lead, now, state.timezone);
                return (
                  <button
                    key={lead.id}
                    id={`option-${lead.id}`}
                    type="button"
                    role="option"
                    className="lead-row"
                    aria-selected={lead.id === selected?.id}
                    onClick={() => update({ lead: lead.id })}
                  >
                    <span>
                      <strong>{lead.name}</strong>
                      <br />
                      <small>{lead.service}</small>
                    </span>
                    <span>
                      <span className={`pill ${badge.tone}`}>{badge.label}</span>
                      <br />
                      <small>{dueText(lead.dueAt, now)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="detail">
          <button type="button" className="btn back-mobile" onClick={() => update({ lead: null })}>Back to list</button>
          {selected ? (
            <Detail
              lead={selected}
              now={now}
              timeZone={state.timezone}
              owner={memberName(state, selected.ownerId)}
              menuOpen={menuOpen}
              setMenuOpen={setMenuOpen}
            />
          ) : (
            <p className="empty">Select a customer.</p>
          )}
        </div>
      </section>
    </>
  );
}

function Detail({
  lead,
  now,
  timeZone,
  owner,
  menuOpen,
  setMenuOpen,
}: {
  lead: Lead;
  now: Date;
  timeZone: string;
  owner: string;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
}) {
  const openDrawer = useOpenDrawer();
  const badge = dueBadge(lead, now, timeZone);
  const action = nextActionCopy(lead, lead.service, now, timeZone);
  const recent = [...lead.events].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 3);
  const terminal = isTerminal(lead.lifecycle);
  return (
    <>
      <div className="detail-head">
        <div>
          <h2>{lead.name}</h2>
          <p className="meta">{lead.service} · {lead.source}</p>
        </div>
        <div className="row">
          <span className={`pill ${badge.tone}`}>{badge.label}</span>
          {lead.lifecycle !== "New" && badge.label !== lead.lifecycle ? <span className="pill neutral">{lead.lifecycle}</span> : null}
          <div className="popover">
            <button type="button" className="icon-btn" aria-label={`More actions for ${lead.name}`} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
              <MoreHorizontal size={18} aria-hidden="true" />
            </button>
            {menuOpen ? (
              <div className="menu" role="menu">
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "edit", leadId: lead.id }); }}>Edit customer</button>
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "pipeline", leadId: lead.id }); }}>Qualification and stage</button>
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "reassign", leadId: lead.id }); }}>Reassign</button>
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "history", leadId: lead.id }); }}>View full history</button>
                {!terminal ? <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "terminal", leadId: lead.id, action: "won" }); }}>Mark won</button> : null}
                {!terminal ? <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "terminal", leadId: lead.id, action: "lost" }); }}>Mark lost</button> : null}
                {!terminal ? <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "terminal", leadId: lead.id, action: "closed" }); }}>Close inquiry</button> : null}
                {terminal ? <button type="button" role="menuitem" className="menu-item" onClick={() => { setMenuOpen(false); openDrawer({ type: "reopen", leadId: lead.id }); }}>Reopen</button> : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="facts">
        <div><small>Contact</small><strong>{lead.contact}</strong></div>
        <div><small>Assigned to</small><strong>{owner}</strong></div>
        <div><small>Follow-up</small><strong>{lead.dueAt ? formatWhen(lead.dueAt, timeZone) : "None"}</strong></div>
        <div><small>Qualification</small><strong>{lead.qualification}</strong></div>
        <div><small>Stage</small><strong>{lead.stage ?? "Not in pipeline"}</strong></div>
        <div><small>Opportunity value</small><strong>{lead.opportunityValueMinor === null ? "None" : formatDollars(lead.opportunityValueMinor)}</strong></div>
      </div>
      <div className="next">
        <div>
          <h3>{action.title}</h3>
          <p className="muted">{action.body}</p>
        </div>
      </div>
      <h3>Recent activity</h3>
      <ul className="activity">
        {recent.map((event) => (
          <li key={event.id}><span>{event.text}</span><small>{formatClock(event.at, timeZone)}</small></li>
        ))}
      </ul>
      <button type="button" className="linkish" onClick={() => openDrawer({ type: "history", leadId: lead.id })}>View full history</button>
      <div className="action-bar">
        <button type="button" className="btn" onClick={() => openDrawer({ type: "draft", leadId: lead.id })}><Sparkles size={16} aria-hidden="true" /> Draft Reply</button>
        {terminal ? null : <button type="button" className="btn" onClick={() => openDrawer({ type: "reschedule", leadId: lead.id })}>Reschedule</button>}
        {terminal ? (
          <button type="button" className="btn btn-primary" onClick={() => openDrawer({ type: "reopen", leadId: lead.id })}>Reopen</button>
        ) : (
          <button type="button" className="btn btn-primary" data-testid="record-contact" onClick={() => openDrawer({ type: "contact", leadId: lead.id })}>Record Contact</button>
        )}
      </div>
    </>
  );
}

function FilterPanel({ services, onClose }: { services: string[]; onClose: () => void }) {
  const { state } = useDemo();
  const { query, update } = useWorkspaceQuery();
  const [ownerId, setOwnerId] = useState(query.ownerId);
  const [source, setSource] = useState(query.source);
  const [service, setService] = useState(query.service);
  const [lifecycle, setLifecycle] = useState(query.lifecycle);
  const [dueFrom, setDueFrom] = useState(query.dueFrom);
  const [dueTo, setDueTo] = useState(query.dueTo);
  if (!state) return null;
  return (
    <div className="popover-panel" role="dialog" aria-label="Advanced filters">
      <div className="field"><label htmlFor="filter-owner">Owner</label>
        <select id="filter-owner" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
          <option value="">All owners</option>
          {state.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="filter-source">Source</label>
        <select id="filter-source" value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="">All sources</option>
          <option>Website form</option>
          <option>Manual entry</option>
          <option>Phone</option>
          <option>Referral</option>
        </select>
      </div>
      <div className="field"><label htmlFor="filter-service">Service</label>
        <select id="filter-service" value={service} onChange={(event) => setService(event.target.value)}>
          <option value="">All services</option>
          {services.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="filter-life">Status</label>
        <select id="filter-life" value={lifecycle} onChange={(event) => setLifecycle(event.target.value)}>
          <option value="">All statuses</option>
          {LIFECYCLES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="filter-from">Follow-up from</label><input id="filter-from" type="date" value={dueFrom} onChange={(event) => setDueFrom(event.target.value)} /></div>
      <div className="field"><label htmlFor="filter-to">Follow-up to</label><input id="filter-to" type="date" value={dueTo} onChange={(event) => setDueTo(event.target.value)} /></div>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => { update({ ownerId: ownerId || null, source: source || null, service: service || null, lifecycle: lifecycle || null, dueFrom: dueFrom || null, dueTo: dueTo || null }); onClose(); }}>Apply filters</button>
        <button type="button" className="btn" onClick={() => { update({ ownerId: null, source: null, service: null, lifecycle: null, dueFrom: null, dueTo: null }); onClose(); }}>Clear</button>
      </div>
    </div>
  );
}
