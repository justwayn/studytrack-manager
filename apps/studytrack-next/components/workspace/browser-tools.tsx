"use client";

import { useEffect, useEffectEvent } from "react";
import { useWorkspace } from "./state";

interface BrowserModelContext {
  registerTool(tool: {
    name: string;
    description: string;
    inputSchema: object;
    annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
    execute: (value: unknown) => unknown;
  }, options: { signal: AbortSignal }): unknown;
}

export function BrowserTools({ enabled }: { enabled: boolean }) {
  const workspace = useWorkspace();
  const available = Boolean(workspace.state);
  const read = useEffectEvent(() => ({ tasks: structuredClone(workspace.state?.tasks ?? []) }));
  const update = useEffectEvent(async (input: unknown) => {
    if (!input || typeof input !== "object" || !("taskId" in input) || !("stepId" in input) || !("completed" in input) ||
        typeof input.taskId !== "string" || typeof input.stepId !== "string" || typeof input.completed !== "boolean") throw new Error("Invalid input");
    const { taskId, stepId, completed } = input;
    const error = await workspace.mutate((draft) => {
      const step = draft.tasks.find((task) => task.id === taskId)?.steps.find((step) => step.id === stepId);
      if (!step) throw new Error("Step not found");
      step.done = completed;
    });
    if (error) throw new Error("Unable to save change");
    return { completed };
  });

  useEffect(() => {
    const model = (document as Document & { modelContext?: BrowserModelContext }).modelContext;
    if (!enabled || !available || !model?.registerTool) return;
    const lifetime = new AbortController();
    const stop = () => lifetime.abort();
    window.addEventListener("pagehide", stop, { once: true });
    try {
      void Promise.resolve(model.registerTool({
        name: "get_study_plan", description: "Read the current assignments, deadlines, and checklist progress.",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        annotations: { readOnlyHint: true, untrustedContentHint: true },
        execute: () => {
          if (lifetime.signal.aborted) throw new Error("Workspace unavailable");
          return read();
        },
      }, { signal: lifetime.signal })).catch(() => undefined);
      void Promise.resolve(model.registerTool({
        name: "set_study_step_completed", description: "Save a completion status for one existing checklist step and update the visible workspace.",
        inputSchema: { type: "object", properties: { taskId: { type: "string" }, stepId: { type: "string" }, completed: { type: "boolean" } },
          required: ["taskId", "stepId", "completed"], additionalProperties: false },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute: (value) => {
          if (lifetime.signal.aborted) throw new Error("Workspace unavailable");
          return update(value);
        },
      }, { signal: lifetime.signal })).catch(() => undefined);
    } catch {
      stop();
    }
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [available, enabled]);
  return null;
}
