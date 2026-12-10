import type { DateScope, QueueTab } from "@/domain/types";
import { SCOPES, QUEUE_TABS } from "@/domain/types";

export type WorkspaceQuery = {
  scope: DateScope;
  q: string;
  tab: QueueTab;
  lead: string;
  ownerId: string;
  source: string;
  service: string;
  lifecycle: string;
  dueFrom: string;
  dueTo: string;
};

const EMPTY: WorkspaceQuery = {
  scope: "last-7-days",
  q: "",
  tab: "all",
  lead: "",
  ownerId: "",
  source: "",
  service: "",
  lifecycle: "",
  dueFrom: "",
  dueTo: "",
};

export function readQuery(params: URLSearchParams): WorkspaceQuery {
  const scope = params.get("scope");
  const tab = params.get("tab");
  return {
    scope: SCOPES.includes(scope as DateScope) ? (scope as DateScope) : EMPTY.scope,
    q: params.get("q") ?? "",
    tab: QUEUE_TABS.includes(tab as QueueTab) ? (tab as QueueTab) : EMPTY.tab,
    lead: params.get("lead") ?? "",
    ownerId: params.get("owner") ?? "",
    source: params.get("source") ?? "",
    service: params.get("service") ?? "",
    lifecycle: params.get("lifecycle") ?? "",
    dueFrom: params.get("dueFrom") ?? "",
    dueTo: params.get("dueTo") ?? "",
  };
}

export function writeQuery(current: URLSearchParams, patch: Partial<Record<keyof WorkspaceQuery, string | null>>): string {
  const next = new URLSearchParams(current.toString());
  const map: Record<keyof WorkspaceQuery, string> = {
    scope: "scope",
    q: "q",
    tab: "tab",
    lead: "lead",
    ownerId: "owner",
    source: "source",
    service: "service",
    lifecycle: "lifecycle",
    dueFrom: "dueFrom",
    dueTo: "dueTo",
  };
  for (const [key, value] of Object.entries(patch) as Array<[keyof WorkspaceQuery, string | null]>) {
    const param = map[key];
    if (value === null || value === "") next.delete(param);
    else next.set(param, value);
  }
  return next.toString();
}
