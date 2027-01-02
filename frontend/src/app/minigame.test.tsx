// The way to the minigame: the results name it (MinigameNews.tsx), and the start page opens it (SetupRoute.tsx).
import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { results, routes } from "@/app/routes";
import { saveScore } from "@/features/play_minigame/store";
import { toAttempt, type Quiz } from "@/features/take_quiz/logic";
import { saveAttempt } from "@/shared/attempts/store";
import { useAttempts } from "@/shared/attempts/useAttempts";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";
import { DEFAULT_SETTINGS } from "@/shared/quiz_settings";
import { useShortcuts } from "@/shared/ui/useShortcuts";

const TIME = "2026-12-16T21:43:42.000Z";
const [MCP, SKILLS] = [
  ["Course", "MCP"],
  ["Course", "Skills"],
];

const bank: QuestionBank = {
  format: BANK_FORMAT,
  version: "a",
  topics: [["Course"], MCP, SKILLS],
  questions: [MCP, SKILLS].map((topic, i) => ({
    id: topic[1],
    revision_id: i,
    type: "true_false",
    section: "build",
    topic,
    prompt: `About ${topic[1]}`,
    choices: [
      { id: 0, text: "True", correct: true },
      { id: 1, text: "False", correct: false },
    ],
    tags: [],
  })),
};

/** A finished exam of these topics, with every answer right or wrong. */
function exam(topics: string[][], { right = true, id = "now" } = {}): Quiz {
  const questions = bank.questions.filter(({ topic }) =>
    topics.some((chosen) => chosen[1] === topic[1]),
  );
  return {
    id,
    startedAt: TIME,
    mode: "exam",
    bankVersion: "a",
    settings: { ...DEFAULT_SETTINGS, topics },
    topics: bank.topics,
    questions,
    answers: questions.map(() => [right ? 0 : 1]),
    position: questions.length,
  };
}

const earlier = (topics: string[][], right = true) =>
  exam(topics, { right, id: `earlier-${topics.join()}-${right}` });

const save = (quiz: Quiz) =>
  saveAttempt(null, toAttempt(quiz, TIME), quiz.questions as BankQuestion[]);

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory()); // An empty database for each test.
  localStorage.clear();
});

function open(path: string, ...more: RouteObject[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(bank)),
  );
  renderHook(useShortcuts); // As App does.
  const router = createMemoryRouter([...routes, ...more], {
    initialEntries: [path],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

/** Appears together with everything else that waits for the finished quizzes and the questions. */
function Loaded() {
  const attempts = useAttempts();
  const { status } = useQuestionBank();
  return attempts && status === "ready" && <p>All is loaded</p>;
}

/** Shows the results of a quiz that has just ended. */
async function openResults(quiz: Quiz) {
  const element = (
    <main>
      {results(quiz)}
      <Loaded />
    </main>
  );
  open("/results", { path: "/results", element });
  await screen.findByText("All is loaded");
}

test.each<{ name: string; before: Quiz[]; quiz: Quiz; saved?: boolean }>([
  {
    name: "the last missing topic, while the browser is still saving it",
    before: [earlier([MCP]), earlier([SKILLS], false)],
    quiz: exam([SKILLS]),
  },
  {
    name: "the last missing topic, after a refresh",
    before: [earlier([MCP])],
    quiz: exam([SKILLS]),
    saved: true,
  },
  {
    name: "every topic at once",
    before: [],
    quiz: exam([MCP, SKILLS]),
  },
])(
  "the results say where the game is after an exam that wins $name",
  async ({ before, quiz, saved = false }) => {
    await Promise.all(before.map(save));
    if (saved) await save(quiz);
    await openResults(quiz);

    expect(screen.getByText(/minigame/)).toHaveTextContent(
      "Every topic has a gold star. There's now a minigame in Exam Mode, below the topics.",
    );
  },
);

test.each<{ name: string; before: Quiz[]; quiz: Quiz }>([
  {
    name: "while another topic has no star",
    before: [earlier([MCP], false)],
    quiz: exam([SKILLS]),
  },
  {
    name: "after an exam that didn't win one",
    before: [earlier([MCP])],
    quiz: exam([SKILLS], { right: false }),
  },
  {
    name: "when every topic already had one",
    before: [earlier([MCP]), earlier([SKILLS])],
    quiz: exam([SKILLS]),
  },
  {
    name: "after a practice quiz",
    before: [earlier([MCP])],
    quiz: { ...exam([SKILLS]), mode: "practice" },
  },
])("they don't say it $name", async ({ before, quiz }) => {
  await Promise.all(before.map(save));
  await openResults(quiz);
  expect(screen.queryByText(/minigame/)).toBeNull();
});

test("in the history, the same exam doesn't say it", async () => {
  await Promise.all([earlier([MCP]), exam([SKILLS])].map(save));
  open("/history/now");
  expect(await screen.findByText("Your score: 100%")).toBeVisible();
  expect(screen.queryByText(/minigame/)).toBeNull();
});

test("the start page has the best score, and Start quiz opens the game", async () => {
  const user = userEvent.setup();
  await save(earlier([MCP, SKILLS]));
  saveScore(14);
  open("/");
  await user.click(await screen.findByRole("radio", { name: /^Exam Mode/ }));
  await user.click(screen.getByText(/^Exam topics/));
  await user.click(await screen.findByRole("checkbox", { name: "Minigame" }));
  expect(screen.getByText("Best score: 14")).toBeVisible();

  await user.keyboard("{Enter}");
  expect(
    screen.getByRole("heading", { name: "Jump over the wrong answers" }),
  ).toBeVisible();

  await user.click(screen.getByRole("link", { name: "Back to the start" }));
  expect(
    await screen.findByRole("radio", { name: /^Exam Mode/ }),
  ).toBeChecked();
});
