import { assertEquals } from "https://deno.land/std@0.224.0/testing/asserts.ts";
import { buildFallbackSummary, generateSummary } from "./ai.ts";
import type { ProjectContext } from "./data.ts";

function context(overrides: Partial<ProjectContext> = {}): ProjectContext {
  return {
    project: {
      id: 1,
      uuid: "00000000-0000-0000-0000-000000000001",
      name: "Wind Farm Monitoring",
      client: "Kestrel Energy",
      description: "IoT sensor telemetry.",
      deadline: "2026-12-15",
      status: "in_progress",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-21T00:00:00Z",
    },
    milestones: [
      {
        id: 1,
        uuid: "00000000-0000-0000-0000-000000000002",
        project_id: 1,
        title: "Sensor array installed",
        due_date: "2026-12-01",
        completed_at: "2026-11-19T00:00:00Z",
      },
      {
        id: 2,
        uuid: "00000000-0000-0000-0000-000000000003",
        project_id: 1,
        title: "Data ingestion pipeline",
        due_date: "2026-12-20",
        completed_at: null,
      },
    ],
    recent_events: [
      {
        id: 1,
        uuid: "00000000-0000-0000-0000-000000000004",
        project_id: 1,
        from_status: "planning",
        to_status: "in_progress",
        note: "Kickoff complete",
        created_at: "2026-11-21T00:00:00Z",
      },
    ],
    ...overrides,
  };
}

Deno.test("fallback summary is a non-empty string for a real project", () => {
  const result = buildFallbackSummary(context());
  assertEquals(typeof result, "string");
  assertEquals(result.length > 0, true);
});

Deno.test("fallback summary mentions project, milestones and status", () => {
  const summary = buildFallbackSummary(context());
  assertEquals(summary.includes("Wind Farm Monitoring"), true);
  assertEquals(summary.includes("Kestrel Energy"), true);
  assertEquals(summary.includes("in progress"), true);
  assertEquals(summary.includes("1 of 2 milestones completed"), true);
});

Deno.test("generateSummary returns fallback when the API key is missing", async () => {
  Deno.env.set("OPENAI_API_KEY", "");
  const result = await generateSummary(context());
  assertEquals(result.source, "fallback");
  assertEquals(typeof result.summary, "string");
  Deno.env.delete("OPENAI_API_KEY");
});

Deno.test("generateSummary falls back when the upstream LLM call fails", async () => {
  Deno.env.set("OPENAI_API_KEY", "test-key");
  const fetchImpl = (() =>
    Promise.resolve(new Response("upstream boom", { status: 500 }))) as typeof fetch;

  const result = await generateSummary(context(), { fetchImpl });

  assertEquals(result.source, "fallback");
  assertEquals(result.summary.includes("Wind Farm Monitoring"), true);
  Deno.env.delete("OPENAI_API_KEY");
});

Deno.test("generateSummary falls back on a malformed LLM response", async () => {
  Deno.env.set("OPENAI_API_KEY", "test-key");
  const fetchImpl = (() =>
    Promise.resolve(
      new Response(JSON.stringify({ choices: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )) as typeof fetch;

  const result = await generateSummary(context(), { fetchImpl });

  assertEquals(result.source, "fallback");
  assertEquals(typeof result.summary, "string");
  Deno.env.delete("OPENAI_API_KEY");
});

Deno.test("generateSummary falls back when the LLM call times out", async () => {
  Deno.env.set("OPENAI_API_KEY", "test-key");
  const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("Aborted", "AbortError")),
      );
    })) as typeof fetch;

  const result = await generateSummary(context(), { fetchImpl: slowFetch, timeoutMs: 25 });

  assertEquals(result.source, "fallback");
  assertEquals(result.summary.includes("Wind Farm Monitoring"), true);
  Deno.env.delete("OPENAI_API_KEY");
});
