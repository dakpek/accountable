import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Deal } from "../lib/types";
import { useActivities, useDeleteActivity, useMarkDone, useSaveActivity } from "./activities";
import {
  fetchContactImpact,
  useContact,
  useContacts,
  useDeleteContact,
  useSaveContact,
} from "./contacts";
import { useDeal, useDeals, useDeleteDeal, useMoveDeal, useSaveDeal } from "./deals";
import { keys } from "./keys";
import {
  fetchOrganizationImpact,
  useDeleteOrganization,
  useOrganization,
  useOrganizations,
  useSaveOrganization,
} from "./organizations";

const organization = { name: "Acme", website: "", industry: "", notes: "" };
const contact = {
  name: "Priya Raman",
  email: "",
  phone: "",
  job_title: "",
  organization_id: 1,
  status: "lead" as const,
};
const deal = {
  name: "Renewal",
  organization_id: 1,
  contact_id: null,
  stage: "new" as const,
  value: 5000,
  probability: null,
  close_date: "2026-12-31",
  lost_reason: "",
};
const activity = {
  type: "note" as const,
  contact_id: 1,
  deal_id: null,
  description: "Said hello",
  occurred_at: "2026-12-15T10:00:00",
  follow_up_date: null,
  done: false,
};

const GROUPS = ["organizations", "contacts", "deals", "activities", "dashboard"];

function stubFetch(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(response()));
  vi.stubGlobal("fetch", fetchMock);
  return {
    requests: () =>
      fetchMock.mock.calls.map(([path, init]) => [
        init?.method,
        path,
        typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      ]),
  };
}

/** Run a hook with a cache that already holds every list, so a refresh can be seen. */
function setup<T>(hook: () => T) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  for (const group of GROUPS) client.setQueryData([group], []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return {
    client,
    ...renderHook(hook, { wrapper }),
    refreshed: () => GROUPS.filter((group) => client.getQueryState([group])?.isInvalidated),
  };
}

interface Saves {
  add: () => Promise<unknown>;
  edit: () => Promise<unknown>;
}

afterEach(() => vi.unstubAllGlobals());

describe("reading", () => {
  it.each([
    ["organizations", useOrganizations, keys.organizations],
    ["contacts", useContacts, keys.contacts],
    ["deals", useDeals, keys.deals],
    ["activities", useActivities, keys.activities],
  ])("loads the %s list", async (name, useList, key) => {
    const { requests } = stubFetch(() => Response.json([{ id: 1 }]));
    const { client, result } = setup<{ data?: unknown }>(useList);
    await act(() => client.resetQueries({ queryKey: key }));
    await waitFor(() => expect(result.current.data).toEqual([{ id: 1 }]));
    expect(requests()).toEqual([["GET", `/api/${name}`, undefined]]);
  });

  it.each([
    ["organizations", useOrganization],
    ["contacts", useContact],
    ["deals", useDeal],
  ])("loads one of the %s, but not for an id that can't exist", async (name, useRecord) => {
    const { requests } = stubFetch(() => Response.json({ id: 7 }));
    const { result } = setup(() => [useRecord(7), useRecord(NaN)]);
    await waitFor(() => expect(result.current[0].data).toEqual({ id: 7 }));
    expect(result.current[1].fetchStatus).toBe("idle");
    expect(requests()).toEqual([["GET", `/api/${name}/7`, undefined]]);
  });

  it("asks what a delete would take with it", async () => {
    const { requests } = stubFetch(() => Response.json({ activities: 2 }));
    await expect(fetchOrganizationImpact(1)).resolves.toEqual({ activities: 2 });
    await expect(fetchContactImpact(2)).resolves.toEqual({ activities: 2 });
    expect(requests().map(([, path]) => path)).toEqual([
      "/api/organizations/1/delete-impact",
      "/api/contacts/2/delete-impact",
    ]);
  });
});

describe("saving", () => {
  const allButOrganizations = ["contacts", "deals", "activities", "dashboard"];
  // Each hook has its own input type, so each case starts its own two saves.
  it.each([
    {
      name: "organizations",
      data: organization,
      useSaves: () => {
        const { mutateAsync } = useSaveOrganization();
        return {
          add: () => mutateAsync({ data: organization }),
          edit: () => mutateAsync({ id: 4, data: organization }),
        };
      },
      refreshes: GROUPS,
    },
    {
      name: "contacts",
      data: contact,
      useSaves: () => {
        const { mutateAsync } = useSaveContact();
        return {
          add: () => mutateAsync({ data: contact }),
          edit: () => mutateAsync({ id: 4, data: contact }),
        };
      },
      refreshes: GROUPS,
    },
    {
      name: "deals",
      data: deal,
      useSaves: () => {
        const { mutateAsync } = useSaveDeal();
        return {
          add: () => mutateAsync({ data: deal }),
          edit: () => mutateAsync({ id: 4, data: deal }),
        };
      },
      refreshes: GROUPS,
    },
    {
      name: "activities",
      data: activity,
      useSaves: () => {
        const { mutateAsync } = useSaveActivity();
        return {
          add: () => mutateAsync({ data: activity }),
          edit: () => mutateAsync({ id: 4, data: activity }),
        };
      },
      refreshes: allButOrganizations,
    },
  ])("adds and edits $name, then refreshes what shows them", async (c) => {
    const { requests } = stubFetch(() => Response.json({ id: 4 }));
    const { result, refreshed } = setup<Saves>(c.useSaves);
    await act(() => result.current.add());
    expect(refreshed()).toEqual(c.refreshes);
    await act(() => result.current.edit());
    expect(requests()).toEqual([
      ["POST", `/api/${c.name}`, c.data],
      ["PUT", `/api/${c.name}/4`, c.data],
    ]);
  });

  it("marks a follow-up done", async () => {
    const { requests } = stubFetch(() => Response.json({ id: 3 }));
    const { result, refreshed } = setup(useMarkDone);
    await act(() => result.current.mutateAsync({ id: 3, done: true }));
    expect(requests()).toEqual([["PATCH", "/api/activities/3/done", { done: true }]]);
    expect(refreshed()).toEqual(allButOrganizations);
  });

  it("refreshes nothing when the server refuses", async () => {
    stubFetch(() => Response.json({ detail: "Name is taken" }, { status: 409 }));
    const { result, refreshed } = setup(useSaveOrganization);
    await act(() =>
      expect(result.current.mutateAsync({ data: organization })).rejects.toThrow("Name is taken"),
    );
    expect(refreshed()).toEqual([]);
  });
});

describe("deleting", () => {
  it.each([
    ["organizations", useDeleteOrganization, GROUPS],
    ["contacts", useDeleteContact, GROUPS],
    ["deals", useDeleteDeal, GROUPS],
    ["activities", useDeleteActivity, GROUPS.slice(1)],
  ])("deletes from %s and forgets the record", async (name, useDelete, refreshes) => {
    const { requests } = stubFetch(() => new Response(null, { status: 204 }));
    const { client, result, refreshed } = setup(useDelete);
    if (name !== "activities") client.setQueryData([name, 9], { id: 9 });
    await act(() => result.current.mutateAsync(9));
    expect(requests()).toEqual([["DELETE", `/api/${name}/9`, undefined]]);
    expect(client.getQueryData([name, 9])).toBeUndefined();
    expect(refreshed()).toEqual(refreshes);
  });
});

describe("moving a card", () => {
  const card: Deal = {
    ...deal,
    id: 1,
    organization_name: "Acme",
    contact_name: null,
    probability: 10,
    position: 0,
  };

  it("changes the list before the server replies, then refreshes", async () => {
    let reply: (response: Response) => void = () => {};
    const { requests } = stubFetch(() => new Promise<Response>((resolve) => (reply = resolve)));
    const { client, result, refreshed } = setup(() => useMoveDeal());
    client.setQueryData(keys.deals, [card]);
    const onSuccess = vi.fn();

    act(() => result.current.move({ id: 1, stage: "proposal", index: 0 }, { onSuccess }));
    expect(client.getQueryData<Deal[]>(keys.deals)?.[0].stage).toBe("proposal");
    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(requests()).toEqual([
      ["POST", "/api/deals/1/move", { stage: "proposal", index: 0, lost_reason: null }],
    ]);

    reply(Response.json(card));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(refreshed()).toEqual(GROUPS);
  });

  it("puts the list back and says why when the server refuses", async () => {
    stubFetch(() => Response.json({ detail: "Not saved" }, { status: 500 }));
    const onError = vi.fn();
    const { client, result } = setup(() => useMoveDeal({ onError }));
    client.setQueryData(keys.deals, [card]);

    act(() => result.current.move({ id: 1, stage: "lost", index: 0, lost_reason: "Price" }));
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onError.mock.calls[0][0]).toMatchObject({ message: "Not saved" });
    expect(client.getQueryData(keys.deals)).toEqual([card]);
  });

  it("still saves when the list hasn't loaded", async () => {
    const { requests } = stubFetch(() => Response.json(card));
    const { client, result } = setup(() => useMoveDeal());
    client.removeQueries({ queryKey: keys.deals });
    const onSuccess = vi.fn();
    act(() => result.current.move({ id: 1, stage: "won", index: 2 }, { onSuccess }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(requests()).toHaveLength(1);
    expect(client.getQueryData(keys.deals)).toBeUndefined();
  });
});
