import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applyMove } from "../lib/pipeline";
import type { Deal, DealDetail, Stage } from "../lib/types";
import { api, isRecordId } from "./client";
import { invalidateAfter, keys } from "./keys";

export interface DealInput {
  name: string;
  organization_id: number;
  contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number | null;
  probability_edited?: boolean;
  close_date: string;
  close_date_edited?: boolean;
  lost_reason: string;
}

export interface MoveInput {
  id: number;
  stage: Stage;
  index: number;
  lost_reason?: string | null;
}

export function useDeals() {
  return useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.deal(id),
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
    enabled: isRecordId(id),
  });
}

export function useSaveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: DealInput }) =>
      id ? api.put<Deal>(`/deals/${id}`, data) : api.post<Deal>("/deals", data),
    onSuccess: () => invalidateAfter(client, "deal"),
  });
}

export function useDeleteDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/deals/${id}`),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: keys.deal(id) });
      return invalidateAfter(client, "deal");
    },
  });
}

/**
 * Move a card on the pipeline. The deals list changes at once, before the server
 * replies, so every total updates as soon as the card is dropped (R34). If the
 * server refuses, the list goes back as it was and `onError` says so.
 */
export function useMoveDeal(
  options: { onError?: (error: unknown, input: MoveInput) => void } = {},
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, stage, index, lost_reason }: MoveInput & { previous?: Deal[] }) =>
      api.post<Deal>(`/deals/${id}/move`, { stage, index, lost_reason: lost_reason ?? null }),
    onError: (error, variables) => {
      if (variables.previous) client.setQueryData(keys.deals, variables.previous);
      options.onError?.(error, variables);
    },
    onSettled: () => invalidateAfter(client, "deal"),
  });

  function move(input: MoveInput, callbacks?: { onSuccess?: () => void }) {
    void client.cancelQueries({ queryKey: keys.deals });
    const previous = client.getQueryData<Deal[]>(keys.deals);
    if (previous) {
      client.setQueryData<Deal[]>(
        keys.deals,
        applyMove(previous, input.id, input.stage, input.index, input.lost_reason),
      );
    }
    mutation.mutate({ ...input, previous }, { onSuccess: () => callbacks?.onSuccess?.() });
  }

  return { move, isPending: mutation.isPending };
}
