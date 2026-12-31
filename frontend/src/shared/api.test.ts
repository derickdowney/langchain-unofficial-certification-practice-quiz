import { expect, test, vi } from "vitest";
import { apiGet, apiGetIfChanged, ApiError, apiSend } from "@/shared/api";

test("fetches the path under /api and returns the parsed JSON", async () => {
  const fetchMock = vi.fn(async () => Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiGet("/health")).resolves.toEqual({ status: "ok" });
  expect(fetchMock).toHaveBeenCalledWith("/api/health", { headers: {} });
});

test.each([
  ["GET", () => apiGet("/health")],
  ["GET", () => apiGetIfChanged("/health", null)],
  ["POST", () => apiSend("POST", "/health")],
])(
  "throws an ApiError with the status on a non-2xx response (%s)",
  async (method, ask) => {
    const response = Response.json({}, { status: 503 });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response),
    );

    const error = await ask().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 503,
      message: `${method} /api/health failed with status 503`,
    });
    expect(response.bodyUsed).toBe(true); // Or Chrome would refuse later requests.
  },
);

test("throws an ApiError also if only the status arrives, and the rest doesn't", async () => {
  const body = new ReadableStream({
    start: (controller) => controller.error(new TypeError("no network")),
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status: 503 })),
  );

  await expect(apiGet("/health")).rejects.toMatchObject({ status: 503 });
});

test("sends the ETag of the caller's copy, and gives the data with its new ETag", async () => {
  const fetchMock = vi.fn(async () =>
    Response.json({ version: "new" }, { headers: { ETag: 'W/"1-new"' } }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiGetIfChanged("/bank", '"1-old"')).resolves.toEqual({
    data: { version: "new" },
    etag: 'W/"1-new"',
  });
  expect(fetchMock).toHaveBeenCalledWith("/api/bank", {
    headers: { "If-None-Match": '"1-old"' },
  });
});

test("sends no If-None-Match without an ETag", async () => {
  const fetchMock = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiGetIfChanged("/bank", null)).resolves.toEqual({
    data: {},
    etag: null,
  });
  expect(fetchMock).toHaveBeenCalledWith("/api/bank", { headers: {} });
});

test("gives null when the copy is still current", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 304 })),
  );

  await expect(apiGetIfChanged("/bank", '"1-old"')).resolves.toBeNull();
});

test("sends a body as JSON, and gives the answer", async () => {
  const fetchMock = vi.fn(async () => Response.json({ answers: [[1]] }));
  vi.stubGlobal("fetch", fetchMock);

  const body = { answer: [1] };
  await expect(apiSend("POST", "/quiz", { body })).resolves.toEqual({
    answers: [[1]],
  });
  expect(fetchMock).toHaveBeenCalledWith("/api/quiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"answer":[1]}',
    keepalive: true,
  });
});

test("sends nothing without a body, and gives nothing for an empty answer", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiSend("DELETE", "/quiz")).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith("/api/quiz", {
    method: "DELETE",
    headers: {},
    keepalive: true,
  });
});

test("a request about an account says which one, and doesn't last forever", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchMock);

  await apiGet("/attempts", { account: "user_ada" });
  await apiSend("DELETE", "/attempts", { account: "user_ada" });
  await apiSend("POST", "/attempts", { account: "user_ada", body: {} });

  const requests = fetchMock.mock.calls.map(([, init]) => init!);
  expect(requests.map(({ headers }) => headers)).toEqual([
    { "X-User-Id": "user_ada" },
    { "X-User-Id": "user_ada" },
    { "X-User-Id": "user_ada", "Content-Type": "application/json" },
  ]);
  for (const { signal } of requests) {
    expect(signal).toBeInstanceOf(AbortSignal);
  }
});

test("a body that is too big for a closing tab is still sent", async () => {
  const fetchMock = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchMock);

  await apiSend("POST", "/attempts", { body: "x".repeat(60_000) });

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/attempts",
    expect.objectContaining({ keepalive: false }),
  );
});
