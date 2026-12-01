# Data Contract

Source of truth for the Client Project Tracker demo app. This document is
written before any implementation code and is the contract sub-agents must
follow.

## Tables

Every table uses an integer identity primary key (`id`) plus a separate,
unique `uuid` column (`gen_random_uuid()`). The integer `id` is the internal
key used by foreign keys and RPCs; `uuid` is the stable public identifier used
by external callers (e.g. the Edge Function).

### projects

| Column      | Type      | Constraints                                                        |
| ----------- | --------- | ------------------------------------------------------------------ |
| id          | integer   | PK, generated always as identity                                   |
| uuid        | uuid      | NOT NULL, UNIQUE, default gen_random_uuid()                        |
| name        | text      | NOT NULL                                                           |
| client      | text      | NOT NULL                                                           |
| description | text      | nullable                                                           |
| deadline    | date      | nullable                                                           |
| status      | text      | NOT NULL, default 'planning'; enum of `planning`, `in_progress`, `on_hold`, `completed` |
| created_at  | timestamptz| NOT NULL, default now()                                            |
| updated_at  | timestamptz| NOT NULL, default now()                                            |

### milestones

| Column       | Type      | Constraints                                  |
| ------------ | --------- | --------------------------------------------- |
| id           | integer   | PK, generated always as identity              |
| uuid         | uuid      | NOT NULL, UNIQUE, default gen_random_uuid()    |
| project_id   | integer   | NOT NULL, FK -> projects.id ON DELETE CASCADE |
| title        | text      | NOT NULL                                     |
| due_date     | date      | nullable                                     |
| completed_at| timestamptz| nullable                                    |

### status_events

| Column       | Type      | Constraints                                  |
| ------------ | --------- | --------------------------------------------- |
| id           | integer   | PK, generated always as identity              |
| uuid         | uuid      | NOT NULL, UNIQUE, default gen_random_uuid()    |
| project_id   | integer   | NOT NULL, FK -> projects.id                  |
| from_status | text      | NOT NULL                                     |
| to_status   | text      | NOT NULL                                     |
| note         | text      | nullable                                     |
| created_at  | timestamptz| NOT NULL, default now()                     |

- Append-only: no UPDATE or DELETE policy on status_events.

## RPC Functions

### change_project_status(p_project_id integer, p_to_status text, p_note text)

`p_project_id` is the integer `projects.id`. Returns the inserted
`status_events` row (PostgREST returns it as a one-element array).

Runs in a single transaction:
1. Validate `p_to_status` is one of the allowed statuses; otherwise raise a
   clear error, e.g. `Invalid status: <value>`.
2. Load the project; raise a clear error if it does not exist.
3. Reject no-op changes (current status equals `p_to_status`) with a clear
   error, e.g. `No status change: <from> -> <to>`.
4. Update `projects.status = p_to_status` and `projects.updated_at = now()`.
5. Insert the `status_events` row (`from_status` = previous status, `to_status`,
   `note`, `created_at = now()`).
6. Return the inserted event row (return the inserted row itself, not a
   re-query of the latest row).

### get_summary()

Optional. The client computes the summary from the loaded projects
(`total`, `by_status`, `by_health`, `at_risk_or_critical`) unless a SQL
implementation proves simpler. No contract requirement to ship it.

## Edge Function: ai-summary

- Trigger: HTTP POST
- Request body: `{ "projectId": string }` — the project's **public `uuid`**
  (not the integer `id`).
- Response body: `{ "summary": string, "source": "ai" | "fallback" }`
- Behavior: resolve the project by `uuid`, load its milestones and recent
  status events (via the project's integer `id`), then make ONE LLM call (API
  key stored as a Supabase secret, never in frontend code). On failure, timeout
  (10s), or missing key, return a template-based summary with
  `source: "fallback"`. Never return a 500 for an AI failure.

## Shared TypeScript Types

- Generated into `src/types/database.ts` via `supabase gen types typescript`.
- `id` / `project_id` are `number`; `uuid` is `string`.
- Status union: `"planning" | "in_progress" | "on_hold" | "completed"`
- Health union: `"completed" | "paused" | "critical" | "at_risk" | "on_track"`

## RLS (demo setup)

RLS enabled on all tables. With no auth, the anon role is allowed:
- SELECT / INSERT / UPDATE on `projects`
- SELECT / INSERT / UPDATE on `milestones`
- SELECT / INSERT on `status_events`

`status_events` remains append-only (no UPDATE / DELETE policy).

Demo-only tradeoff: this permissive setup must be documented in the README and
real per-user policies would scope rows by authenticated user id.
