import { ApiError, api, errorMessage, isRecordId } from "./client";

function respond(response: () => Response | Promise<Response>) {
  const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(response()));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

it("sends a body as JSON, and none with a GET", async () => {
  const fetchMock = respond(() => Response.json({ id: 1 }));
  await expect(api.get("/deals")).resolves.toEqual({ id: 1 });
  await api.put("/deals/1", { name: "Renewal" });
  await api.post("/deals");
  expect(fetchMock.mock.calls).toEqual([
    ["/api/deals", { method: "GET", headers: undefined, body: undefined }],
    [
      "/api/deals/1",
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: '{"name":"Renewal"}',
      },
    ],
    ["/api/deals", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }],
  ]);
});

it("gives nothing back for an empty reply", async () => {
  respond(() => new Response(null, { status: 204 }));
  await expect(api.delete("/deals/1")).resolves.toBeUndefined();
});

it("carries the server's message, status and body in the error", async () => {
  respond(() => Response.json({ detail: "Deal not found", id: 4 }, { status: 404 }));
  const error = await api.get("/deals/4").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    message: "Deal not found",
    status: 404,
    body: { detail: "Deal not found", id: 4 },
  });
});

it.each([
  ["a page that isn't JSON", () => new Response("<h1>Bad gateway</h1>", { status: 502 })],
  ["an empty JSON reply", () => Response.json(null, { status: 502 })],
  ["a detail that isn't text", () => Response.json({ detail: [{ msg: "x" }] }, { status: 502 })],
])("has a plain message for %s", async (_name, response) => {
  respond(response);
  await expect(api.get("/deals")).rejects.toMatchObject({
    message: "Something went wrong. Try again.",
    status: 502,
  });
});

it("says when the server can't be reached", async () => {
  respond(() => Promise.reject(new TypeError("Failed to fetch")));
  await expect(api.get("/deals")).rejects.toMatchObject({
    message: "Can't reach Accountable's server. Check that it's running.",
    status: 0,
  });
});

it("knows which ids can belong to a record", () => {
  expect([1, 42].every(isRecordId)).toBe(true);
  expect([0, -1, 1.5, NaN, Infinity].some(isRecordId)).toBe(false);
});

it("has a message for anything thrown", () => {
  expect(errorMessage(new Error("Not saved"))).toBe("Not saved");
  expect(errorMessage("oops")).toBe("Something went wrong. Try again.");
});
