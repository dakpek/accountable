import { useQuery } from "@tanstack/react-query";
import { todayIso } from "../lib/dates";
import type { Dashboard } from "../lib/types";
import { api } from "./client";
import { keys } from "./keys";

/** The dashboard figures, for the browser's local date (R3, R44). */
export function useDashboard() {
  const today = todayIso();
  return useQuery({
    queryKey: [...keys.dashboard, today],
    queryFn: () => api.get<Dashboard>(`/dashboard?today=${today}`),
  });
}
