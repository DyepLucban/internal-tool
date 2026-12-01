export function ProgressBar({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="progress progress--none">No milestones</span>;
  }
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="progress">
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${clamped}%` }} />
      </div>
      <span className="progress-label">{Math.round(clamped)}%</span>
    </div>
  );
}
