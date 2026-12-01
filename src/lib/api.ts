import { supabase } from "./supabase";
import type { Database } from "../types/database";

export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type MilestoneRow = Database["public"]["Tables"]["milestones"]["Row"];
export type StatusEventRow = Database["public"]["Tables"]["status_events"]["Row"];
export type ProjectStatus = Database["public"]["Enums"]["project_status"];

export type TrackedProject = {
  project: ProjectRow;
  milestones: MilestoneRow[];
  /** Status events for the project, most recent first. */
  events: StatusEventRow[];
};

export type ClientUpdate = {
  summary: string;
  source: "ai" | "fallback";
};

// Data access layer for the Client Project Tracker demo app.
//
// Plain CRUD uses supabase-js table calls directly; status changes go through
// the `change_project_status` RPC and client updates through the `ai-summary`
// Edge Function, exactly as described in docs/data-contract.md.

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message ?? "Unknown Supabase error"}`);
}

function groupByProject<T extends { project_id: number }>(rows: T[]): Map<number, T[]> {
  const grouped = new Map<number, T[]>();
  for (const row of rows) {
    const list = grouped.get(row.project_id) ?? [];
    list.push(row);
    grouped.set(row.project_id, list);
  }
  return grouped;
}

function sortEventsDesc(events: StatusEventRow[]): StatusEventRow[] {
  return [...events].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function fetchTrackedProjects(): Promise<TrackedProject[]> {
  const [projectsRes, milestonesRes, eventsRes] = await Promise.all([
    supabase.from("projects").select("*").order("name", { ascending: true }),
    supabase.from("milestones").select("*"),
    supabase.from("status_events").select("*").order("created_at", { ascending: false }),
  ]);

  if (projectsRes.error) fail("Failed to load projects", projectsRes.error);
  if (milestonesRes.error) fail("Failed to load milestones", milestonesRes.error);
  if (eventsRes.error) fail("Failed to load status history", eventsRes.error);

  const milestonesByProject = groupByProject(milestonesRes.data ?? []);
  const eventsByProject = groupByProject(eventsRes.data ?? []);

  return (projectsRes.data ?? []).map((project) => ({
    project,
    milestones: milestonesByProject.get(project.id) ?? [],
    events: sortEventsDesc(eventsByProject.get(project.id) ?? []),
  }));
}

export async function fetchTrackedProject(projectId: number): Promise<TrackedProject | null> {
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) fail("Failed to load project", projectError);
  if (!project) return null;

  const [milestonesRes, eventsRes] = await Promise.all([
    supabase.from("milestones").select("*").eq("project_id", projectId),
    supabase
      .from("status_events")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
  ]);

  if (milestonesRes.error) fail("Failed to load milestones", milestonesRes.error);
  if (eventsRes.error) fail("Failed to load status history", eventsRes.error);

  return {
    project,
    milestones: milestonesRes.data ?? [],
    events: eventsRes.data ?? [],
  };
}

export async function changeProjectStatus(input: {
  projectId: number;
  toStatus: string;
  note: string;
}): Promise<StatusEventRow[]> {
  const { data, error } = await supabase.rpc("change_project_status", {
    p_project_id: input.projectId,
    p_to_status: input.toStatus,
    p_note: input.note,
  });

  if (error) fail("Status change failed", error);
  return data ?? [];
}

/** Persist a milestone completion toggle (plain UPDATE via supabase-js). */
export async function setMilestoneCompleted(
  milestoneId: number,
  completed: boolean,
): Promise<MilestoneRow> {
  const { data, error } = await supabase
    .from("milestones")
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq("id", milestoneId)
    .select()
    .single();

  if (error) fail("Failed to update milestone", error);
  if (!data) throw new Error("Failed to update milestone: no row returned");
  return data;
}

/**
 * Generate a client update for a project. The Edge Function identifies projects
 * by their public `uuid`, not the internal integer id.
 */
export async function generateClientUpdate(projectUuid: string): Promise<ClientUpdate> {
  const { data, error } = await supabase.functions.invoke("ai-summary", {
    body: { projectId: projectUuid },
  });

  if (error) fail("Failed to generate client update", error);

  const payload = data as Partial<ClientUpdate> | null;
  if (!payload || typeof payload.summary !== "string" || payload.summary.length === 0) {
    throw new Error("Failed to generate client update: empty response");
  }

  return {
    summary: payload.summary,
    source: payload.source === "ai" ? "ai" : "fallback",
  };
}
