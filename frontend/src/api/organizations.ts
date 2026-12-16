import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Organization, OrganizationDetail, OrganizationImpact } from "../lib/types";
import { api, isRecordId } from "./client";
import { invalidateAfter, keys } from "./keys";

export interface OrganizationInput {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

export function useOrganizations() {
  return useQuery({
    queryKey: keys.organizations,
    queryFn: () => api.get<Organization[]>("/organizations"),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    enabled: isRecordId(id),
  });
}

export function fetchOrganizationImpact(id: number) {
  return api.get<OrganizationImpact>(`/organizations/${id}/delete-impact`);
}

export function useSaveOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: OrganizationInput }) =>
      id
        ? api.put<Organization>(`/organizations/${id}`, data)
        : api.post<Organization>("/organizations", data),
    onSuccess: () => invalidateAfter(client, "organization"),
  });
}

export function useDeleteOrganization() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/organizations/${id}`),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: keys.organization(id) });
      return invalidateAfter(client, "organization");
    },
  });
}
