import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { withUser } from "@/server/db";
import { readCookie } from "@/server/http";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const token = await readCookie();
  if (!token) redirect("/signin");
  const session = await withUser(token, async (_client, current) => current);
  if (!session || !session.emailVerified) redirect("/signin");
  if (!session.mfaPassed) redirect("/mfa");
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
