import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { subscribeToEvents } from "../api/events.js";

export function useRealtimeEvents() {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => subscribeToEvents(queryClient, setConnected), [queryClient]);

  return connected;
}
