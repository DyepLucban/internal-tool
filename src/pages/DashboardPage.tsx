import { useMemo, useState } from "react";
import { useProjects } from "../hooks/useProjects";
import {
  HEALTH_OPTIONS,
  STATUS_OPTIONS,
  STATUS_LABELS,
  filterProjects,
  toFilterableProject,
  type FilterableProject,
  type ProjectFilters,
} from "../lib/filters";
import { HEALTH_LABELS } from "../lib/health";
import { HealthBadge } from "../components/HealthBadge";
import { StatusBadge } from "../components/StatusBadge";
import { ProgressBar } from "../components/ProgressBar";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";

export function DashboardPage() {
  const { state, refetch } = useProjects();
  const [filters, setFilters] = useState<ProjectFilters>({
    client: "",
    status: "",
    health: "",
  });

  const tracked = useMemo<FilterableProject[]>(
    () => (state.status === "success" ? state.data.map(toFilterableProject) : []),
    [state],
  );

  const filtered = useMemo(() => filterProjects(tracked, filters), [tracked, filters]);
  const clients = useMemo(
    () => Array.from(new Set(tracked.map((p) => p.client))).sort((a, b) => a.localeCompare(b)),
    [tracked],
  );
  const atRiskOrCritical = tracked.filter(
    (p) => p.health === "critical" || p.health === "at_risk",
  ).length;
  const hasFilters = filters.client !== "" || filters.status !== "" || filters.health !== "";

  const clearFilters = () => setFilters({ client: "", status: "", health: "" });

  return (
    <main className="page">
      <header className="page-header">
        <h1>Client Projects</h1>
        <p className="muted">Portfolio overview of client projects and health.</p>
      </header>

      <section className="stats" aria-label="Portfolio summary">
        <div className="stat-card">
          <p className="stat-value">{tracked.length}</p>
          <p className="stat-label">Total projects</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{atRiskOrCritical}</p>
          <p className="stat-label">At risk or critical</p>
        </div>
        <div className="stat-card">
          <p className="stat-value">{atRiskOrCritical}</p>
          <p className="stat-label">At risk or critical</p>
        </div>
      </section>

      <section className="filters" aria-label="Project filters">
        <label>
          Client
          <select
            value={filters.client}
            onChange={(e) => setFilters({ ...filters, client: e.target.value })}
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value as ProjectFilters["status"] })}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Health
          <select
            value={filters.health}
            onChange={(e) => setFilters({ ...filters, health: e.target.value as ProjectFilters["health"] })}
          >
            <option value="">All healths</option>
            {HEALTH_OPTIONS.map((h) => (
              <option key={h} value={h}>
                {HEALTH_LABELS[h]}
              </option>
            ))}
          </select>
        </label>
        {hasFilters ? (
          <button type="button" className="button button--ghost" onClick={clearFilters}>
            Clear filters
          </button>
        ) : null}
      </section>

      {state.status === "loading" ? <LoadingState label="Loading projects…" /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={refetch} /> : null}

      {state.status === "success" && tracked.length === 0 ? (
        <EmptyState title="No projects yet" message="Add a project to start tracking it." />
      ) : null}

      {state.status === "success" && tracked.length > 0 ? (
        filtered.length === 0 ? (
          <EmptyState title="No projects match" message="Try adjusting the filters above." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Project</th>
                  <th scope="col">Client</th>
                  <th scope="col">Status</th>
                  <th scope="col">Health</th>
                  <th scope="col">Progress</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <a href={`#/projects/${p.id}`}>{p.name}</a>
                    </td>
                    <td>{p.client}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      <HealthBadge health={p.health} />
                    </td>
                    <td>
                      <ProgressBar value={p.progress} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </main>
  );
}
