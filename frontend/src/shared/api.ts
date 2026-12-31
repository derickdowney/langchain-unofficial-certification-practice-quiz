/** The API answered with a non-2xx status. */
export class ApiError extends Error {
  readonly status: number;

  constructor(method: string, path: string, status: number) {
    super(`${method} /api${path} failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * Reads the answer to its end, although only its status counts. Otherwise Chrome takes the request for one that is
 * still on its way. It allows those with `keepalive` only 64 KB together, so it would refuse the next big quiz.
 */
async function errorFrom(method: string, path: string, response: Response) {
  await response.text().catch(() => "");
  return new ApiError(method, path, response.status);
}

interface AccountOptions {
  /**
   * The ID of the account that this is about. If somebody else is signed in by now, for example in another tab,
   * the server answers 401. So the quizzes of two people never mix.
   */
  account?: string;
}

function optionsFor(account?: string) {
  const headers: Record<string, string> = account
    ? { "X-User-Id": account }
    : {};
  // The account's next request waits for this one (`account/send.ts`), so it has to end.
  const signal = account ? AbortSignal.timeout(60_000) : undefined;
  return { headers, signal };
}

export async function apiGet<T>(
  path: string,
  { account }: AccountOptions = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, optionsFor(account));
  if (!response.ok) {
    throw await errorFrom("GET", path, response);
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
    throw await errorFrom("GET", path, response);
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
  { body, account }: AccountOptions & { body?: unknown } = {},
): Promise<T> {
  const json = body === undefined ? undefined : JSON.stringify(body);
  const { headers, signal } = optionsFor(account);
  const response = await fetch(`/api${path}`, {
    method,
    headers: json
      ? { ...headers, "Content-Type": "application/json" }
      : headers,
    body: json,
    signal,
    // It also arrives if the tab is closed. For more than 64 KB, browsers refuse that at once.
    keepalive: (json?.length ?? 0) < 60_000,
  });
  if (!response.ok) {
    throw await errorFrom(method, path, response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
