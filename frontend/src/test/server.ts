/** Stands in for the server: a save gets `reply`, or its own body back, and a refetch gets an empty list. */
export function stubServer(reply?: { status: number; body: unknown }) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (!init?.method || init.method === "GET") return new Response("[]");
    if (reply) return new Response(JSON.stringify(reply.body), { status: reply.status });
    return new Response(init.body as string);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    /** Every save sent so far. */
    saves: () =>
      fetchMock.mock.calls
        .filter(([, init]) => init?.method && init.method !== "GET")
        .map(([url, init]) => ({
          url,
          method: init?.method,
          body: JSON.parse(String(init?.body)) as Record<string, unknown>,
        })),
  };
}
