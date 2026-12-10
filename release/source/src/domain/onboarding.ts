import type { DemoState } from "@/domain/types";

export type OnboardingTaskId = "profile" | "hours" | "lead" | "form" | "followup" | "contact";

export type OnboardingTask = {
  id: OnboardingTaskId;
  label: string;
  done: boolean;
};

export function onboardingTasks(state: DemoState): OnboardingTask[] {
  return [
    { id: "profile", label: "Business profile", done: state.profileSaved },
    { id: "hours", label: "Business hours and response target", done: state.hoursSaved },
    { id: "lead", label: "Add your first lead", done: state.leads.some((lead) => lead.createdByUser) },
    { id: "form", label: "Set up a lead capture form", done: state.formConfigured },
    {
      id: "followup",
      label: "Schedule a follow-up",
      done: state.leads.some((lead) => lead.events.some((event) => event.kind === "followup" && event.byUser)),
    },
    {
      id: "contact",
      label: "Record your first contact",
      done: state.leads.some((lead) => lead.events.some((event) => event.kind === "contact" && event.byUser)),
    },
  ];
}

export function onboardingProgress(state: DemoState): { done: number; total: number; complete: boolean } {
  const tasks = onboardingTasks(state);
  const done = tasks.filter((task) => task.done).length;
  return { done, total: tasks.length, complete: done === tasks.length };
}
