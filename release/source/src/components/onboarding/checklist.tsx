"use client";

import { onboardingProgress, onboardingTasks } from "@/domain/onboarding";
import type { OnboardingTaskId } from "@/domain/onboarding";
import type { DrawerRequest } from "@/components/drawers/drawers";
import { useDemo } from "@/state/demo-store";

export function Checklist({ onOpen, leadId }: { onOpen: (request: DrawerRequest) => void; leadId: string }) {
  const { state, apply, mode } = useDemo();
  if (!state || state.onboardingDismissed) return null;
  const tasks = onboardingTasks(state);
  const progress = onboardingProgress(state);
  if (progress.complete) {
    return (
      <section className="onboarding card" aria-labelledby="setup-done">
        <div className="row">
          <h2 id="setup-done">Setup is complete</h2>
          <button type="button" className="btn" onClick={() => { void apply({ type: "dismiss-onboarding" }); }}>Dismiss</button>
        </div>
        <p className="muted">The checklist is ready to hide. You can open it again from Settings.</p>
      </section>
    );
  }
  return (
    <section className="onboarding card" aria-labelledby="get-started">
      <div className="row">
        <h2 id="get-started">Get started</h2>
        <span className="muted">{progress.done} of {progress.total} completed</span>
        <button type="button" className="btn" onClick={() => { void apply({ type: "dismiss-onboarding" }); }}>Dismiss</button>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Setup progress">
        <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
      </div>
      <div className="task-grid">
        {tasks.map((task) => (
          <button
            key={task.id}
            type="button"
            className="task"
            disabled={task.done}
            onClick={() => onOpen(taskRequest(task.id, leadId))}
          >
            {task.done ? `Completed: ${task.label}` : task.label}
          </button>
        ))}
      </div>
      <p className="muted">{mode === "remote" ? "Progress comes from saved records." : "Progress comes from saved demo records."} Checking a box here does not complete a task.</p>
    </section>
  );
}

function taskRequest(id: OnboardingTaskId, leadId: string): DrawerRequest {
  if (id === "profile") return { type: "profile" };
  if (id === "hours") return { type: "hours" };
  if (id === "lead") return { type: "add" };
  if (id === "form") return { type: "form" };
  if (id === "followup") return leadId ? { type: "reschedule", leadId } : { type: "add" };
  return leadId ? { type: "contact", leadId } : { type: "add" };
}
