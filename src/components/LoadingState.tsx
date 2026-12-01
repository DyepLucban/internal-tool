type Props = { label?: string };

export function LoadingState({ label = "Loading…" }: Props) {
  return (
    <div className="state state--loading" role="status">
      {label}
    </div>
  );
}
