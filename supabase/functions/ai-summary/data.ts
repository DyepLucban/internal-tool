import type { Client } from "./types.ts";

// Loads the context the AI summary is generated from: the project itself, its
// milestones, and the recent status history.
//
// `projectId` is the project's public uuid. Milestones and status events are
// keyed by the project's integer id.

export type Milestone = {
  id: number;
  uuid: string;
  project_id: number;
  title: string;
  due_date: string | null;
  completed_at: string | null;
};

export type StatusEvent = {
  id: number;
  uuid: string;
  project_id: number;
  from_status: string;
  to_status: string;
  note: string | null;
  created_at: string;
};

export type ProjectContext = {
  project: {
    id: number;
    uuid: string;
    name: string;
    client: string;
    description: string | null;
    deadline: string | null;
    status: string;
    created_at: string;
    updated_at: string;
  } | null;
  milestones: Milestone[];
  recent_events: StatusEvent[];
};

export async function getProjectContext(
  supabase: Client,
  projectId: string,
): Promise<ProjectContext> {
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("uuid", projectId)
    .maybeSingle();

  if (projectError) throw projectError;
  if (!project) {
    return { project: null, milestones: [], recent_events: [] };
  }

  const [{ data: milestones, error: milestonesError }, { data: events, error: eventsError }] =
    await Promise.all([
      supabase
        .from("milestones")
        .select("*")
        .eq("project_id", project.id)
        .order("due_date", { ascending: true }),
      supabase
        .from("status_events")
        .select("*")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (milestonesError) throw milestonesError;
  if (eventsError) throw eventsError;

  return {
    project,
    milestones: milestones ?? [],
    recent_events: events ?? [],
  };
}
