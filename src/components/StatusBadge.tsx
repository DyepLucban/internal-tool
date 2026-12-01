import type { StatusValue } from "../lib/filters";
import { STATUS_LABELS } from "../lib/filters";

export function StatusBadge({ status }: { status: StatusValue }) {
  return <span className={`status-badge status-badge--${status}`}>{STATUS_LABELS[status]}</span>;
}
