"use client";

import { roiFor } from "@/domain/expansion";
import { formatMoney, buildReport } from "@/domain/metrics";
import { formatClock } from "@/domain/time";
import { useDemo } from "@/state/demo-store";
import { useWorkspaceQuery } from "@/state/use-query";
import { useNow } from "@/components/use-now";

export function ReportsView() {
  const { state, ready, mode } = useDemo();
  const { query } = useWorkspaceQuery();
  const now = useNow();
  if (!ready || !state) return <p role="status">{mode === "remote" ? "Loading your workspace." : "Loading the local demo."}</p>;
  const report = buildReport(state, query.scope, now);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p>How inquiries from {report.periodLabel.toLowerCase()} turned out.</p>
        </div>
        <span className="badge">{mode === "remote" ? "LOCAL ACCOUNT" : "LOCAL DEMO"}</span>
      </div>
      <section className="panel">
        <h2>Response performance</h2>
        <p>New inquiries: <strong>{report.newInquiries}</strong> · Attempts: <strong>{report.attempts}</strong> · Customers reached: <strong>{report.reached}</strong></p>
        <p>Median time to first attempt: <strong>{report.medianAttemptMinutes === null ? "—" : `${report.medianAttemptMinutes} min`}</strong></p>
        <p>Median time to first successful contact: <strong>{report.medianSuccessMinutes === null ? "—" : `${report.medianSuccessMinutes} min`}</strong></p>
        <p>Still without a successful contact: <strong>{report.unresolved}</strong></p>
        <p className="muted">{report.definition}</p>
      </section>
      <section className="panel">
        <h2>Outcomes</h2>
        <p>Won in this period: <strong>{report.won}</strong> · Currently lost in this cohort: <strong>{report.lost}</strong> · Currently closed in this cohort: <strong>{report.closed}</strong></p>
        <p>Recorded job value: <strong>{report.wonValueMinor === null ? "—" : formatMoney(report.wonValueMinor)}</strong></p>
        <p className="muted">{report.wonWithoutValue} won {report.wonWithoutValue === 1 ? "inquiry has" : "inquiries have"} no recorded value. No revenue is attributed beyond amounts you entered.</p>
      </section>
      <section className="panel">
        <h2>Right now</h2>
        <p>Open inquiries: <strong>{report.openNow}</strong> · Overdue: <strong>{report.overdue}</strong> · Needs attention: <strong>{report.needsAttention}</strong></p>
        <p className="muted">These counts ignore the date range. As of {formatClock(report.asOf, state.timezone)}.</p>
      </section>
      <section className="panel">
        <h2>ROI</h2>
        <p className="muted">Won amounts against campaign cost. A blank cost is missing. A saved zero stays zero.</p>
        {roiFor(state, 0, now.getTime() + 1).length === 0 ? <p>No won amount or campaign cost is in this workspace yet.</p> : roiFor(state, 0, now.getTime() + 1).map((row) => (
          <p key={row.source}>{row.source}: won {formatMoney(row.wonMinor)} · cost {row.missingCost || row.costMinor === null ? "missing" : formatMoney(row.costMinor)}</p>
        ))}
      </section>
      <section className="panel">
        <h2>Lead sources · inquiries created in this period</h2>
        {report.sources.map((source) => <p key={source.source}>{source.source}: <strong>{source.count}</strong></p>)}
      </section>
    </>
  );
}
