# Review Rules — Client Project Tracker

Project-specific review checklist, derived from the project brief. The
reviewer sub-agent must read `docs/data-contract.md` and this file first, then
review implementation against both.

## Health logic — `src/lib/health.ts`

- [ ] Rules evaluated strictly in the documented order; first match wins.
- [ ] `status = completed` -> `completed`; `status = on_hold` -> `paused` must
      short-circuit before deadline / milestone / recency rules.
- [ ] Progress = (completed milestones / total milestones) * 100; `null` when
      there are zero milestones (and rules 4, 5, 6 are skipped).
- [ ] Rule 3: `critical` when deadline is **before** today (deadline today is
      NOT critical).
- [ ] Rule 4: `critical` when any incomplete milestone is overdue by more
      than 7 days.
- [ ] Rule 5: `at_risk` when any incomplete milestone is overdue by 1–7 days.
- [ ] Rule 6: `at_risk` when deadline is within 7 days AND progress < 80%.
- [ ] Rule 7: `at_risk` when there is no status event or no status update in
      the last 14 days.
- [ ] Rule 8: otherwise -> `on_track`.
- [ ] `today` is a parameter (not `new Date()`) so tests are deterministic.

## `change_project_status` RPC

- [ ] Invalid status -> clear error, no state change.
- [ ] Same status (no-op) -> rejected with clear error.
- [ ] Nonexistent project -> clear error.
- [ ] Single transaction: project update + event insert atomic.

## `status_events` table

- [ ] Append-only: no UPDATE or DELETE policy exists.

## RLS

- [ ] RLS enabled on all tables.
- [ ] Demo anon policies match the contract.
- [ ] Real auth-based policies discussed/documented in README.

## Edge function `ai-summary`

- [ ] Fallback returns `source: "fallback"` and a template-based summary on
      LLM failure, 10s timeout, or missing key.
- [ ] Never returns a 500 for an AI failure.

## Contract fidelity

- [ ] Primary keys are integer identity columns on every table; each table has
      a separate unique `uuid` column; foreign keys (`project_id`) are integers.
- [ ] Generated TypeScript types (`src/types/database.ts`) match the documented
      tables / RPCs exactly; no drift (`id`/`project_id` are `number`).
- [ ] The `ai-summary` request's `projectId` is the project's public `uuid`,
      not the integer id.

## Acceptance criteria

- [ ] `npm install && npm run dev` starts against configured Supabase.
- [ ] `npm test` passes.
- [ ] Code matches `docs/data-contract.md`; no unresolved mismatches.
- [ ] README covers setup, health rules, RLS tradeoff, sub-agent usage.

## Open questions for the orchestrator

- Whether the optional `get_summary()` RPC will be implemented at all.
- Final error message strings for the RPC (contract specifies shape, not exact
  copy).
