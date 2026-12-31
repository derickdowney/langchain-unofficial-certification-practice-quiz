import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import { SignOut } from "@/features/sign_out/SignOut";
import { readAccount, saveAccount, type Account } from "@/shared/account/store";
import { withDatabase } from "@/shared/database";

const WORKOS_PAGE = "https://workos.example/logout?session_id=1";

/** Another one in each test, because a page can't open an account's database once it's signed out. */
let account: Account;
let tests = 0;

const assign = vi.fn<(url: string) => void>();
const reload = vi.fn<() => void>();
const button = () => screen.getByRole("button");

beforeEach(async () => {
  tests += 1;
  account = { id: `user_${tests}`, email: "ada@example.com" };
  saveAccount(account);
  vi.stubGlobal("indexedDB", new IDBFactory()); // Only these databases for each test.
  for (const owner of [null, account.id, "user_bob"]) {
    await withDatabase(owner, (db) => db.put("attempts", owner, "quiz"));
  }
  assign.mockReset();
  reload.mockReset();
  // jsdom can't open another page, so `location` is a copy.
  vi.stubGlobal("location", { ...window.location, assign, reload });
});

const databases = async () =>
  (await indexedDB.databases()).map(({ name }) => name).toSorted();

function renderButton(answer: (url: string) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (url: string) => answer(url));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SignOut account={account} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

test("signs out on the server, deletes everything of the account here, and goes to WorkOS's page", async () => {
  const user = userEvent.setup();
  const fetchMock = renderButton(() => Response.json({ url: WORKOS_PAGE }));
  let atTheEnd: unknown;
  assign.mockImplementation(() => (atTheEnd = databases()));

  await user.click(screen.getByRole("button", { name: "Sign out" }));

  await waitFor(() =>
    expect(assign).toHaveBeenCalledExactlyOnceWith(WORKOS_PAGE),
  );
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/sign-out", {
    method: "POST",
    headers: {},
    keepalive: true,
  });
  expect(readAccount()).toBeNull();
  // The others stay. And it's gone before the page is, or Safari wouldn't delete it.
  expect(await atTheEnd).toEqual(["langchain-quiz", "langchain-quiz user_bob"]);
  // Until the browser has opened that page.
  await waitFor(() => expect(button()).toHaveTextContent("Signing out…"));
});

test("if the Back button brings the page back afterwards, it loads itself again", async () => {
  const user = userEvent.setup();
  renderButton(() => Response.json({ url: WORKOS_PAGE }));
  await user.click(button());
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  saveAccount(account); // The same person has signed in again.
  window.dispatchEvent(new PageTransitionEvent("pageshow"));

  expect(reload).toHaveBeenCalled();
});

test.each<[string, () => Response | Promise<Response>]>([
  ["no network", () => Promise.reject(new TypeError("no network"))],
  ["the server is down", () => Response.json({}, { status: 503 })],
])(
  "if that fails, the visitor is still signed in, and can try again (%s)",
  async (_, failure) => {
    const user = userEvent.setup();
    const fetchMock = renderButton(failure);
    await user.click(button());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Signing out didn't work. Please try again.",
    );
    expect(button()).toHaveTextContent("Sign out");
    expect(readAccount()).toEqual(account);
    expect(await databases()).toContain(`langchain-quiz ${account.id}`);
    expect(assign).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(Response.json({ url: WORKOS_PAGE }));
    await user.click(button());
    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
);

test("first sends what the account doesn't have yet, and signs out only if that worked", async () => {
  const user = userEvent.setup();
  const { id } = account;
  await withDatabase(id, (db) => db.put("unsent", { deleted: true }, "quiz"));
  let isDown = true;
  const fetchMock = renderButton((url) =>
    url === "/api/sign-out"
      ? Response.json({ url: WORKOS_PAGE })
      : new Response(null, { status: isDown ? 503 : 204 }),
  );
  const urls = () => fetchMock.mock.calls.map(([url]) => url);

  await user.click(button());
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(urls()).toEqual(["/api/attempts/quiz"]);
  expect(readAccount()).toEqual(account);
  expect(await withDatabase(id, (db) => db.count("unsent"))).toBe(1);

  isDown = false;
  fetchMock.mockClear();
  await user.click(button());
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  expect(urls()).toEqual(["/api/attempts/quiz", "/api/sign-out"]);
});

test("a quiz that a full account has no room for doesn't keep the visitor signed in", async () => {
  const user = userEvent.setup();
  const attempt = { id: "quiz", answers: [], finished_at: null };
  await withDatabase(account.id, (db) =>
    db.put("unsent", { attempt, isNew: true }, "quiz"),
  );
  const fetchMock = renderButton((url) =>
    url === "/api/sign-out"
      ? Response.json({ url: WORKOS_PAGE })
      : new Response(null, { status: 413 }),
  );

  await user.click(button());

  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "/api/attempts",
    "/api/sign-out",
  ]);
});

test("a second click changes nothing, because its answer would lead past WorkOS's page", async () => {
  const user = userEvent.setup();
  let respond: (response: Response) => void = () => {};
  const fetchMock = renderButton(
    () => new Promise<Response>((resolve) => (respond = resolve)),
  );

  await user.click(button());
  await waitFor(() => expect(button()).toHaveTextContent("Signing out…"));
  await user.click(button());
  respond(Response.json({ url: WORKOS_PAGE }));
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  await user.click(button());

  expect(fetchMock).toHaveBeenCalledOnce();
  expect(assign).toHaveBeenCalledOnce();
});

test("without a network, it says at once that it didn't work", async () => {
  const user = userEvent.setup();
  renderButton(() => Promise.reject(new TypeError("no network")));
  window.dispatchEvent(new Event("offline")); // For TanStack Query, which would wait for the network.

  await user.click(button());

  expect(await screen.findByRole("alert")).toBeVisible();
  window.dispatchEvent(new Event("online"));
});
