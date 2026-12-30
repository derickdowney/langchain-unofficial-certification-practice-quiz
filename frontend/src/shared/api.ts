/** The API answered with a non-2xx status. */
export class ApiError extends Error {
  readonly status: number;

  constructor(method: string, path: string, status: number) {
    super(`${method} /api${path} failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`);
  if (!response.ok) {
    throw new ApiError("GET", path, response.status);
  }
  return (await response.json()) as T;
}

/**
 * Like `apiGet`, for a caller that may already have a copy. Gives `null` when the copy with this
 * `etag` is still current (304).
 */
export async function apiGetIfChanged<T>(
  path: string,
  etag: string | null,
): Promise<{ data: T; etag: string | null } | null> {
  // When code sets this header itself, fetch returns the 304 instead of handling it.
  const response = await fetch(`/api${path}`, {
    headers: etag ? { "If-None-Match": etag } : {},
  });
  if (response.status === 304) {
    return null;
  }
  if (!response.ok) {
    throw new ApiError("GET", path, response.status);
  }
  return {
    data: (await response.json()) as T,
    etag: response.headers.get("ETag"),
  };
}

/** For everything that changes something. `body` is sent as JSON. An empty answer (204) gives `undefined`. */
export async function apiSend<T>(
  method: "POST" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) {
    throw new ApiError(method, path, response.status);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
