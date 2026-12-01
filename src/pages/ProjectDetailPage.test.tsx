import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectDetailPage } from "./ProjectDetailPage";
import {
  changeProjectStatus,
  fetchTrackedProject,
  generateClientUpdate,
  setMilestoneCompleted,
} from "../lib/api";
import type { MilestoneRow, ProjectRow, StatusEventRow, TrackedProject } from "../lib/api";

vi.mock("../lib/api", () => ({
  fetchTrackedProject: vi.fn(),
  changeProjectStatus: vi.fn(),
  generateClientUpdate: vi.fn(),
  setMilestoneCompleted: vi.fn(),
}));

const mockedFetchProject = vi.mocked(fetchTrackedProject);
const mockedGenerate = vi.mocked(generateClientUpdate);
const mockedSetMilestone = vi.mocked(setMilestoneCompleted);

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
      description: "IoT sensor and telemetry pipeline.",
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

describe("ProjectDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("shows a loading state while the project is being fetched", () => {
    mockedFetchProject.mockReturnValue(new Promise(() => {}));
    render(<ProjectDetailPage projectId={1} />);
    expect(screen.getByText("Loading project…")).toBeTruthy();
  });

  it("shows an error state with a retry action", async () => {
    mockedFetchProject.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    render(<ProjectDetailPage projectId={1} />);
    expect(await screen.findByText("Something went wrong.")).toBeTruthy();
    await user.click(screen.getByText("Try again"));
  });

  it("shows a not-found state for an unknown project", async () => {
    mockedFetchProject.mockResolvedValue(null);
    render(<ProjectDetailPage projectId={999} />);
    expect(await screen.findByText("Project not found")).toBeTruthy();
  });

  it("generates a client update and shows the fallback label when the source is fallback", async () => {
    mockedFetchProject.mockResolvedValue(
      makeTracked({
        milestones: [
          { id: 1, uuid: "00000000-0000-0000-0000-000000000201", project_id: 1, title: "Sensor array", due_date: null, completed_at: "2026-11-21T12:00:00Z" },
          { id: 2, uuid: "00000000-0000-0000-0000-000000000202", project_id: 1, title: "Ingestion", due_date: null, completed_at: null },
        ],
      }),
    );
    mockedGenerate.mockResolvedValue({ summary: "Client update summary text.", source: "fallback" });
    const user = userEvent.setup();
    render(<ProjectDetailPage projectId={1} />);

    expect(await screen.findByText("Wind Farm Monitoring")).toBeTruthy();
    await user.click(screen.getByText("Generate client update"));
    expect(await screen.findByText("Client update summary text.")).toBeTruthy();
    expect(screen.getByText(/Source: fallback/)).toBeTruthy();
  });

  it("does not show the fallback label when the source is ai", async () => {
    mockedFetchProject.mockResolvedValue(makeTracked());
    mockedGenerate.mockResolvedValue({ summary: "AI summary text.", source: "ai" });
    const user = userEvent.setup();
    render(<ProjectDetailPage projectId={1} />);
    await user.click(await screen.findByText("Generate client update"));
    expect(await screen.findByText("AI summary text.")).toBeTruthy();
    expect(screen.queryByText(/Source: fallback/)).toBeNull();
  });

  it("toggles a milestone and persists the change", async () => {
    mockedFetchProject.mockResolvedValue(
      makeTracked({
        milestones: [
          {
            id: 1,
            uuid: "00000000-0000-0000-0000-000000000201",
            project_id: 1,
            title: "Sensor array",
            due_date: null,
            completed_at: "2026-11-21T12:00:00Z",
          },
        ],
      }),
    );
    mockedSetMilestone.mockResolvedValue({
      id: 1,
      uuid: "00000000-0000-0000-0000-000000000201",
      project_id: 1,
      title: "Sensor array",
      due_date: null,
      completed_at: null,
    });
    const user = userEvent.setup();
    render(<ProjectDetailPage projectId={1} />);

    const checkbox = (await screen.findByRole("checkbox")) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    await user.click(checkbox);

    await waitFor(() => expect(mockedSetMilestone).toHaveBeenCalledWith(1, false));
    await waitFor(() => expect(checkbox.checked).toBe(false));
  });

  it("reverts the milestone toggle when the update fails", async () => {
    mockedFetchProject.mockResolvedValue(
      makeTracked({
        milestones: [
          {
            id: 1,
            uuid: "00000000-0000-0000-0000-000000000201",
            project_id: 1,
            title: "Sensor array",
            due_date: null,
            completed_at: "2026-11-21T12:00:00Z",
          },
        ],
      }),
    );
    mockedSetMilestone.mockRejectedValue(new Error("update failed"));
    const user = userEvent.setup();
    render(<ProjectDetailPage projectId={1} />);

    const checkbox = (await screen.findByRole("checkbox")) as HTMLInputElement;
    await user.click(checkbox);

    await waitFor(() => expect(checkbox.checked).toBe(true));
    expect(await screen.findByText(/update failed/)).toBeTruthy();
  });
});
