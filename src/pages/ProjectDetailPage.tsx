import { useState, type FormEvent } from "react";
import { useProject } from "../hooks/useProject";
import { useStatusChange } from "../hooks/useStatusChange";
import { useClientUpdate } from "../hooks/useClientUpdate";
import { STATUS_OPTIONS, STATUS_LABELS, lastActivityAt, type StatusValue } from "../lib/filters";
import { computeHealth } from "../lib/health";
import { formatDate, formatDateTime } from "../lib/format";
import { HealthBadge } from "../components/HealthBadge";
import { StatusBadge } from "../components/StatusBadge";
import { ProgressBar } from "../components/ProgressBar";
import { LoadingState } from "../components/LoadingState";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";

type Props = { projectId: number };

export function ProjectDetailPage({ projectId }: Props) {
  const { state, project, milestones, toggleMilestone, refetch, toggleError } = useProject(projectId);
  const { change, isPending } = useStatusChange(projectId);
  const { update, isGenerating, error: summaryError, generate } = useClientUpdate(
    project?.project.uuid ?? null,
  );

  const [toStatus, setToStatus] = useState<StatusValue | "">("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const projectStatus: StatusValue = project?.project.status ?? "planning";
  const selectedStatus: StatusValue = toStatus !== "" ? toStatus : projectStatus;
  const events = project?.events ?? [];
  const lastEventAt = project ? lastActivityAt(project.project, events) : null;
  const health = computeHealth(project?.project ?? null, milestones, lastEventAt, new Date()).health;
  const progress = computeProgress(milestones);
  const isSameStatus = selectedStatus === projectStatus;

  const handleStatusSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const err = await change(selectedStatus, note.trim());
    if (err) {
      setFormError(err.message);
      return;
    }
    setNote("");
    await refetch();
  };

  const handleGenerate = async () => {
    await generate();
  };

  const handleCopy = async () => {
    if (!update) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(update.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (e.g. insecure context); keep the summary visible.
      setCopyError("Could not copy to clipboard.");
    }
  };

  const content = () => {
    if (state.status === "loading") {
      return (
        <>
          <LoadingState label="Loading project…" />
          <BackLink />
        </>
      );
    }
    if (state.status === "error") {
      return (
        <>
          <ErrorState error={state.error} onRetry={refetch} />
          <BackLink />
        </>
      );
    }
    if (!project) {
      return (
        <>
          <EmptyState title="Project not found" message="No project exists with that id." />
          <BackLink />
        </>
      );
    }

    return (
      <>
        <BackLink />

        <header className="project-header">
          <div>
            <h1>{project.project.name}</h1>
            <p className="muted">{project.project.client}</p>
          </div>
          <div className="badges">
            <StatusBadge status={projectStatus} />
            <HealthBadge health={health} />
          </div>
        </header>

        {project.project.description ? (
          <p className="project-description">{project.project.description}</p>
        ) : null}

        <section className="detail-section">
          <h2>Progress</h2>
          <ProgressBar value={progress} />
        </section>

        <section className="detail-section">
          <h2>Milestones</h2>
          {milestones.length === 0 ? (
            <EmptyState title="No milestones" message="This project has no milestones yet." />
          ) : (
            <ul className="milestone-list">
              {milestones.map((m) => (
                <li key={m.id} className="milestone">
                  <label>
                    <input
                      type="checkbox"
                      checked={m.completed_at != null}
                      onChange={() => toggleMilestone(m.id)}
                    />
                    <span>{m.title}</span>
                  </label>
                  <span className="muted">{m.due_date ? formatDate(m.due_date) : "No due date"}</span>
                </li>
              ))}
            </ul>
          )}
          {toggleError ? (
            <p className="form-error" role="alert">
              {toggleError.message}
            </p>
          ) : null}
        </section>

        <section className="detail-section">
          <h2>Status</h2>
          <form className="status-form" onSubmit={handleStatusSubmit}>
            <label>
              New status
              <select
                value={selectedStatus}
                onChange={(e) => setToStatus(e.target.value as StatusValue)}
                disabled={isPending}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="status-form__note">
              Note
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note for the status history"
              />
            </label>
            <button type="submit" className="button" disabled={isPending || isSameStatus}>
              {isPending ? "Changing status…" : "Change status"}
            </button>
          </form>
          {isSameStatus ? (
            <p className="muted">Pick a different status to record a change.</p>
          ) : null}
          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}
        </section>

        <section className="detail-section">
          <h2>History</h2>
          {events.length === 0 ? (
            <EmptyState title="No status history" message="Status changes will appear here." />
          ) : (
            <ol className="timeline">
              {events.map((e) => (
                <li key={e.id} className="timeline-item">
                  <p className="timeline-event">
                    {e.from_status.replace("_", " ")} → {e.to_status.replace("_", " ")}
                  </p>
                  {e.note ? <p className="muted">{e.note}</p> : null}
                  <p className="muted">{formatDateTime(e.created_at)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="detail-section">
          <h2>Client update</h2>
          <button type="button" className="button" onClick={handleGenerate} disabled={isGenerating}>
            {isGenerating ? "Generating…" : "Generate client update"}
          </button>
          {isGenerating ? (
            <p className="muted" role="status">
              Generating client update…
            </p>
          ) : null}
          {summaryError ? (
            <p className="form-error" role="alert">
              {summaryError.message}
            </p>
          ) : null}
          {update ? (
            <div className="summary">
              <blockquote>{update.summary}</blockquote>
              {update.source === "fallback" ? (
                <p className="fallback-note">Source: fallback — AI unavailable. Showing template-based summary.</p>
              ) : null}
              <button type="button" className="button button--ghost" onClick={handleCopy}>
                {copied ? "Copied!" : "Copy"}
              </button>
              {copyError ? (
                <p className="form-error" role="alert">
                  {copyError}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      </>
    );
  };

  return (
    <main className="page">
      {content()}
    </main>
  );
}

function BackLink() {
  return (
    <a className="back-link" href="#/">
      ← Back to projects
    </a>
  );
}

function computeProgress(milestones: { completed_at: string | null }[]): number | null {
  if (milestones.length === 0) return null;
  const completed = milestones.filter((m) => m.completed_at != null).length;
  return Math.round((completed / milestones.length) * 100);
}
