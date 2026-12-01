import { useCallback, useState } from "react";
import { generateClientUpdate, type ClientUpdate } from "../lib/api";

/**
 * Generates a client update for a project. The Edge Function identifies the
 * project by its public `uuid`, so callers pass `project.uuid` (available once
 * the project has loaded), not the internal integer id.
 */
export function useClientUpdate(projectUuid: string | null) {
  const [update, setUpdate] = useState<ClientUpdate | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const generate = useCallback(async (): Promise<ClientUpdate | null> => {
    if (!projectUuid) {
      const failure = new Error("Project is not loaded yet.");
      setError(failure);
      return null;
    }
    setIsGenerating(true);
    setError(null);
    try {
      const result = await generateClientUpdate(projectUuid);
      setUpdate(result);
      return result;
    } catch (e: unknown) {
      setError(e instanceof Error ? e : new Error("Client update failed."));
      return null;
    } finally {
      setIsGenerating(false);
    }
  }, [projectUuid]);

  return { update, isGenerating, error, generate };
}
