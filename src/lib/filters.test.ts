import { describe, expect, it } from "vitest";
import {
  HEALTH_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  filterProjects,
  toFilterableProject,
} from "./filters";
import type { TrackedProject } from "./api";

const PROJECT_ID = 1;
const PROJECT_UUID = "00000000-0000-0000-0000-000000000101";

function makeTracked(overrides: {
  project?: Partial<TrackedProject["project"]>;
  milestones?: TrackedProject["milestones"];
  events?: TrackedProject["events"];
} = {}): TrackedProject {
  return {
    project: {
      id: PROJECT_ID,
      uuid: PROJECT_UUID,
      name: "Wind Farm Monitoring",
      client: "Kestrel Energy",
      description: null,
      deadline: "2026-12-15",
      status: "in_progress",
      created_at: "2026-09-01T09:00:00Z",
      updated_at: "2026-11-21T09:00:00Z",
      ...overrides.project,
    },
    milestones: overrides.milestones ?? [],
    events: overrides.events ?? [],
  };
}

describe("toFilterableProject", () => {
  it("derives progress as null when there are no milestones", () => {
    const tracked = makeTracked({ milestones: [] });
    expect(toFilterableProject(tracked).progress).toBeNull();
  });

  it("derives progress as the percentage of completed milestones", () => {
    const tracked = makeTracked({
      milestones: [
        { id: 1, uuid: "00000000-0000-0000-0000-000000000201", project_id: PROJECT_ID, title: "One", due_date: null, completed_at: "2026-11-01T00:00:00Z" },
        { id: 2, uuid: "00000000-0000-0000-0000-000000000202", project_id: PROJECT_ID, title: "Two", due_date: null, completed_at: null },
      ],
    });
    expect(toFilterableProject(tracked).progress).toBe(50);
  });

  it("carries the integer project id through to the filterable view", () => {
    expect(toFilterableProject(makeTracked()).id).toBe(PROJECT_ID);
  });
});

describe("filterProjects", () => {
  const projects = [
    { id: 1, name: "Alpha", client: "Kestrel Energy", status: "in_progress" as const, health: "on_track" as const, progress: 50 },
    { id: 2, name: "Beta", client: "Lumen Health", status: "on_hold" as const, health: "paused" as const, progress: null },
    { id: 3, name: "Gamma", client: "Kestrel Energy", status: "completed" as const, health: "completed" as const, progress: 100 },
  ];

  it("returns all projects when no filters are set", () => {
    expect(filterProjects(projects, { client: "", status: "", health: "" }).length).toBe(3);
  });

  it("filters by client", () => {
    const result = filterProjects(projects, { client: "Kestrel Energy", status: "", health: "" });
    expect(result.length).toBe(2);
    expect(result.map((p) => p.id)).toEqual([1, 3]);
  });

  it("filters by status", () => {
    const result = filterProjects(projects, { client: "", status: "on_hold", health: "" });
    expect(result.length).toBe(1);
    expect(result[0]?.id).toBe(2);
  });

  it("filters by health", () => {
    const result = filterProjects(projects, { client: "", status: "", health: "critical" });
    expect(result.length).toBe(0);
  });

  it("combines client, status and health filters", () => {
    const result = filterProjects(projects, {
      client: "Kestrel Energy",
      status: "completed",
      health: "completed",
    });
    expect(result.length).toBe(1);
    expect(result[0]?.id).toBe(3);
  });

  it("exposes the expected option lists", () => {
    expect(STATUS_OPTIONS.length).toBe(4);
    expect(Object.keys(STATUS_LABELS)).toHaveLength(4);
    expect(HEALTH_OPTIONS.length).toBe(5);
  });
});
