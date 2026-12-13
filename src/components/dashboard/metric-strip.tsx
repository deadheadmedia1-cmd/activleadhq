"use client";

import { Clock3, Mail, Timer, Trophy, BadgeCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatMoney } from "@/domain/metrics";
import type { DashboardMetrics } from "@/domain/metrics";
import { useDemo } from "@/state/demo-store";

export function MetricStrip({ metrics, search }: { metrics: DashboardMetrics; search: string }) {
  const { basePath } = useDemo();
  const keep = search ? `?${search}` : "";
  return (
    <section className="metrics" aria-label="Dashboard figures">
      <Metric
        title="New inquiries"
        href={`${basePath}/leads${keep}`}
        value={String(metrics.newInquiries)}
        detail={metrics.periodLabel}
        icon={<Mail size={18} aria-hidden="true" />}
        definition={`People who contacted you during ${metrics.periodLabel}. Zero means none arrived in that period.`}
        testId="metric-new"
      />
      <Metric
        title="Needs attention"
        href={`${basePath}/follow-ups${keep}`}
        value={String(metrics.needsAttention)}
        detail={metrics.overdue ? `${metrics.overdue} overdue` : "None overdue"}
        icon={<Clock3 size={18} aria-hidden="true" />}
        definition="People to contact now or later today, counted as of this moment. The date range does not change this number."
        testId="metric-attention"
        pill={metrics.overdue > 0}
      />
      <Metric
        title="First response"
        href={`${basePath}/reports${keep}`}
        value={metrics.medianSuccessMinutes === null ? "—" : `${metrics.medianSuccessMinutes} min`}
        detail={metrics.medianSuccessMinutes === null ? "No one reached in this period" : `Median · ${metrics.reached} reached`}
        icon={<Timer size={18} aria-hidden="true" />}
        definition="Median business minutes from the inquiry to the first successful contact, using the weekday hours saved when that inquiry arrived. An em dash means nobody was reached. Attempts are counted on Reports."
        testId="metric-response"
      />
      <Metric
        title="Won opportunities"
        href={`${basePath}/leads${keep}${keep ? "&" : "?"}lifecycle=Won`}
        value={String(metrics.won)}
        detail={metrics.periodLabel}
        icon={<Trophy size={18} aria-hidden="true" />}
        definition="People first marked won during this period. A missing recorded job value stays blank on Reports. Zero means none were won in the period."
        testId="metric-won"
      />
      <Metric
        title="Qualified"
        href={`${basePath}/pipeline${keep}`}
        value={String(metrics.qualified)}
        detail="As of now"
        icon={<BadgeCheck size={18} aria-hidden="true" />}
        definition="Inquiries marked Qualified. This does not change when you pick a date range. Zero means none are qualified."
        testId="metric-qualified"
      />
      <Metric
        title="Active pipeline value"
        href={`${basePath}/pipeline${keep}`}
        value={formatMoney(metrics.activePipelineValueMinor)}
        detail={metrics.openWithoutValue > 0 ? `${metrics.openWithoutValue} open without an amount` : "Discovery, Proposal, Negotiation"}
        icon={<Wallet size={18} aria-hidden="true" />}
        definition="Sum of saved amounts in Discovery, Proposal, and Negotiation. An inquiry with no amount is left out and counted in the detail. Zero means the known amounts add to nothing."
        testId="metric-pipeline"
      />
    </section>
  );
}

function Metric({
  title,
  href,
  value,
  detail,
  icon,
  definition,
  testId,
  pill = false,
}: {
  title: string;
  href: string;
  value: string;
  detail: string;
  icon: ReactNode;
  definition: string;
  testId: string;
  pill?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = `${testId}-def`;
  return (
    <article className="metric" data-testid={testId}>
      <div className="metric-top">
        <h2><Link href={href}>{title}</Link></h2>
        <button type="button" className="metric-icon" aria-expanded={open} aria-controls={id} onClick={() => setOpen((valueOpen) => !valueOpen)}>
          {icon}
          <span className="sr-only">About {title}</span>
        </button>
      </div>
      <p className="metric-value">{value}</p>
      {pill ? <span className="pill overdue">{detail}</span> : <p className="muted">{detail}</p>}
      {open ? <p id={id} role="note">{definition}</p> : null}
    </article>
  );
}
