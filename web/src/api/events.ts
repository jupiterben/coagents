import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "../app/queryKeys.js";

export function subscribeToEvents(queryClient: QueryClient, onStateChange: (connected: boolean) => void) {
  const source = new EventSource("/api/events");

  source.onopen = () => onStateChange(true);
  source.onerror = () => onStateChange(false);
  source.onmessage = () => {
    void invalidateLiveQueries(queryClient);
  };

  for (const eventType of [
    "task.created",
    "task.updated",
    "task.claimed",
    "task.completed",
    "task.failed",
    "task.blocked",
    "agent.heartbeat",
    "log.created"
  ]) {
    source.addEventListener(eventType, () => {
      void invalidateLiveQueries(queryClient);
    });
  }

  return () => source.close();
}

async function invalidateLiveQueries(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.status }),
    queryClient.invalidateQueries({ queryKey: queryKeys.graph }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tasks }),
    queryClient.invalidateQueries({ queryKey: queryKeys.agents }),
    queryClient.invalidateQueries({ queryKey: queryKeys.logs })
  ]);
}
