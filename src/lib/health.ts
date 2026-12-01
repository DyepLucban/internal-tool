// Health rules for the Client Project Tracker demo app.
//
// Source of truth: docs/data-contract.md and docs/review-rules.md.
// - First matching rule wins; rules are evaluated strictly in order.
// - `today` is a parameter (not `new Date()`) so tests are deterministic.

export type Health = "completed" | "paused" | "critical" | "at_risk" | "on_track";

export type HealthResult = {
  health: Health;
  completed: boolean;
  paused: boolean;
  critical: boolean;
  at_risk: boolean;
  on_track: boolean;
};

/** Structural subset of a `projects` row used by the health rules. */
export type HealthProject = {
  status?: string | null;
  deadline?: string | null;
};

/** Structural subset of a `milestones` row used by the health rules. */
export type HealthMilestone = {
  due_date?: string | null;
  completed_at?: string | null;
};

const MS_PER_DAY = 86_400_000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseDay(value: string): Date {
  const [year, month, day] = value.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

/** Whole days from `from` to `to` (negative when `from` is after `to`). */
function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY);
}

export const HEALTH_LABELS: Record<Health, string> = {
  completed: "Completed",
  paused: "Paused",
  critical: "Critical",
  at_risk: "At risk",
  on_track: "On track",
};

function result(health: Health): HealthResult {
  return {
    health,
    completed: health === "completed",
    paused: health === "paused",
    critical: health === "critical",
    at_risk: health === "at_risk",
    on_track: health === "on_track",
  };
}

/**
 * Compute the health of a single project.
 *
 * Rules, first match wins:
 * 1. status = completed                 -> completed
 * 2. status = on_hold                   -> paused
 * 3. deadline is before today          -> critical
 * 4. any incomplete milestone overdue by more than 7 days -> critical
 * 5. any incomplete milestone overdue by 1-7 days            -> at_risk
 * 6. deadline within 7 days AND progress < 80%             -> at_risk
 * 7. no status event or update in the last 14 days        -> at_risk
 * 8. otherwise                                             -> on_track
 *
 * Progress = completed milestones / total milestones * 100; `null` with zero
 * milestones (rules 4, 5 and 6 are skipped in that case).
 */
export function computeHealth(
  project: HealthProject | null | undefined,
  milestones: HealthMilestone[] | null | undefined,
  lastEventAt: string | null | undefined,
  today: Date,
): HealthResult {
  const status = project?.status ?? null;

  if (status === "completed") return result("completed");
  if (status === "on_hold") return result("paused");

  const deadline = project?.deadline ?? null;
  // Days until the deadline: negative when the deadline is before today.
  const daysUntilDeadline = deadline ? daysBetween(startOfDay(today), parseDay(deadline)) : null;

  const list = milestones ?? [];
  const total = list.length;
  const completedCount = list.filter((m) => m.completed_at != null).length;
  const progress = total > 0 ? (completedCount / total) * 100 : null;

  const overdueDays = (m: HealthMilestone): number => {
    // Whole days between the due date and today; overdue when positive.
    if (!m.due_date || m.completed_at) return 0;
    const days = daysBetween(parseDay(m.due_date), startOfDay(today));
    return days > 0 ? days : 0;
  };

  if (daysUntilDeadline !== null && daysUntilDeadline < 0) return result("critical");

  if (progress !== null) {
    const hasCriticalOverdue = list.some((m) => !m.completed_at && overdueDays(m) > 7);
    if (hasCriticalOverdue) return result("critical");

    const hasAtRiskOverdue = list.some((m) => !m.completed_at && overdueDays(m) > 0 && overdueDays(m) <= 7);
    if (hasAtRiskOverdue) return result("at_risk");

    if (daysUntilDeadline !== null && daysUntilDeadline <= 7 && progress < 80) return result("at_risk");
  }

  const ageDays = lastEventAt ? daysBetween(startOfDay(new Date(lastEventAt)), startOfDay(today)) : null;
  if (ageDays === null || ageDays > 14) return result("at_risk");

  return result("on_track");
}
