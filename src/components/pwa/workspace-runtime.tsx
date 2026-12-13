"use client";

import { useEffect, useRef } from "react";
import { acceptOffline, type OfflineItem } from "@/domain/expansion";
import {
  OFFLINE_CONTACT_KEY,
  OFFLINE_LEAD_KEY,
  OFFLINE_SEEN_KEY,
  acceptOfflineContact,
  attentionCount,
  type OfflineContactItem,
} from "@/domain/remaining";
import { useDemo } from "@/state/demo-store";

function readList<T>(key: string): T[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

function writeList(key: string, value: unknown[]): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function WorkspaceRuntime() {
  const { state, apply, notify } = useDemo();
  const stateRef = useRef(state);
  stateRef.current = state;
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const flushing = useRef(false);

  useEffect(() => {
    if (!state) return;
    const count = attentionCount(state, new Date());
    const badge = navigator as Navigator & { setAppBadge?: (value?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    const request = count > 0 ? badge.setAppBadge?.(count) : badge.clearAppBadge?.();
    void Promise.resolve(request).catch(() => undefined);
    document.title = count > 0 ? `(${count}) ActivLead HQ` : "ActivLead HQ";
  }, [state]);

  useEffect(() => {
    let stopped = false;

    async function flush() {
      const current = stateRef.current;
      if (stopped || flushing.current || !current || !window.navigator.onLine) return;
      flushing.current = true;
      const seen = readList<string>(OFFLINE_SEEN_KEY);
      const now = new Date();
      const leads = readList<OfflineItem>(OFFLINE_LEAD_KEY);
      const keptLeads: OfflineItem[] = [];
      let saved = 0;
      let blocked = false;
      for (const item of leads) {
        if (blocked) {
          keptLeads.push(item);
          continue;
        }
        const decision = acceptOffline(item, now, seen);
        if (!decision.ok) continue;
        const ownerId = current.members.find((member) => member.role === "Owner")?.id ?? "";
        const result = await applyRef.current({
          type: "add-lead",
          input: {
            name: item.name,
            contact: item.contact,
            service: item.service,
            source: item.source,
            description: "Saved from offline Quick Add.",
            ownerId,
            dueLocal: "2027-06-15T10:00",
            overrideHours: true,
          },
        });
        if (!result.ok && !result.message.startsWith("This matches")) {
          keptLeads.push(item);
          blocked = true;
          notifyRef.current(result.message, "error");
          continue;
        }
        seen.push(item.idempotencyKey);
        saved += 1;
      }
      writeList(OFFLINE_LEAD_KEY, keptLeads);

      const contacts = readList<OfflineContactItem>(OFFLINE_CONTACT_KEY);
      const keptContacts: OfflineContactItem[] = [];
      if (!blocked) {
        for (const item of contacts) {
          if (blocked) {
            keptContacts.push(item);
            continue;
          }
          const decision = acceptOfflineContact(item, now, seen);
          if (!decision.ok) continue;
          const result = await applyRef.current({
            type: "record-contact",
            leadId: item.leadId,
            expectedVersion: item.expectedVersion,
            input: {
              method: item.method,
              outcome: item.outcome,
              notes: item.notes,
              next: "schedule",
              dueLocal: item.dueLocal,
              overrideHours: item.overrideHours,
              amount: "",
              reason: "",
            },
          });
          if (!result.ok) {
            keptContacts.push(item);
            blocked = true;
            notifyRef.current(result.message, "error");
            continue;
          }
          seen.push(item.idempotencyKey);
          saved += 1;
        }
      } else {
        keptContacts.push(...contacts);
      }
      writeList(OFFLINE_CONTACT_KEY, keptContacts);
      writeList(OFFLINE_SEEN_KEY, seen);
      if (saved > 0) notifyRef.current("Offline records were saved.");
      flushing.current = false;
    }

    const onOnline = () => { void flush(); };
    window.addEventListener("online", onOnline);
    void flush();
    return () => {
      stopped = true;
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return null;
}
