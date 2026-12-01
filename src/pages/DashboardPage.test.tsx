import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./DashboardPage";
import { fetchTrackedProjects } from "../lib/api";
import type { MilestoneRow, ProjectRow, StatusEventRow, TrackedProject } from "../lib/api";

vi.mock("../lib/api", () => ({
  fetchTrackedProjects: vi.fn(),
}));

const mockedFetch = vi.mocked(fetchTrackedProjects);

function makeTracked(overrides: {
  project?: Partial<ProjectRow>;
  milestones?: MilestoneRow[];
  events?: StatusEventRow[];
} = {}): TrackedProject {
  return {
    project: {
      id: 1,
      uuid: "00000000-0000-0000-0000-000000000101",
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

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("shows a loading state while projects are being fetched", () => {
    mockedFetch.mockReturnValue(new Promise(() => {}));
    render(<DashboardPage />);
    expect(screen.getByText("Loading projects…")).toBeTruthy();
  });

  it("shows an error state with a retry action", async () => {
    mockedFetch.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    render(<DashboardPage />);
    expect(await screen.findByText("Something went wrong.")).toBeTruthy();
    expect(screen.getByText("boom")).toBeTruthy();
    await user.click(screen.getByText("Try again"));
    await waitFor(() => expect(mockedFetch).toHaveBeenCalledTimes(2));
  });

  it("shows an empty state when there are no projects", async () => {
    mockedFetch.mockResolvedValue([]);
    render(<DashboardPage />);
    expect(await screen.findByText("No projects yet")).toBeTruthy();
  });

  it("renders the project table once projects are loaded", async () => {
    mockedFetch.mockResolvedValue([
      makeTracked({
        milestones: [
          { id: 1, uuid: "00000000-0000-0000-0000-000000000201", project_id: 1, title: "Sensor array", due_date: null, completed_at: "2026-11-21T12:00:00Z" },
          { id: 2, uuid: "00000000-0000-0000-0000-000000000202", project_id: 1, title: "Ingestion", due_date: null, completed_at: null },
        ],
      }),
    ]);
    render(<DashboardPage />);
    expect(await screen.findByText("Wind Farm Monitoring")).toBeTruthy();
    const table = screen.getByRole("table");
    expect(within(table).getByText("In progress")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
  });

  it("shows 'No milestones' when a project has no milestones", async () => {
    mockedFetch.mockResolvedValue([makeTracked({ milestones: [] })]);
    render(<DashboardPage />);
    expect(await screen.findByText("Wind Farm Monitoring")).toBeTruthy();
    expect(screen.getByText("No milestones")).toBeTruthy();
  });
});
