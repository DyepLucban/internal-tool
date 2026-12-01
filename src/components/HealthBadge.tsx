import type { Health } from "../lib/health";
import { HEALTH_LABELS } from "../lib/health";

export function HealthBadge({ health }: { health: Health }) {
  return (
    <span className={`health-badge health-badge--${health}`} data-health={health}>
      {HEALTH_LABELS[health]}
    </span>
  );
}
