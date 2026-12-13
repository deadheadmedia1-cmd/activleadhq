import { memberName } from "@/domain/fixtures";
import { businessMinutes, periodFor } from "@/domain/time";
import type { DateScope, DemoState, Lead } from "@/domain/types";
import { isOpenStage, isTerminal } from "@/domain/types";
import { isAttention, isOverdue } from "@/domain/queue";

export type DashboardMetrics = {
  newInquiries: number;
  needsAttention: number;
  overdue: number;
  medianSuccessMinutes: number | null;
  reached: number;
  attempts: number;
  unresolved: number;
  won: number;
  qualified: number;
  activePipelineValueMinor: number;
  openWithoutValue: number;
  periodLabel: string;
  asOf: string;
};

export type SourceCount = { source: string; count: number };

export type ReportSnapshot = DashboardMetrics & {
  medianAttemptMinutes: number | null;
  lost: number;
  closed: number;
  openNow: number;
  wonValueMinor: number | null;
  wonWithoutValue: number;
  sources: SourceCount[];
  definition: string;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return Math.round(sorted[mid] ?? 0);
  return Math.round(((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2);
}

function minutesBetween(state: DemoState, lead: Lead, end: string): number {
  return businessMinutes(
    lead.createdAt,
    end,
    state.timezone,
    lead.hoursStartAtReceipt || state.hoursStart,
    lead.hoursEndAtReceipt || state.hoursEnd,
  );
}

function inWindow(iso: string | null, from: number, to: number): boolean {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return time >= from && time < to;
}

function periodClock(state: DemoState, now: Date): Date {
  const latest = state.leads.reduce((max, lead) => Math.max(max, new Date(lead.createdAt).getTime()), now.getTime());
  return new Date(Math.min(latest, now.getTime() + 2 * 60 * 1000));
}

export function buildReport(state: DemoState, scope: DateScope, now: Date): ReportSnapshot {
  const period = periodFor(scope, periodClock(state, now), state.timezone);
  const covered = scope === "previous-7-days" ? period : { ...period, to: period.to + 1 };
  const cohort = state.leads.filter((lead) => inWindow(lead.createdAt, covered.from, covered.to));
  const successSamples = cohort
    .filter((lead) => lead.firstSuccessAt)
    .map((lead) => minutesBetween(state, lead, lead.firstSuccessAt as string));
  const attemptSamples = cohort
    .filter((lead) => lead.firstAttemptAt)
    .map((lead) => minutesBetween(state, lead, lead.firstAttemptAt as string));
  const wonLeads = state.leads.filter((lead) => inWindow(lead.wonAt, covered.from, covered.to));
  const valued = wonLeads.filter((lead) => lead.wonAmountMinor !== null);
  const sourceMap = new Map<string, number>();
  for (const source of ["Website form", "Manual entry", "Phone", "Referral"]) sourceMap.set(source, 0);
  for (const lead of cohort) sourceMap.set(lead.source, (sourceMap.get(lead.source) ?? 0) + 1);

  return {
    newInquiries: cohort.length,
    needsAttention: state.leads.filter((lead) => isAttention(lead, now, state.timezone)).length,
    overdue: state.leads.filter((lead) => isOverdue(lead, now)).length,
    medianSuccessMinutes: median(successSamples),
    medianAttemptMinutes: median(attemptSamples),
    reached: successSamples.length,
    attempts: attemptSamples.length,
    unresolved: cohort.filter((lead) => !lead.firstSuccessAt).length,
    won: wonLeads.length,
    qualified: state.leads.filter((lead) => lead.qualification === "Qualified").length,
    activePipelineValueMinor: state.leads.reduce((sum, lead) => {
      if (!isOpenStage(lead.stage) || lead.opportunityValueMinor === null) return sum;
      return sum + lead.opportunityValueMinor;
    }, 0),
    openWithoutValue: state.leads.filter((lead) => isOpenStage(lead.stage) && lead.opportunityValueMinor === null).length,
    lost: cohort.filter((lead) => lead.lifecycle === "Lost").length,
    closed: cohort.filter((lead) => lead.lifecycle === "Closed").length,
    openNow: state.leads.filter((lead) => !isTerminal(lead.lifecycle)).length,
    wonValueMinor: valued.length === 0 ? null : valued.reduce((sum, lead) => sum + (lead.wonAmountMinor ?? 0), 0),
    wonWithoutValue: wonLeads.length - valued.length,
    sources: [...sourceMap.entries()].map(([source, count]) => ({ source, count })),
    periodLabel: period.label,
    asOf: now.toISOString(),
    definition:
      "Business minutes inside the weekday hours saved when the inquiry arrived. Later hour changes do not rewrite these figures. An em dash means nobody was reached.",
  };
}

export function dashboardMetrics(state: DemoState, scope: DateScope, now: Date): DashboardMetrics {
  const report = buildReport(state, scope, now);
  return report;
}

export function formatMoney(minor: number): string {
  const dollars = Math.trunc(minor / 100);
  const cents = Math.abs(minor % 100);
  return `$${dollars.toLocaleString("en-US")}.${String(cents).padStart(2, "0")}`;
}

export function ownerLabel(state: DemoState, lead: Lead): string {
  return memberName(state, lead.ownerId);
}
