import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Activity, ActivityType } from "../lib/types";
import { api } from "./client";
import { invalidateAfter, keys } from "./keys";

export interface ActivityInput {
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
}

export function useActivities() {
  return useQuery({ queryKey: keys.activities, queryFn: () => api.get<Activity[]>("/activities") });
}

export function useSaveActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: ActivityInput }) =>
      id ? api.put<Activity>(`/activities/${id}`, data) : api.post<Activity>("/activities", data),
    onSuccess: () => invalidateAfter(client, "activity"),
  });
}

export function useDeleteActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/activities/${id}`),
    onSuccess: () => invalidateAfter(client, "activity"),
  });
}

export function useMarkDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: () => invalidateAfter(client, "activity"),
  });
}
