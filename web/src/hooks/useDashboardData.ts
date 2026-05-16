import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../api/client.js";
import { queryKeys } from "../app/queryKeys.js";
import { filterGraph, type StatusFilter } from "../features/graph/graphFilters.js";

export function useDashboardData() {
  const queryClient = useQueryClient();
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [logsPaused, setLogsPaused] = useState(false);

  const statusQuery = useQuery({ queryKey: queryKeys.status, queryFn: api.status, refetchInterval: 15000 });
  const graphQuery = useQuery({ queryKey: queryKeys.graph, queryFn: api.graph });
  const tasksQuery = useQuery({ queryKey: queryKeys.tasks, queryFn: api.tasks });
  const agentsQuery = useQuery({ queryKey: queryKeys.agents, queryFn: api.agents });
  const logsQuery = useQuery({ queryKey: queryKeys.logs, queryFn: api.logs, enabled: !logsPaused });
  const detailQuery = useQuery({
    queryKey: queryKeys.task(selectedTaskId),
    queryFn: () => api.task(selectedTaskId as string),
    enabled: Boolean(selectedTaskId)
  });

  const createTask = useMutation({
    mutationFn: api.createTask,
    onSuccess: async (task) => {
      setSelectedTaskId(task.id);
      await queryClient.invalidateQueries();
    }
  });

  const filteredGraph = useMemo(
    () => filterGraph(graphQuery.data, tasksQuery.data ?? [], query, statusFilter),
    [graphQuery.data, query, statusFilter, tasksQuery.data]
  );

  return {
    selectedTaskId,
    setSelectedTaskId,
    query,
    setQuery,
    statusFilter,
    setStatusFilter,
    logsPaused,
    setLogsPaused,
    statusQuery,
    graphQuery,
    agentsQuery,
    logsQuery,
    detailQuery,
    createTask,
    filteredGraph
  };
}
