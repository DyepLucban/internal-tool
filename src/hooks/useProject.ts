import { useCallback, useEffect, useState } from "react";
import { useAsync } from "./useAsync";
import { fetchTrackedProject, setMilestoneCompleted } from "../lib/api";
import type { MilestoneRow } from "../lib/api";

export function useProject(id: number | undefined) {
  const { state, refetch } = useAsync(
    useCallback(() => fetchTrackedProject(id ?? 0), [id]),
  );

  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [toggleError, setToggleError] = useState<Error | null>(null);
  const project = state.status === "success" ? state.data : null;

  useEffect(() => {
    if (state.status === "success" && state.data) {
      setMilestones(state.data.milestones);
    }
  }, [state]);

  const toggleMilestone = useCallback(
    async (milestoneId: number) => {
      const target = milestones.find((m) => m.id === milestoneId);
      if (!target) return;

      const nextCompleted = target.completed_at == null;
      const previousCompletedAt = target.completed_at;
      setToggleError(null);
      setMilestones((prev) =>
        prev.map((m) =>
          m.id === milestoneId
            ? { ...m, completed_at: nextCompleted ? new Date().toISOString() : null }
            : m,
        ),
      );

      try {
        await setMilestoneCompleted(milestoneId, nextCompleted);
      } catch (e: unknown) {
        setToggleError(e instanceof Error ? e : new Error("Failed to update milestone."));
        // Revert the optimistic update, restoring the exact previous timestamp.
        setMilestones((prev) =>
          prev.map((m) =>
            m.id === milestoneId ? { ...m, completed_at: previousCompletedAt } : m,
          ),
        );
      }
    },
    [milestones],
  );

  return { state, project, milestones, toggleMilestone, refetch, toggleError };
}
