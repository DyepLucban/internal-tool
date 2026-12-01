import { useCallback, useState } from "react";
import { changeProjectStatus } from "../lib/api";

export function useStatusChange(projectId: number) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const change = useCallback(
    async (toStatus: string, note: string): Promise<Error | null> => {
      setIsPending(true);
      setError(null);
      try {
        await changeProjectStatus({ projectId, toStatus, note });
        return null;
      } catch (e: unknown) {
        const failure = e instanceof Error ? e : new Error("Status change failed.");
        setError(failure);
        return failure;
      } finally {
        setIsPending(false);
      }
    },
    [projectId],
  );

  return { change, isPending, error };
}
