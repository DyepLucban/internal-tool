import { createClient } from "@supabase/supabase-js";
import type { Database } from "../types/database";

// Supabase client wiring for the Client Project Tracker demo app.
// Uses the generated types from src/types/database.ts (see docs/data-contract.md).
// Credentials come from Vite env vars; copy .env.example to .env and fill them
// in. Treating empty strings as missing avoids createClient("", "") throwing an
// opaque error at import time.

function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and fill in your Supabase project values.`,
    );
  }
  return value;
}

export const supabase = createClient<Database>(
  requireEnv(import.meta.env.VITE_SUPABASE_URL, "VITE_SUPABASE_URL"),
  requireEnv(import.meta.env.VITE_SUPABASE_ANON_KEY, "VITE_SUPABASE_ANON_KEY"),
);
