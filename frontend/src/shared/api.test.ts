import { expect, test, vi } from "vitest";
import { apiGet, apiGetIfChanged, ApiError, apiSend } from "@/shared/api";

test("fetches the path under /api and returns the parsed JSON", async () => {
  const fetchMock = vi.fn(async () => Response.json({ status: "ok" }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiGet("/health")).resolves.toEqual({ status: "ok" });
  expect(fetchMock).toHaveBeenCalledWith("/api/health");
});

test.each([
  ["GET", () => apiGet("/health")],
  ["GET", () => apiGetIfChanged("/health", null)],
  ["POST", () => apiSend("POST", "/health")],
])(
  "throws an ApiError with the status on a non-2xx response (%s)",
  async (method, ask) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}, { status: 503 })),
    );

    const error = await ask().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 503,
      message: `${method} /api/health failed with status 503`,
    });
  },
);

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

  await expect(apiSend("POST", "/quiz", { answer: [1] })).resolves.toEqual({
    answers: [[1]],
  });
  expect(fetchMock).toHaveBeenCalledWith("/api/quiz", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"answer":[1]}',
  });
});

test("sends nothing without a body, and gives nothing for an empty answer", async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(apiSend("DELETE", "/quiz")).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith("/api/quiz", { method: "DELETE" });
});
