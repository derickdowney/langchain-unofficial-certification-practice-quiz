import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import { DeleteAccount } from "@/features/delete_account/DeleteAccount";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { inTurn } from "@/shared/account/send";
import { readAccount, saveAccount, type Account } from "@/shared/account/store";
import { FakeServer } from "@/shared/account/test-helpers";
import type { Attempt } from "@/shared/attempts/attempt";
import { saveAttempt } from "@/shared/attempts/store";
import { withDatabase } from "@/shared/database";
import type { QuizMode } from "@/shared/quiz_settings";

/** Another one in each test, because a page can't open an account's database any more once it was deleted. */
let account: Account;
let server: FakeServer;
let tests = 0;

const replace = vi.fn<(address: string) => void>();

beforeEach(() => {
  tests += 1;
  account = { id: `user_${tests}`, email: "ada@example.com" };
  saveAccount(account);
  server = new FakeServer(account);
  vi.stubGlobal("indexedDB", new IDBFactory()); // Only these databases for each test.
  replace.mockReset();
  // jsdom can't open another page, so `location` is a copy.
  vi.stubGlobal("location", { ...window.location, replace });
});

/** The account has finished these quizzes, and this browser has them too. */
async function finish(...modes: QuizMode[]) {
  const time = "2026-12-16T21:43:42.000Z";
  for (const [i, mode] of modes.entries()) {
    const attempt: Attempt = {
      id: `quiz ${i}`,
      mode,
      settings: null,
      bank_version: "a",
      started_at: time,
      finished_at: time,
      answers: [],
    };
    server.quizzes.set(attempt.id, attempt);
    await saveAttempt(account.id, attempt, []);
  }
  await withDatabase(account.id, (db) => db.put("loaded", true, "attempts"));
}

/** Opens the page. `answer` can answer a request in place of the server. */
function open(answer: typeof server.fetch = server.fetch) {
  vi.stubGlobal("fetch", vi.fn(answer));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AccountProvider fallback="Signing in">
        <DeleteAccount />
      </AccountProvider>
    </QueryClientProvider>,
  );
}

const button = () => screen.queryByRole("button", { name: /^Delet/ });
const dialog = () =>
  screen.queryByRole("dialog", {
    name: "Are you sure you want to delete your account?",
  });

async function clickYes(user: UserEvent) {
  await user.click(button()!);
  await user.click(screen.getByRole("button", { name: "Yes, delete it" }));
}

/** Everything of the account is gone, and the start page says so. */
async function expectDeleted() {
  await waitFor(() =>
    expect(replace).toHaveBeenCalledExactlyOnceWith("/?account=deleted"),
  );
  expect(server.deleted).toEqual(new Set([account.id]));
  expect(readAccount()).toBeNull();
  expect(await indexedDB.databases()).toEqual([]);
  // Until that page is there.
  expect(button()).toHaveTextContent(/^Deleting…$/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
}

test("asks first, and only a Yes deletes the account", async () => {
  const user = userEvent.setup();
  await finish("exam", "practice");
  open();
  await user.click(button()!);
  const choices = within(dialog()!).getAllByRole("button");
  // The first one gets the focus.
  expect(choices.map(({ textContent }) => textContent)).toEqual([
    "No, keep it",
    "Yes, delete it",
  ]);

  await user.click(choices[0]);
  expect(dialog()).not.toBeInTheDocument();
  expect(server.requests).not.toContain("DELETE /me");
  expect(button()).toHaveTextContent(/^Delete account$/);

  await clickYes(user);
  await expectDeleted();
  expect(server.quizzes.size).toBe(0);
});

test.each<[string, QuizMode[] | null, string]>([
  [
    "two",
    ["exam", "practice"],
    "Your 2 quizzes, your stars, and your progress",
  ],
  ["one, but no exam", ["practice"], "Your quiz and your progress"],
  ["none", [], "Your quizzes and your progress"],
  ["unknown yet", null, "Your quizzes, your stars, and your progress"],
])(
  "says what will be gone (finished quizzes: %s)",
  async (_, modes, content) => {
    if (modes) await finish(...modes);
    open();
    await userEvent.click(button()!);

    await waitFor(() =>
      expect(dialog()).toHaveAccessibleDescription(
        `${content} will be gone on all of your devices.`,
      ),
    );
  },
);

test.each<[string, () => Promise<Response>]>([
  ["no network", () => Promise.reject(new TypeError("no network"))],
  ["WorkOS is down", async () => new Response(null, { status: 503 })],
])(
  "if that fails, the page says so, and the visitor can try again (%s)",
  async (_, failure) => {
    const user = userEvent.setup();
    await finish("exam");
    let isDown = true;
    open((url, init) =>
      isDown && init?.method === "DELETE" ? failure() : server.fetch(url, init),
    );
    // For TanStack Query, which would wait for the network.
    window.dispatchEvent(new Event("offline"));
    await clickYes(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Deleting your account didn't work. Please try again.",
    );
    expect(button()).toHaveTextContent(/^Delete account$/);
    expect(readAccount()).toEqual(account);
    expect(await indexedDB.databases()).toHaveLength(1);
    expect(replace).not.toHaveBeenCalled();

    isDown = false;
    window.dispatchEvent(new Event("online"));
    await clickYes(user);
    await expectDeleted();
  },
);

test("if only the answer got lost, the next try finds out that the account is gone", async () => {
  const user = userEvent.setup();
  await finish("exam");
  let isLost = true;
  open(async (url, init) => {
    const response = await server.fetch(url, init);
    if (isLost && init?.method === "DELETE") throw new TypeError("no network");
    return response;
  });
  await clickYes(user);
  expect(await screen.findByRole("alert")).toBeVisible();

  isLost = false;
  await clickYes(user);
  await expectDeleted();
});

test("if the session is over, the page says that the account was not deleted", async () => {
  const user = userEvent.setup();
  await finish("exam");
  open();
  await waitFor(() => expect(server.requests).toEqual(["GET /me"]));
  server.signedIn = null;
  await clickYes(user);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your account wasn't deleted, because you've been signed out. Please sign in again.",
  );
  expect(button()).not.toBeInTheDocument();
  // As after every session that ends by itself.
  expect(readAccount()).toBeNull();
  expect(await indexedDB.databases()).toHaveLength(1);
  expect(replace).not.toHaveBeenCalled();
});

test("waits for an answer that is on its way, which would bring its quiz back", async () => {
  const user = userEvent.setup();
  await finish("exam");
  open();
  let arrive = () => {};
  void inTurn(() => new Promise<void>((resolve) => (arrive = resolve)));
  await clickYes(user);

  await waitFor(() => expect(button()).toHaveTextContent(/^Deleting…$/));
  expect(button()).toHaveAttribute("aria-disabled", "true");
  await user.click(button()!); // Nothing happens.
  expect(dialog()).not.toBeInTheDocument();
  expect(server.requests).not.toContain("DELETE /me");

  arrive();
  await expectDeleted();
  expect(server.requests.filter((r) => r === "DELETE /me")).toHaveLength(1);
});

test("without an account, there is nothing to delete", async () => {
  saveAccount(null);
  server.signedIn = null;
  open();
  await waitFor(() => expect(server.requests).toEqual(["GET /me"]));

  expect(button()).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
