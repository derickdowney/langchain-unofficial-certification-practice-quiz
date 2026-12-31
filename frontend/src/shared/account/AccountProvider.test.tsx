import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { readAccount, saveAccount, type Account } from "@/shared/account/store";
import { useAccount } from "@/shared/account/useAccount";
import { withDatabase } from "@/shared/database";

const ADA = { id: "user_ada", email: "ada@example.com" };
const BOB = { id: "user_bob", email: "bob@example.com" };

const reload = vi.fn<() => void>();
const replace = vi.fn<(address: string) => void>();

beforeEach(() => {
  localStorage.clear();
  reload.mockReset();
  replace.mockReset();
});

/** TanStack Query tells React only after this what has changed. */
const moment = () => act(() => new Promise((resolve) => setTimeout(resolve)));

function Page() {
  return JSON.stringify(useAccount());
}

/** Who the page says is signed in. `undefined` if it isn't there yet. */
function account(): Account | null | undefined {
  const text = document.body.textContent!;
  return text === "Signing in" ? undefined : JSON.parse(text);
}

/** Opens the site at this address. The server answers once the test says so. */
function openSite(search = "") {
  // jsdom can't load a page again, so `location` is a copy.
  const location = { ...window.location, search, reload, replace };
  vi.stubGlobal("location", location);
  let respond: (response: Response | Promise<Response>) => void = () => {};
  const fetchMock = vi.fn(
    () => new Promise<Response>((resolve) => (respond = resolve)),
  );
  vi.stubGlobal("fetch", fetchMock);

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AccountProvider fallback="Signing in">
        <Page />
      </AccountProvider>
    </QueryClientProvider>,
  );

  async function answer(response: Response | Promise<Response>) {
    respond(response);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    await moment();
  }
  const answerUser = (user: Account | null) => answer(Response.json({ user }));
  /** It was the account that the page has asked for. */
  async function answerDeleted() {
    respond(Response.json({ user: null, deleted: true }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    await moment();
  }
  return { answer, answerUser, answerDeleted, fetchMock };
}

/** What another tab does. This one only gets an event. */
async function inAnotherTab(change: () => void) {
  change();
  window.dispatchEvent(new StorageEvent("storage"));
  await moment();
}

/** The browser shows the page, for example after the Back button. */
async function showPage({ persisted }: { persisted: boolean }) {
  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted }));
  await moment();
}

test.each([
  ["nobody, then Ada", null, ADA],
  ["Ada, then nobody", ADA, null],
  ["Ada, then Bob", ADA, BOB],
  ["Ada, and still Ada", ADA, ADA],
])(
  "the remembered account is there at once, until the server has answered (%s)",
  async (_, remembered, user) => {
    saveAccount(remembered);
    const { answerUser, fetchMock } = openSite();
    expect(account()).toEqual(remembered);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/me", {
      headers: remembered ? { "X-User-Id": remembered.id } : {},
      signal: remembered ? expect.any(AbortSignal) : undefined,
    });

    await answerUser(user);

    expect(account()).toEqual(user);
    expect(readAccount()).toEqual(user);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  },
);

test("coming back to the tab doesn't ask the server again", async () => {
  const { answerUser, fetchMock } = openSite();
  await answerUser(null);

  window.dispatchEvent(new Event("visibilitychange"));
  await moment();

  expect(fetchMock).toHaveBeenCalledOnce();
});

const NO_ANSWER: [string, () => Response | Promise<Response>][] = [
  ["no network", () => Promise.reject(new TypeError("no network"))],
  ["WorkOS is down", () => Response.json({}, { status: 503 })],
];

test.each(NO_ANSWER)(
  "the remembered account stays if the server can't say who it is (%s)",
  async (_, failure) => {
    saveAccount(ADA);
    const { answer } = openSite();

    await answer(failure());

    expect(account()).toEqual(ADA);
    expect(readAccount()).toEqual(ADA);
  },
);

/** An account with a quiz in this browser. A page can't open its database any more once it was deleted. */
async function saveQuizOf(id: string): Promise<Account> {
  await withDatabase(id, (db) => db.put("attempts", {}, "quiz"));
  return { id, email: "eve@example.com" };
}
const databases = async () =>
  (await indexedDB.databases()).map(({ name }) => name);

test.each([
  ["when the page opens", "", "user_eve"],
  ["right after signing in, if that didn't work", "?sign-in=done", "user_kim"],
])(
  "if the remembered account was deleted elsewhere, it's deleted here too (%s)",
  async (_, search, id) => {
    const deleted = await saveQuizOf(id);
    saveAccount(deleted);
    const { answerDeleted } = openSite(search);
    const before = account();

    await answerDeleted();

    expect(replace).toHaveBeenCalledExactlyOnceWith("/?account=deleted");
    expect(readAccount()).toBeNull();
    expect(await databases()).not.toContain(`langchain-quiz ${id}`);
    // Until that page is there, this one doesn't change any more.
    expect(account()).toEqual(before);
  },
);

test("somebody else who has signed in in the meantime stays signed in when the old account is gone", async () => {
  saveAccount(ADA);
  const { answer } = openSite();

  saveAccount(BOB);
  await answer(Response.json({ user: null, deleted: true }));

  expect(account()).toEqual(BOB);
  expect(readAccount()).toEqual(BOB);
  expect(replace).not.toHaveBeenCalled();
});

test("right after signing in, no page is there until the server has said who it is", async () => {
  saveAccount(BOB); // From an earlier session.
  const { answerUser } = openSite("?sign-in=done");
  expect(account()).toBeUndefined();

  await answerUser(ADA);

  expect(account()).toEqual(ADA);
  expect(readAccount()).toEqual(ADA);
});

test.each([
  ...NO_ANSWER,
  ["nobody is signed in", () => Response.json({ user: null })] as const,
])(
  "right after signing in, it's nobody if the server doesn't say who it is (%s)",
  async (_, failure) => {
    saveAccount(BOB);
    const { answer } = openSite("?sign-in=done");

    await answer(failure());

    expect(account()).toBeNull();
  },
);

test("an answer from before the visitor signed out doesn't sign them in again", async () => {
  saveAccount(ADA);
  const { answerUser } = openSite();

  saveAccount(null);
  await answerUser(ADA);

  expect(account()).toBeNull();
  expect(readAccount()).toBeNull();
});

test("signing in in another tab signs this one in as well", async () => {
  const { answerUser } = openSite();
  await answerUser(null);

  await inAnotherTab(() => saveAccount(ADA));

  expect(account()).toEqual(ADA);
  expect(reload).not.toHaveBeenCalled();
});

test.each([
  ["signs out", null],
  ["signs in somebody else", BOB],
])("if another tab %s, this one loads itself again", async (_, other) => {
  saveAccount(ADA);
  const { answerUser } = openSite();
  await answerUser(ADA);

  await inAnotherTab(() => saveAccount(other));

  expect(reload).toHaveBeenCalledOnce();
  // Until that has happened, a late step here can't bring back what the other tab has deleted.
  await expect(withDatabase(ADA.id, async () => {})).rejects.toThrow();
});

test("if another tab saves something else, or a new email address, this one stays as it is", async () => {
  saveAccount(ADA);
  const { answerUser } = openSite();
  await answerUser(ADA);

  await inAnotherTab(() => localStorage.setItem("theme", "dark"));
  expect(account()).toEqual(ADA);
  const renamed = { ...ADA, email: "ada.lovelace@example.com" };
  await inAnotherTab(() => saveAccount(renamed));
  expect(account()).toEqual(renamed);

  expect(reload).not.toHaveBeenCalled();
});

test("another tab doesn't end the wait right after signing in", async () => {
  const { answerUser } = openSite("?sign-in=done");

  await inAnotherTab(() => localStorage.setItem("theme", "dark"));
  expect(account()).toBeUndefined();

  await answerUser(ADA);
  expect(account()).toEqual(ADA);
});

test("a page that the Back button brings back loads itself again if the visitor has signed out since", async () => {
  saveAccount(ADA);
  const { answerUser } = openSite();
  await answerUser(ADA);
  await showPage({ persisted: true });
  expect(reload).not.toHaveBeenCalled();

  saveAccount(null); // The page is asleep, so it gets no event.
  await showPage({ persisted: false }); // This one was loaded just now.
  expect(reload).not.toHaveBeenCalled();
  await showPage({ persisted: true });
  expect(reload).toHaveBeenCalledOnce();
});

test("a page that the Back button brings back knows who has signed in since", async () => {
  const { answerUser } = openSite();
  await answerUser(null);

  saveAccount(ADA);
  await showPage({ persisted: true });

  expect(account()).toEqual(ADA);
  expect(reload).not.toHaveBeenCalled();
});
