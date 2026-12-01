import { computeHealth, type Health } from "./health";
import type { TrackedProject } from "./api";

export const STATUS_OPTIONS = ["planning", "in_progress", "on_hold", "completed"] as const;
export type StatusValue = (typeof STATUS_OPTIONS)[number];

export const STATUS_LABELS: Record<StatusValue, string> = {
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  completed: "Completed",
};

export const HEALTH_OPTIONS: Health[] = ["completed", "paused", "critical", "at_risk", "on_track"];

export type ProjectFilters = {
  /** Client name; empty string means "all clients". */
  client: string;
  /** Status; empty string means "all statuses". */
  status: StatusValue | "";
  /** Health; empty string means "all healths". */
  health: Health | "";
};

export type FilterableProject = {
  id: number;
  name: string;
  client: string;
  status: StatusValue;
  health: Health;
  progress: number | null;
};

/**
 * Latest activity timestamp for rule 7 ("no status event or update in the last
 * 14 days"): the newer of the last status event and the project's own
 * `updated_at`.
 */
export function lastActivityAt(
  project: { updated_at: string },
  events: { created_at: string }[],
): string | null {
  const latestEvent = events[0]?.created_at ?? null;
  if (!latestEvent) return project.updated_at;
  return latestEvent > project.updated_at ? latestEvent : project.updated_at;
}

export function toFilterableProject(tracked: TrackedProject): FilterableProject {
  const completed = tracked.milestones.filter((m) => m.completed_at != null).length;
  const progress =
    tracked.milestones.length > 0
      ? Math.round((completed / tracked.milestones.length) * 100)
      : null;

  const lastEventAt = lastActivityAt(tracked.project, tracked.events);
  const health = computeHealth(tracked.project, tracked.milestones, lastEventAt, new Date()).health;

  return {
    id: tracked.project.id,
    name: tracked.project.name,
    client: tracked.project.client,
    status: tracked.project.status,
    health,
    progress,
  };
}

export function filterProjects(
  projects: FilterableProject[],
  filters: ProjectFilters,
): FilterableProject[] {
  const client = filters.client.trim().toLowerCase();
  return projects.filter((p) => {
    if (client && p.client.toLowerCase() !== client) return false;
    if (filters.status && p.status !== filters.status) return false;
    if (filters.health && p.health !== filters.health) return false;
    return true;
  });
}
