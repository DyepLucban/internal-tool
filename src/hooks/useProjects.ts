import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { fetchTrackedProjects } from "../lib/api";

export function useProjects() {
  const { state, refetch } = useAsync(
    useCallback(() => fetchTrackedProjects(), []),
  );
  return { state, refetch };
}
