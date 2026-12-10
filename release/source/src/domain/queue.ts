import { memberName } from "@/domain/fixtures";
import { businessDate } from "@/domain/time";
import type { DemoState, Lead, QueueTab } from "@/domain/types";
import { isTerminal } from "@/domain/types";

export type QueueQuery = {
  mode: "followups" | "leads";
  tab: QueueTab;
  search: string;
  ownerId: string;
  source: string;
  service: string;
  lifecycle: string;
  dueFrom: string;
  dueTo: string;
};

export function isOverdue(lead: Lead, now: Date): boolean {
  return !isTerminal(lead.lifecycle) && !!lead.dueAt && new Date(lead.dueAt).getTime() < now.getTime();
}

export function isDueToday(lead: Lead, now: Date, timeZone: string): boolean {
  if (!lead.dueAt || isTerminal(lead.lifecycle)) return false;
  return businessDate(new Date(lead.dueAt), timeZone) === businessDate(now, timeZone);
}

export function isAttention(lead: Lead, now: Date, timeZone: string): boolean {
  if (isTerminal(lead.lifecycle)) return false;
  if (!lead.ownerId) return true;
  if (!lead.dueAt) return false;
  return new Date(lead.dueAt).getTime() <= now.getTime() || isDueToday(lead, now, timeZone);
}

export type DueBadge = { label: string; tone: "overdue" | "pending" | "neutral" | "success" };

export function dueBadge(lead: Lead, now: Date, timeZone: string): DueBadge {
  if (lead.lifecycle === "Won") return { label: "Won", tone: "success" };
  if (isTerminal(lead.lifecycle)) return { label: lead.lifecycle, tone: "neutral" };
  if (lead.dueAt && new Date(lead.dueAt).getTime() < now.getTime()) return { label: "Overdue", tone: "overdue" };
  if (isDueToday(lead, now, timeZone)) return { label: "Due today", tone: "pending" };
  if (lead.dueAt) return { label: "Scheduled", tone: "neutral" };
  return { label: "No follow-up", tone: "neutral" };
}

export function leadHaystack(state: DemoState, lead: Lead): string {
  const notes = lead.events.map((event) => `${event.text} ${event.notes ?? ""}`).join(" ");
  return [lead.name, lead.service, lead.contact, lead.source, lead.description, memberName(state, lead.ownerId), notes]
    .join(" ")
    .toLowerCase();
}

export function filterLeads(state: DemoState, query: QueueQuery, now: Date): Lead[] {
  const search = query.search.trim().toLowerCase();
  return state.leads
    .filter((lead) => {
      if (query.mode === "followups" && isTerminal(lead.lifecycle)) return false;
      if (search && !leadHaystack(state, lead).includes(search)) return false;
      if (query.ownerId && lead.ownerId !== query.ownerId) return false;
      if (query.source && lead.source !== query.source) return false;
      if (query.service && lead.service !== query.service) return false;
      if (query.lifecycle && lead.lifecycle !== query.lifecycle) return false;
      if (query.dueFrom || query.dueTo) {
        if (!lead.dueAt) return false;
        const due = businessDate(new Date(lead.dueAt), state.timezone);
        if (query.dueFrom && due < query.dueFrom) return false;
        if (query.dueTo && due > query.dueTo) return false;
      }
      if (query.tab === "overdue") return isOverdue(lead, now);
      if (query.tab === "today") return isDueToday(lead, now, state.timezone);
      return true;
    })
    .sort((a, b) => {
      const aDue = a.dueAt ?? "9999-99-99";
      const bDue = b.dueAt ?? "9999-99-99";
      if (aDue !== bDue) return aDue < bDue ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function activeFilterCount(query: QueueQuery): number {
  return [query.ownerId, query.source, query.service, query.lifecycle, query.dueFrom, query.dueTo].filter(Boolean).length;
}

export function nextActionCopy(lead: Lead, service: string, now: Date, timeZone: string): { title: string; body: string } {
  if (!lead.ownerId && !isTerminal(lead.lifecycle)) {
    return { title: "Assign an owner", body: "This inquiry needs a person responsible for the next contact." };
  }
  if (lead.lifecycle === "Won") return { title: "No follow-up", body: "This inquiry is marked won." };
  if (lead.lifecycle === "Lost") return { title: "No follow-up", body: "This inquiry is marked lost." };
  if (lead.lifecycle === "Closed") return { title: "No follow-up", body: "This inquiry is closed." };
  if (lead.dueAt && new Date(lead.dueAt).getTime() < now.getTime()) {
    return { title: "Follow up now", body: `Contact this customer about their ${service} request.` };
  }
  if (isDueToday(lead, now, timeZone)) {
    return { title: "Follow up today", body: `Contact this customer about their ${service} request.` };
  }
  if (!lead.dueAt) return { title: "Choose the next step", body: "Schedule a follow-up or record the outcome." };
  return { title: "Follow up on schedule", body: `Contact this customer about their ${service} request.` };
}
