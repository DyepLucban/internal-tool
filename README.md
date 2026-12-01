# Client Project Tracker

Small demo dashboard for tracking client projects, milestones, status history,
and an auto-computed health indicator.

- Frontend: React + TypeScript + Vite, talking directly to Supabase
  (`@supabase/supabase-js`). No custom API server.
- Backend: Supabase Postgres (schema, RLS, RPC) + one `ai-summary` Edge
  Function.
- Contract: [`docs/data-contract.md`](docs/data-contract.md) is the source of
  truth for tables, RPC signatures, and the Edge Function shape.
- Reviewer checklist: [`docs/review-rules.md`](docs/review-rules.md).

## Requirements

- Node.js 20+
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase` or
  use `npx supabase`)
- Docker (only for the optional local Supabase stack)
- A Supabase project (hosted) or the local stack
- An OpenAI API key for AI summaries (optional — the function falls back to a
  template summary when the key is missing or the call fails)

## Setup

### 1. Create / start Supabase

Hosted project: create one at <https://supabase.com/dashboard>, then link it:

```bash
supabase link --project-ref <your-project-ref>
```

Or run the local stack (Docker required; prints the local URL and anon key):

```bash
supabase start
```

### 2. Apply migrations and seed

```bash
# Hosted
supabase db push

# Local (reruns migrations + seed from scratch)
supabase db reset
```

The seed lives in `supabase/seed.sql` and covers every health state (zero
milestones, past deadline, a milestone 10 days overdue, on hold, completed)
using relative dates so the data stays fresh.

For a hosted project, apply the seed once with:

```bash
psql "$DATABASE_URL" -f supabase/seed.sql
```

(or paste `supabase/seed.sql` into the SQL editor).

### 3. Configure environment variables

```bash
cp .env.example .env
```

Fill in:

| Variable                 | Where to find it                                  |
| ------------------------ | ------------------------------------------------- |
| `VITE_SUPABASE_URL`      | Project Settings → API → **Project URL** (base URL only, e.g. `https://<ref>.supabase.co` — not the `/rest/v1` endpoint) |
| `VITE_SUPABASE_ANON_KEY` | Project Settings → API → anon/public (or publishable) key |

With the local stack, use the URL/key printed by `supabase start`.

### 4. AI summary secret + function

The LLM key is stored as a Supabase secret and never reaches the browser:

```bash
supabase secrets set OPENAI_API_KEY=sk-...
supabase functions deploy ai-summary
```

If the secret is missing, or the LLM call fails / times out (10s), the function
returns a template-based summary with `"source": "fallback"` and never a 500
for AI failures.

For this demo the function is served with `verify_jwt = false` and open CORS so
the browser's anon key can call it. Like the permissive RLS, that is demo-only:
production needs auth, rate limiting, and locked-down CORS.

### 5. Run the app

```bash
npm install
npm run dev
```

`npm run dev` starts Vite. `npm run dev:db` starts the local Supabase stack.

## Scripts

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                     |
| `npm run dev:db`    | Start the local Supabase stack                |
| `npm run build`     | Production build                              |
| `npm run preview`   | Preview the production build                  |
| `npm run typecheck` | `tsc --noEmit`                                |
| `npm test`          | Vitest unit/component tests                   |
| `npm run db:push`   | Push migrations to the linked Supabase project|
| `npm run db:reset`  | Reset the local DB, applying migrations + seed|
| `npm run gen:types` | Regenerate `src/types/database.ts`            |

## Data model (summary)

Every table uses an **integer identity primary key** (`id`) plus a separate,
unique **`uuid`** column (`gen_random_uuid()`). The integer id is the internal
key used by foreign keys, routes, and RPCs; the `uuid` is the stable public
identifier used by the `ai-summary` Edge Function.

`projects` (name, client, description, deadline, status), `milestones`
(project_id, title, due_date, completed_at), and `status_events` (append-only
history: from_status, to_status, note, created_at). Full details, including RLS
and RPC signatures, are in [`docs/data-contract.md`](docs/data-contract.md).

`change_project_status(p_project_id, p_to_status, p_note)` takes the integer
project id, validates the target status, rejects no-op changes, updates the
project, and inserts the history row in a single transaction. The `ai-summary`
function instead accepts the project's `uuid` as `projectId`.

## Health rules

`computeHealth(project, milestones, lastEventAt, today)` in
[`src/lib/health.ts`](src/lib/health.ts) is a pure function. Results are never
stored. Rules are evaluated in order; first match wins:

1. `status = completed` → **completed**
2. `status = on_hold` → **paused**
3. deadline before today → **critical**
4. any incomplete milestone overdue by more than 7 days → **critical**
5. any incomplete milestone overdue by 1–7 days → **at_risk**
6. deadline within 7 days AND progress < 80% → **at_risk**
7. no status event or update in the last 14 days → **at_risk**
8. otherwise → **on_track**

Progress = completed milestones / total milestones. With zero milestones,
progress is `null` (not 0) and rules 4–6 are skipped. `today` is a parameter so
tests are deterministic. Boundaries: a milestone overdue by exactly 7 days is
`at_risk`, 8+ days is `critical`; a deadline *today* is not `critical`; exactly
14 days since the last event is still `on_track`.

## RLS (demo tradeoff)

RLS is enabled on all tables. Because this demo has no auth, the anon role gets
intentionally permissive policies:

- `projects`: SELECT / INSERT / UPDATE
- `milestones`: SELECT / INSERT / UPDATE
- `status_events`: SELECT / INSERT only — append-only, no UPDATE or DELETE

**This is a demo-only tradeoff and must not ship to production.** With real
auth, policies would be scoped per user/organization, e.g.:

```sql
create policy "members can read their projects"
  on projects for select
  using (exists (
    select 1 from project_members m
    where m.project_id = projects.id and m.user_id = auth.uid()
  ));
```

and inserts/updates would check membership; status history would stay
append-only.

## Tests

```bash
npm test          # health rules, filters, health badge, page states
npm run typecheck
```

Edge Function checks (Deno):

```bash
deno test --allow-all supabase/functions/ai-summary/ai.test.ts
```

These cover all fallback paths: missing key, non-OK upstream response,
malformed LLM payload, and the timeout (via an injected fetch + timeout).
The frontend suite also covers milestone toggle persistence and revert.

Manual checks for `change_project_status` (also exercised live against the
local stack during verification):

| Case                | Expected result                                   |
| ------------------- | ------------------------------------------------- |
| invalid status      | clear `Invalid status: …` error, no state change  |
| same status         | clear `No status change: …` error (no-op rejected)|
| nonexistent project | clear `Project not found: …` error                |

## Troubleshooting

### `column "client" of relation "projects" does not exist`

The target database already had a `projects` table, so the migration's
`create table if not exists` skipped creating the new one and `seed.sql` could
not find `client`. Recreate the schema: run `supabase db reset` locally, or on a
disposable hosted project drop `status_events`, `milestones`, `projects`, and the
`project_status` type before reapplying the migration + seed.

### `{"message":"No API key found in request"}`

This comes from the Supabase API gateway, not Postgres: the HTTP request had no
`apikey` header.

- **App:** both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` must be set in
  `.env`. Vite reads `.env` only at startup, so restart `npm run dev` after
  editing it. Use the anon/publishable key — never the service-role/secret key.
  Local values are printed by `supabase status`.
- **Manual REST/RPC calls:** send both headers:

  ```bash
  curl "$SUPABASE_URL/rest/v1/projects?select=id" \
    -H "apikey: $SUPABASE_ANON_KEY" \
    -H "Authorization: Bearer $SUPABASE_ANON_KEY"
  ```

- **Edge Function:** it reads `SUPABASE_URL` / `SUPABASE_ANON_KEY` from its
  runtime. Hosted projects and `supabase functions serve` inject these
  automatically; the function cannot query the database without them.

## How sub-agents were used

The build was orchestrated by a lead session that wrote
`docs/data-contract.md` and `docs/review-rules.md` first, then delegated:

- **backend-dev**: migrations, RLS policies, `change_project_status` RPC, seed
  SQL, `ai-summary` Edge Function, and regenerating `src/types/database.ts`.
- **frontend-dev**: health logic + tests, filters, dashboard, project detail,
  states handling. The frontend agent hit a provider usage limit near the end,
  so the orchestrator finished the remaining type/test fixes and wired the data
  layer to the real Supabase client.
- **reviewer** (read-only): checked the implementation against the contract and
  review rules (findings recorded in the final hand-off).

Sub-agents were required to follow the contract exactly and ask before changing
it.

## Not implemented (out of scope / optional)

- Authentication, roles, real-time updates, notifications, uploads.
- Optional `get_summary()` RPC — the dashboard computes summary counts on the
  client from the loaded projects.
- `src/mocks/mockData.ts` is retained as reference data used while the backend
  was being built; the app now reads from Supabase.
