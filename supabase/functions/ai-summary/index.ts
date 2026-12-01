import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, errorMessage, json } from "./http.ts";
import type { Client } from "./types.ts";
import { getProjectContext } from "./data.ts";
import { generateSummary } from "./ai.ts";

// Edge Function: ai-summary
// POST { "projectId": "<uuid>" } -> { "summary": "...", "source": "ai" | "fallback" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  // Browsers preflight cross-origin POSTs (which is what functions.invoke
  // sends) with an OPTIONS request — has to be answered before the real one.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Use POST." }, 405);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!
  );

  let body: { projectId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Body must be JSON." }, 400);
  }

  const projectId = body?.projectId;
  if (typeof projectId !== "string" || !projectId) {
    return json({ error: "projectId is required." }, 400);
  }
  if (!UUID_RE.test(projectId)) {
    return json({ error: "projectId must be a UUID." }, 400);
  }

  try {
    const ctx = await getProjectContext(supabase, projectId);
    if (!ctx.project) {
      return json({ error: "Project not found." }, 404);
    }

    const { summary, source } = await generateSummary(ctx);
    return json({ summary, source });
  } catch (error) {
    return json({ error: errorMessage(error) }, 500);
  }
});
