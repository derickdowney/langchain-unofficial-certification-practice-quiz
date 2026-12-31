import { expect, test } from "vitest";
import {
  chooseQuiz,
  withAnswersOf,
  type BeforeLoad,
} from "@/features/take_quiz/chooseQuiz";
import {
  startQuiz,
  toAccountQuiz,
  type Quiz,
} from "@/features/take_quiz/logic";
import { request } from "@/features/take_quiz/test-helpers";

const FINISHED_AT = "2026-12-16T21:59:00.000Z";

/** A quiz of three questions with these answers, at the first question without one. It started at this minute. */
function quiz(id: string, minute: number, ...answers: number[][]): Quiz {
  return {
    ...startQuiz(id, `2026-12-16T21:${minute}:00.000Z`, request),
    answers,
    position: answers.length,
    ...(answers.length === 3 && { finishedAt: FINISHED_AT }),
  };
}

/** The page of the quiz as it is after an answer, before the visitor goes on. */
const stillAt = (position: number, of: Quiz): Quiz => ({ ...of, position });

const mine = quiz("mine", 30, [0]);
const earlier = quiz("earlier", 10, [1], [2]);
const later = quiz("later", 50);

/**
 * What the mode goes on with, as "ID: its answers @ its place". `account` has these quizzes. Before it was asked,
 * this browser had `had`, and had nothing left to send but what is in `unsent`.
 */
function choose(
  now: Quiz | null,
  {
    account = [],
    had = now,
    unsent = [],
    isOnScreen = false,
  }: {
    account?: Quiz[];
    had?: Quiz | null;
    unsent?: string[];
    isOnScreen?: boolean;
  },
): string | null {
  const before: BeforeLoad = {
    settled: had && !unsent.includes(had.id) ? [had] : [],
    known: [...(had ? [had.id] : []), ...unsent],
  };
  const theirs = {
    quizzes: account.map(toAccountQuiz),
    unfinished: account
      .filter(({ answers }) => answers.length < 3)
      .toSorted((a, b) => b.startedAt.localeCompare(a.startedAt)),
  };
  const next = chooseQuiz(now, theirs, before, isOnScreen);
  return next && `${next.id}: ${next.answers.join(" ")} @${next.position}`;
}

const BOTH = [false, true];

test("an empty browser goes on with the quiz that was started last", () => {
  expect(choose(null, {})).toBeNull();
  expect(choose(null, { account: [earlier] })).toBe("earlier: 1 2 @2");
  expect(choose(null, { account: [earlier, later] })).toBe("later:  @0");
});

test("a quiz that another tab has started, sent and finished since then isn't open again", () => {
  const now = quiz("mine", 30, [0], [1, 2], [0]);
  expect(choose(now, { account: [mine], had: null })).toBe("mine: 0 1,2 0 @3");
});

test.each(BOTH)(
  "the same quiz with the same answers stays at its place (on screen: %s)",
  (isOnScreen) => {
    for (const position of [0, 1]) {
      const copy = stillAt(position, mine);
      expect(choose(copy, { account: [mine], isOnScreen })).toBe(
        `mine: 0 @${position}`,
      );
    }
  },
);

test.each(BOTH)(
  "a quiz that got further on another device goes on from there (on screen: %s)",
  (isOnScreen) => {
    const further = quiz("mine", 30, [2], [0, 2]);
    expect(choose(mine, { account: [further], isOnScreen })).toBe(
      "mine: 2 0,2 @2",
    );
    const finished = quiz("mine", 30, [0], [0, 2], [1]);
    expect(choose(mine, { account: [finished], isOnScreen })).toBe(
      "mine: 0 0,2 1 @3",
    );
  },
);

test.each(BOTH)(
  "a quiz that was started later on another device takes the place of this one (on screen: %s)",
  (isOnScreen) => {
    // Whether the account still has the older one, or somebody has replaced it.
    for (const account of [[mine, later], [later]]) {
      expect(choose(mine, { account, isOnScreen })).toBe("later:  @0");
    }
    // The same if it has the older one's results: they are in the history.
    const finished = quiz("mine", 30, [0], [0, 2], [1]);
    expect(choose(mine, { account: [finished, later], isOnScreen })).toBe(
      "later:  @0",
    );
  },
);

test("a quiz that was started earlier waits until this one is finished or deleted", () => {
  const account = [mine, earlier];
  expect(choose(mine, { account })).toBe("mine: 0 @1");

  const finished = quiz("mine", 30, [0], [0, 2], [1]);
  expect(choose(finished, { account: [finished, earlier] })).toBe(
    "earlier: 1 2 @2",
  );
  expect(choose(mine, { account: [finished, earlier] })).toBe(
    "earlier: 1 2 @2",
  );
  expect(choose(mine, { account: [earlier] })).toBe("earlier: 1 2 @2");
});

test("on the page of a quiz, one that was started earlier never takes its place", () => {
  const isOnScreen = true;
  expect(choose(mine, { account: [mine, earlier], isOnScreen })).toBe(
    "mine: 0 @1",
  );
  const finished = quiz("mine", 30, [0], [0, 2], [1]);
  expect(choose(mine, { account: [finished, earlier], isOnScreen })).toBe(
    "mine: 0 0,2 1 @3",
  );
  expect(choose(mine, { account: [earlier], isOnScreen })).toBeNull();
});

test.each(BOTH)(
  "a quiz that was deleted on another device goes (on screen: %s)",
  (isOnScreen) => {
    expect(choose(mine, { account: [], isOnScreen })).toBeNull();
  },
);

test.each(BOTH)(
  "what the visitor does while the account is asked stays (on screen: %s)",
  (isOnScreen) => {
    const had = mine;
    const answered = stillAt(1, quiz("mine", 30, [0], [0, 2]));
    // Whatever the account says about this quiz, and about others.
    for (const account of [[mine], [], [mine, later], [later], [earlier]]) {
      expect(choose(answered, { account, had, isOnScreen })).toBe(
        "mine: 0 0,2 @1",
      );
    }
    // Or if that answer was given right before, and is still to be sent.
    for (const account of [[mine], [], [later]]) {
      const unsent = ["mine"];
      expect(choose(mine, { account, unsent, isOnScreen })).toBe("mine: 0 @1");
    }
    // A new quiz, in place of the one before.
    for (const account of [[], [mine], [earlier]]) {
      expect(choose(later, { account, had, isOnScreen })).toBe("later:  @0");
    }
  },
);

test("an answer from another device counts, even if the visitor has gone on in the meantime", () => {
  const had = mine;
  const now = quiz("mine", 30, [0], [0, 2]);
  expect(choose(now, { account: [quiz("mine", 30, [3])], had })).toBe(
    "mine: 3 0,2 @2",
  );
});

test("a quiz that is finished, replaced or deleted here in the meantime doesn't come back", () => {
  const had = mine;
  const finished = quiz("mine", 30, [0], [0, 2], [1]);
  expect(choose(finished, { account: [mine], had })).toBe("mine: 0 0,2 1 @3");
  expect(choose(null, { account: [mine], had })).toBeNull();
  expect(choose(null, { account: [mine, earlier], had })).toBe(
    "earlier: 1 2 @2",
  );
  // It was deleted right before, and the account doesn't know it yet.
  expect(
    choose(null, { account: [mine], had: null, unsent: ["mine"] }),
  ).toBeNull();
});

test.each(BOTH)(
  "a quiz with every answer waits for the click on its results (on screen: %s)",
  (isOnScreen) => {
    const answered = stillAt(2, quiz("mine", 30, [0], [0, 2], [1]));
    for (const account of [[answered], [answered, later], [later], []]) {
      expect(choose(answered, { account, isOnScreen })).toBe(
        "mine: 0 0,2 1 @2",
      );
    }
  },
);

test("the results on the screen stay, whatever has started elsewhere", () => {
  const finished = quiz("mine", 30, [0], [0, 2], [1]);
  for (const account of [[finished, later], [finished, earlier], []]) {
    expect(choose(finished, { account, isOnScreen: true })).toBe(
      "mine: 0 0,2 1 @3",
    );
  }
  expect(choose(finished, { account: [finished, later] })).toBe("later:  @0");
  expect(choose(finished, { account: [] })).toBe("mine: 0 0,2 1 @3");

  // But they show the answers that count.
  const other = quiz("mine", 30, [0], [0, 2], [0]);
  expect(choose(finished, { account: [other], isOnScreen: true })).toBe(
    "mine: 0 0,2 0 @3",
  );
});

test("the account's answers take the place of others, and nothing else changes", () => {
  const same = toAccountQuiz(mine);
  expect(withAnswersOf(same, mine)).toBe(mine);
  // Fewer than here: the rest is on its way.
  const ahead = quiz("mine", 30, [0], [0, 2]);
  expect(withAnswersOf(same, ahead)).toBe(ahead);

  const other = toAccountQuiz(quiz("mine", 30, [1]));
  expect(withAnswersOf(other, ahead)).toEqual({
    ...ahead,
    answers: [[1], [0, 2]],
  });
  expect(withAnswersOf(other, stillAt(0, mine))).toEqual({
    ...mine,
    answers: [[1]],
    position: 0, // It still shows the question, now with the answer that counts.
  });

  const finished = quiz("mine", 30, [0], [0, 2], [1]);
  expect(withAnswersOf(toAccountQuiz(finished), mine)).toEqual(finished);
});
