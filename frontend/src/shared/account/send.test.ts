// Also defines the other IndexedDB globals, such as IDBDatabase, which idb needs.
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test, vi } from "vitest";
import { send, type Note } from "@/shared/account/send";
import { FakeServer } from "@/shared/account/test-helpers";
import type { AccountQuiz } from "@/shared/attempts/attempt";
import { closeAccountDatabase, withDatabase } from "@/shared/database";
import { recordAction } from "@/shared/telemetry";

vi.mock("@/shared/telemetry");

const ADA = "user_ada";
const FINISHED_AT = "2026-12-16T21:50:00.000Z";

const ALL_SENT = { all: true, hasNews: false };
const NOT_ALL = { all: false, hasNews: false };

let server: FakeServer;

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  server = new FakeServer({ id: ADA, email: "ada@example.com" });
  vi.stubGlobal("fetch", server.fetch);
  vi.mocked(recordAction).mockClear();
});

/** A quiz of two questions, with these answers so far. */
function quiz(id: string, ...answers: number[][]): AccountQuiz {
  return {
    id,
    mode: "practice",
    settings: null,
    bank_version: "a",
    started_at: "2026-12-16T21:43:42.000Z",
    finished_at: answers.length === 2 ? FINISHED_AT : null,
    answers: [11, 12].map((revision_id, i) => ({
      question_id: `question ${revision_id}`,
      revision_id,
      choice_order: [1, 0],
      ...(answers[i]
        ? { selected: answers[i], correct: true }
        : { selected: null, correct: null }),
    })),
  };
}

const NO_NETWORK = () => Promise.reject(new TypeError("no network"));

const note = (id: string, value: Note) =>
  withDatabase(ADA, (db) => db.put("unsent", value, id));
const left = () => withDatabase(ADA, (db) => db.getAll("unsent"));

/** Holds the answer to the next request back, until the test calls what this gives. */
function holdNextAnswer() {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let isHeld = false;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const response = await server.fetch(url, init);
    if (!isHeld) {
      isHeld = true;
      await held;
    }
    return response;
  });
  return release;
}

const asked = (count: number) =>
  vi.waitFor(() => expect(server.requests).toHaveLength(count));

test("a new quiz goes to the account whole, and after that only its answers do", async () => {
  await note("a", { attempt: quiz("a"), isNew: true });
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect(server.quizzes.get("a")).toEqual(quiz("a"));
  expect(await left()).toEqual([]);

  await note("a", { attempt: quiz("a", [1], [0]), isNew: false });
  expect(await send(ADA)).toEqual(ALL_SENT);

  expect(server.quizzes.get("a")).toEqual(quiz("a", [1], [0]));
  expect(server.requests).toEqual([
    "POST /attempts",
    "POST /attempts/a/answers",
  ]);
  expect(await left()).toEqual([]);
});

/** What the account has already. */
const inAccount = (...quizzes: AccountQuiz[]) => {
  for (const other of quizzes) server.quizzes.set(other.id, other);
};
const EARLIER = "2026-12-16T21:00:00.000Z";
const LATER = "2026-12-16T21:45:00.000Z";

test.each<[string, AccountQuiz[]]>([
  ["nothing else", []],
  ["an earlier one", [{ ...quiz("b"), started_at: EARLIER }]],
  [
    "a later one in the other mode",
    [{ ...quiz("b"), started_at: LATER, mode: "exam" }],
  ],
  [
    "a later one that is finished",
    [{ ...quiz("b", [1], [1]), started_at: LATER }],
  ],
])(
  "a quiz that another device has deleted goes to the account again, as a whole (there is %s)",
  async (_, quizzes) => {
    inAccount(...quizzes);
    await note("a", { attempt: quiz("a", [1]), isNew: false });

    expect(await send(ADA)).toEqual(ALL_SENT);

    expect(server.requests).toEqual([
      "POST /attempts/a/answers",
      "GET /attempts",
      "POST /attempts",
    ]);
    expect(server.quizzes.get("a")).toEqual(quiz("a", [1]));
    expect(await left()).toEqual([]);
  },
);

test("a quiz that another device has replaced with a newer one is given up", async () => {
  const newer = { ...quiz("b"), started_at: LATER };
  inAccount(newer);
  await note("a", { attempt: quiz("a", [1]), isNew: false });

  expect(await send(ADA)).toEqual({ all: true, hasNews: true });

  expect(server.requests).toEqual([
    "POST /attempts/a/answers",
    "GET /attempts",
  ]);
  expect([...server.quizzes.values()]).toEqual([newer]);
  expect(await left()).toEqual([]);
});

test("but if it was finished here, it goes to the history", async () => {
  inAccount({ ...quiz("b"), started_at: LATER });
  await note("a", { attempt: quiz("a", [1], [0]), isNew: false });

  expect(await send(ADA)).toEqual(ALL_SENT);

  expect(server.requests).toEqual([
    "POST /attempts/a/answers",
    "POST /attempts",
  ]);
  expect(server.quizzes.get("a")).toEqual(quiz("a", [1], [0]));
});

test("if the account can't be asked whether there's a newer one, the answer stays here", async () => {
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    url === "/api/attempts" ? NO_NETWORK() : server.fetch(url, init),
  );
  const waiting: Note = { attempt: quiz("a", [1]), isNew: false };
  await note("a", waiting);

  expect(await send(ADA)).toEqual(NOT_ALL);

  expect(await left()).toEqual([waiting]);
});

test.each<{ name: string; theirs: number[][]; hasNews: boolean }>([
  { name: "nothing of it", theirs: [], hasNews: false },
  { name: "the same answer", theirs: [[1]], hasNews: false },
  { name: "another answer", theirs: [[0]], hasNews: true },
  { name: "one more", theirs: [[1], [0]], hasNews: true },
])(
  "it's news if another device was faster (the account has $name)",
  async ({ theirs, hasNews }) => {
    for (const isNew of [false, true]) {
      inAccount(quiz("a", ...theirs));
      await note("a", { attempt: quiz("a", [1]), isNew });

      expect(await send(ADA)).toEqual({ all: true, hasNews });

      // The first answer to a question counts.
      expect(server.quizzes.get("a")).toEqual(
        quiz("a", ...(theirs.length ? theirs : [[1]])),
      );
      expect(await left()).toEqual([]);
    }
  },
);

test("a quiz without an answer here is deleted only if the account has none either", async () => {
  inAccount(quiz("a", [1]), quiz("b"), quiz("c", [1]));
  await note("a", { deleted: true, ifUnanswered: true });
  await note("b", { deleted: true, ifUnanswered: true });
  await note("c", { deleted: true, ifUnanswered: false });

  expect(await send(ADA)).toEqual(ALL_SENT);

  expect([...server.quizzes.keys()]).toEqual(["a"]);
  expect(await left()).toEqual([]);
});

test("without an account, or without anything new, nothing is sent", async () => {
  expect(await send(null)).toEqual(ALL_SENT);
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect(server.requests).toEqual([]);
});

const NO_JSON = async () => new Response("<!doctype html>");
const status = (code: number) => async () =>
  new Response(null, { status: code });

test.each([
  { name: "no answer", answer: NO_NETWORK, requests: 1 },
  { name: "something else than the API", answer: NO_JSON, requests: 1 },
  { name: "401: the session has ended", answer: status(401), requests: 1 },
  { name: "500", answer: status(500), requests: 2 },
  { name: "503", answer: status(503), requests: 2 },
  { name: "408", answer: status(408), requests: 2 },
  { name: "429", answer: status(429), requests: 2 },
])(
  "what couldn't be sent stays, and goes along the next time ($name)",
  async ({ answer, requests }) => {
    const fetchMock = vi.fn(answer);
    vi.stubGlobal("fetch", fetchMock);
    const both: Note[] = [
      { attempt: quiz("a", [1]), isNew: true },
      { attempt: quiz("b", [0]), isNew: true },
    ];
    await note("a", both[0]);
    await note("b", both[1]);

    expect(await send(ADA)).toEqual(NOT_ALL);

    // Without a network, the second one doesn't even try. But one that crashes the server must not hold it up.
    expect(fetchMock).toHaveBeenCalledTimes(requests);
    expect(await left()).toEqual(both);
    expect(recordAction).not.toHaveBeenCalled();

    vi.stubGlobal("fetch", server.fetch);
    expect(await send(ADA)).toEqual(ALL_SENT);
    expect([...server.quizzes.values()]).toEqual([
      quiz("a", [1]),
      quiz("b", [0]),
    ]);
    expect(await left()).toEqual([]);
  },
);

test.each([400, 409, 422])(
  "what the server refuses is given up, and recorded (%s)",
  async (code) => {
    vi.stubGlobal("fetch", status(code));
    await note("a", { attempt: quiz("a", [1]), isNew: false });

    expect(await send(ADA)).toEqual(ALL_SENT);

    expect(await left()).toEqual([]);
    expect(recordAction).toHaveBeenCalledExactlyOnceWith("quiz.refused", {
      "quiz.id": "a",
      "response.status": code,
    });
  },
);

test("a quiz that a full account has no room for waits here, and no other new one is even tried", async () => {
  inAccount(quiz("c"));
  server.room = 3;
  const waiting: Note[] = [
    { attempt: quiz("a", [1], [0]), isNew: true },
    { attempt: quiz("b"), isNew: true },
  ];
  await note("a", waiting[0]);
  await note("b", waiting[1]);
  await note("c", { attempt: quiz("c", [1]), isNew: false });

  // It counts as all, or the visitor couldn't clear the history, or sign out.
  expect(await send(ADA)).toEqual(ALL_SENT);

  // The account has this one already, so its answers don't need more room.
  expect(server.quizzes.get("c")).toEqual(quiz("c", [1]));
  expect(server.requests).toEqual([
    "POST /attempts",
    "POST /attempts/c/answers",
  ]);
  expect(await left()).toEqual(waiting);
  expect(recordAction).not.toHaveBeenCalled();

  server.room = 6;
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect([...server.quizzes.keys()]).toEqual(["c", "a", "b"]);
  expect(await left()).toEqual([]);
});

test("deleting a quiz makes room in a full account for the one that waits", async () => {
  inAccount(quiz("old", [1]));
  server.room = 3;
  await note("new", { attempt: quiz("new"), isNew: true });
  await note("old", { deleted: true });

  // The deletion comes last, so the new one has to wait for the next time.
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect([...server.quizzes.keys()]).toEqual([]);

  expect(await send(ADA)).toEqual(ALL_SENT);
  expect([...server.quizzes.keys()]).toEqual(["new"]);
  expect(await left()).toEqual([]);
});

test("an answer that comes while the quiz is on its way is sent after that", async () => {
  const release = holdNextAnswer();
  await note("a", { attempt: quiz("a"), isNew: true });
  const first = send(ADA);
  await asked(1);

  // Two quick answers, each with a call of its own.
  await note("a", { attempt: quiz("a", [1]), isNew: true });
  const second = send(ADA);
  await note("a", { attempt: quiz("a", [1], [0]), isNew: true });
  const third = send(ADA);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(server.requests).toHaveLength(1);

  release();
  expect(await Promise.all([first, second, third])).toEqual(
    Array(3).fill(ALL_SENT),
  );
  // The account knows the quiz by then. And the two answers fit into one request.
  expect(server.requests).toEqual([
    "POST /attempts",
    "POST /attempts/a/answers",
  ]);
  expect(server.quizzes.get("a")).toEqual(quiz("a", [1], [0]));
  expect(await left()).toEqual([]);
});

test("a quiz that is deleted while it's on its way doesn't stay in the account", async () => {
  const release = holdNextAnswer();
  await note("a", { attempt: quiz("a"), isNew: true });
  const first = send(ADA);
  await asked(1);

  await note("a", { deleted: true });
  const second = send(ADA);
  release();

  expect(await Promise.all([first, second])).toEqual([ALL_SENT, ALL_SENT]);
  expect(server.requests).toEqual(["POST /attempts", "DELETE /attempts/a"]);
  expect(server.quizzes.size).toBe(0);
  expect(await left()).toEqual([]);
});

test("a new quiz is in the account before the one that it replaced is gone", async () => {
  await note("a", { deleted: true });
  await note("b", { attempt: quiz("b"), isNew: true });

  expect(await send(ADA)).toEqual(ALL_SENT);

  expect(server.requests).toEqual(["POST /attempts", "DELETE /attempts/a"]);
});

test("two tabs that send the same at the same time do no harm", async () => {
  await note("a", { attempt: quiz("a", [1]), isNew: true });
  // Another copy of the module, as in another tab. In one tab, each request waits for the one before.
  vi.resetModules();
  const other = await import("@/shared/account/send");
  expect(other.send).not.toBe(send);

  expect(await Promise.all([send(ADA), other.send(ADA)])).toEqual([
    ALL_SENT,
    ALL_SENT,
  ]);

  expect(server.requests).toEqual(["POST /attempts", "POST /attempts"]);
  expect([...server.quizzes.values()]).toEqual([quiz("a", [1])]);
  expect(await left()).toEqual([]);
});

test("what another tab has sent in the meantime isn't sent again", async () => {
  const release = holdNextAnswer();
  await note("a", { attempt: quiz("a"), isNew: true });
  await note("b", { attempt: quiz("b"), isNew: true });
  const sending = send(ADA);
  await asked(1);
  await withDatabase(ADA, (db) => db.delete("unsent", "b"));
  release();

  expect(await sending).toEqual(ALL_SENT);
  expect(server.requests).toHaveLength(1);
});

test("nothing goes to the account of somebody else who is signed in by now", async () => {
  server.signedIn = { id: "user_bob", email: "bob@example.com" };
  await note("a", { attempt: quiz("a", [1]), isNew: true });

  expect(await send(ADA)).toEqual(NOT_ALL);

  expect(server.quizzes.size).toBe(0);
  expect(await left()).toHaveLength(1);
});

test("without IndexedDB, there's nothing to send, and it doesn't fail", async () => {
  vi.stubGlobal("indexedDB", undefined);
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect(server.requests).toEqual([]);
});

// The last one: from here on, this file can't open the database of this account.
test("after signing out, an answer that is still on its way fails without a noise", async () => {
  const release = holdNextAnswer();
  await note("a", { attempt: quiz("a"), isNew: true });
  const sending = send(ADA);
  await asked(1);

  closeAccountDatabase(ADA);
  release();

  expect(await sending).toEqual(NOT_ALL);
  expect(await send(ADA)).toEqual(ALL_SENT);
  expect(server.requests).toHaveLength(1);
});
