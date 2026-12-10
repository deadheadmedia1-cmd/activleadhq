"use client";

import { LeadWorkspace } from "@/components/workspace/lead-workspace";

export default function DashboardPage() {
  return (
    <LeadWorkspace
      mode="followups"
      title="Dashboard"
      lede="Here's what needs your attention today."
      showMetrics
      showOnboarding
    />
  );
}
