"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { DemoProvider } from "@/state/demo-store";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <DemoProvider mode="remote">
      <AppShell>{children}</AppShell>
    </DemoProvider>
  );
}
