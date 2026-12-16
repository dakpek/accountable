import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Contact, ContactDetail, ContactImpact, Status } from "../lib/types";
import { api, isRecordId } from "./client";
import { invalidateAfter, keys } from "./keys";

export interface ContactInput {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  status: Status;
}

export function useContacts() {
  return useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled: isRecordId(id),
  });
}

export function fetchContactImpact(id: number) {
  return api.get<ContactImpact>(`/contacts/${id}/delete-impact`);
}

export function useSaveContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id?: number; data: ContactInput }) =>
      id ? api.put<Contact>(`/contacts/${id}`, data) : api.post<Contact>("/contacts", data),
    onSuccess: () => invalidateAfter(client, "contact"),
  });
}

export function useDeleteContact() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/contacts/${id}`),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: keys.contact(id) });
      return invalidateAfter(client, "contact");
    },
  });
}
