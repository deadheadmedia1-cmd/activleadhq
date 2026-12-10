import { DemoProvider } from "@/state/demo-store";
import { AppShell } from "@/components/shell/app-shell";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <AppShell>{children}</AppShell>
    </DemoProvider>
  );
}
