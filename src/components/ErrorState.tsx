type Props = { error: Error; onRetry?: () => void };

export function ErrorState({ error, onRetry }: Props) {
  return (
    <div className="state state--error" role="alert">
      <p>Something went wrong.</p>
      <p>{error.message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
