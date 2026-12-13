"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { freshFixtures, applyDemo } from "@/domain/reduce";
import type { DemoAction } from "@/domain/reduce";
import { DEFAULT_PALETTE, emptyWorkspaceLists, type ApplyResult, type DemoState, type PaletteId } from "@/domain/types";
import { STORAGE_KEY, TIMEZONE } from "@/domain/types";
import { parseStoredState } from "@/domain/storage";

export type Viewer = { name: string; role: "Owner" | "Member"; initials: string; founder?: boolean };

type DemoContextValue = {
  state: DemoState | null;
  ready: boolean;
  mode: "local" | "remote";
  basePath: "/demo" | "/app";
  viewer: Viewer | null;
  preview: PaletteId | null;
  setPreview: (palette: PaletteId | null) => void;
  apply: (action: DemoAction) => Promise<ApplyResult>;
  reset: () => void;
  notify: (message: string, tone?: "ok" | "error") => void;
  dismissToast: () => void;
  toast: { message: string; tone: "ok" | "error" } | null;
};

const DemoContext = createContext<DemoContextValue | null>(null);

function blankState(): DemoState {
  return {
    schemaVersion: 1,
    businessName: "",
    timezone: TIMEZONE,
    hoursStart: "09:00",
    hoursEnd: "17:00",
    responseTargetMinutes: 30,
    profileSaved: false,
    hoursSaved: false,
    formConfigured: false,
    palette: DEFAULT_PALETTE,
    ...emptyWorkspaceLists(),
    railCompact: false,
    onboardingDismissed: false,
    leads: [],
    members: [],
    operationDigests: {},
    publicFormId: null,
  };
}

export function DemoProvider({ mode = "local", children }: { mode?: "local" | "remote"; children: ReactNode }) {
  const [state, setState] = useState<DemoState | null>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState<PaletteId | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const showToast = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    setToast({ message, tone });
  }, []);
  const [storageWarned, setStorageWarned] = useState(false);

  useEffect(() => {
    if (mode === "local") {
      const loaded = parseStoredState(window.localStorage.getItem(STORAGE_KEY), new Date());
      setState(loaded.state);
      setReady(true);
      if (loaded.warning) showToast(loaded.warning, "error");
      return;
    }
    let cancelled = false;
    void fetch("/api/workspace", { headers: { "x-activlead-request": "1" }, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign("/signin");
          return;
        }
        if (response.status === 403) {
          window.location.assign("/mfa");
          return;
        }
        const body = (await response.json()) as { state?: DemoState; viewer?: Viewer; message?: string };
        if (cancelled) return;
        if (!response.ok || !body.state) {
          showToast(body.message ?? "The workspace did not load. Refresh and try again.", "error");
          setReady(true);
          return;
        }
        setState(body.state);
        setViewer(body.viewer ?? null);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          showToast("The workspace did not load. Refresh and try again.", "error");
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mode, showToast]);

  useEffect(() => {
    if (mode !== "local" || !ready || !state) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      if (!storageWarned) {
        setStorageWarned(true);
        showToast("This browser did not store the demo. Your changes stay on screen until you refresh.", "error");
      }
    }
  }, [mode, ready, state, storageWarned, showToast]);

  const palette = preview ?? state?.palette ?? DEFAULT_PALETTE;
  const appearance = state?.appearanceMode ?? "light";
  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    document.documentElement.dataset.appearance = appearance;
  }, [palette, appearance]);

  const apply = useCallback(async (action: DemoAction): Promise<ApplyResult> => {
    const fallback = state ?? (mode === "local" ? freshFixtures(new Date()) : blankState());
    if (!state) return { ok: false, state: fallback, message: "Still loading." };
    if (mode === "local") {
      let count = 0;
      const result = applyDemo(state, action, {
        now: new Date(),
        operationId: crypto.randomUUID(),
        nextId: () => `id-${Date.now().toString(36)}-${count++}`,
      });
      setState(result.state);
      if (action.type !== "set-rail") showToast(result.message, result.ok ? "ok" : "error");
      return result;
    }
    try {
      const response = await fetch("/api/workspace/actions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-activlead-request": "1",
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({ action }),
      });
      const body = (await response.json()) as { ok?: boolean; message?: string; state?: DemoState; field?: string };
      if (response.status === 401) {
        window.location.assign("/signin");
        return { ok: false, state, message: "Sign in to continue." };
      }
      if (body.state) setState(body.state);
      const message = body.message ?? "The change was not saved.";
      if (action.type !== "set-rail" || !body.ok) showToast(message, body.ok ? "ok" : "error");
      return { ok: Boolean(body.ok), state: body.state ?? state, message, field: body.field };
    } catch {
      const message = "The change was not saved. Try again.";
      showToast(message, "error");
      return { ok: false, state, message };
    }
  }, [mode, state, showToast]);

  const reset = useCallback(() => {
    if (mode !== "local") return;
    setPreview(null);
    setState(freshFixtures(new Date()));
    showToast("Demo reset.");
  }, [mode, showToast]);

  const notify = showToast;
  const dismissToast = useCallback(() => setToast(null), []);
  const value = useMemo(
    () => ({
      state,
      ready,
      mode,
      basePath: mode === "remote" ? "/app" as const : "/demo" as const,
      viewer,
      preview,
      setPreview,
      apply,
      reset,
      notify,
      dismissToast,
      toast,
    }),
    [state, ready, mode, viewer, preview, apply, reset, notify, dismissToast, toast],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used inside DemoProvider");
  return value;
}
