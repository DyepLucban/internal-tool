type Props = { title: string; message?: string };

export function EmptyState({ title, message }: Props) {
  return (
    <div className="state state--empty">
      <h2>{title}</h2>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
