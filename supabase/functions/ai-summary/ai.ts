import type { ProjectContext } from "./data.ts";

// One LLM call to produce the project summary. Everything that can fail —
// missing key, upstream error, timeout, malformed response — degrades to a
// template-based summary with source "fallback". The AI path can never surface
// a 500 to the caller.

export type SummarySource = "ai" | "fallback";

export type GeneratedSummary = {
  summary: string;
  source: SummarySource;
};

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";
const MAX_OUTPUT_TOKENS = 500;
const TIMEOUT_MS = 10_000;

const STATUS_LABELS: Record<string, string> = {
  planning: "planning",
  in_progress: "in progress",
  on_hold: "on hold",
  completed: "completed",
};

// Deterministic, template-based summary used whenever the LLM path is not
// available. Kept free of randomness so fallbacks are stable and testable.
export function buildFallbackSummary(ctx: ProjectContext): string {
  const project = ctx.project;
  if (!project) return "";

  const milestones = ctx.milestones ?? [];
  const completed = milestones.filter((m) => m.completed_at).length;
  const incomplete = milestones
    .filter((m) => !m.completed_at)
    .sort((a, b) => (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"));
  const next = incomplete[0];

  const parts: string[] = [
    `${project.name} for ${project.client} is currently ${STATUS_LABELS[project.status] ?? project.status}.`,
  ];

  if (milestones.length > 0) {
    parts.push(`${completed} of ${milestones.length} milestones completed.`);
    if (next) {
      parts.push(
        `Next milestone: ${next.title}${next.due_date ? ` (due ${next.due_date})` : ""}.`
      );
    }
  } else {
    parts.push("No milestones are tracked yet.");
  }

  if (project.deadline) {
    parts.push(`Deadline: ${project.deadline}.`);
  }

  if (ctx.recent_events && ctx.recent_events.length > 0) {
    const last = ctx.recent_events[0];
    parts.push(
      `Last status update: ${last.from_status} -> ${last.to_status}${last.note ? ` (${last.note})` : ""}.`
    );
  }

  return parts.join(" ");
}

export type SummaryOptions = {
  /** Injectable for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
  /** Override the 10s timeout; injectable for tests. */
  timeoutMs?: number;
};

export async function generateSummary(
  ctx: ProjectContext,
  options: SummaryOptions = {},
): Promise<GeneratedSummary> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");

  if (!apiKey) {
    return { summary: buildFallbackSummary(ctx), source: "fallback" };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);

  try {
    const upstream = await fetchImpl(OPENAI_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content:
              "You are the project summary assistant for the Client Project Tracker demo. Write a concise, professional status summary for the project owner. Base the summary only on the provided project context.",
          },
          {
            role: "user",
            content: JSON.stringify({
              project: ctx.project,
              milestones: ctx.milestones,
              recent_status_events: ctx.recent_events,
            }),
          },
        ],
        temperature: 0.2,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      console.error(`OpenAI responded ${upstream.status}: ${detail.slice(0, 500)}`);
      return { summary: buildFallbackSummary(ctx), source: "fallback" };
    }

    const completion = await upstream.json();
    const text = completion?.choices?.[0]?.message?.content;

    if (!text || typeof text !== "string") {
      return { summary: buildFallbackSummary(ctx), source: "fallback" };
    }

    return { summary: text, source: "ai" };
  } catch (error) {
    // Timeouts, network failures, malformed JSON — all degrade to fallback.
    console.error("AI summary failed, using fallback:", String(error));
    return { summary: buildFallbackSummary(ctx), source: "fallback" };
  } finally {
    clearTimeout(timer);
  }
}
