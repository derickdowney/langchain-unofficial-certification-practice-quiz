import type { Account } from "@/shared/account/store";
import { givenAnswers, type AccountQuiz } from "@/shared/attempts/attempt";
import {
  BANK_FORMAT,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";

/**
 * Our server, in place of `fetch`, with the quizzes of a single account. It answers as the real one does
 * (`backend/features`), but it takes the browser's own grading. An answer that comes without one is right.
 */
export class FakeServer {
  /** What it was asked, for example "POST /attempts". */
  readonly requests: string[] = [];
  /** What the account has, by quiz ID. */
  readonly quizzes = new Map<string, AccountQuiz>();
  bank: QuestionBank = {
    format: BANK_FORMAT,
    version: "a",
    topics: [],
    questions: [],
  };
  /** Every version of a question that there ever was. */
  questions: BankQuestion[] = [];
  /** Whose session the browser has. */
  signedIn: Account | null;
  /** How many questions the account has room for, in all its quizzes together. */
  room = Infinity;
  /** The IDs of the accounts that were deleted. */
  readonly deleted = new Set<string>();

  constructor(signedIn: Account | null) {
    this.signedIn = signedIn;
  }

  readonly fetch = async (
    url: string,
    { method = "GET", headers, body }: RequestInit = {},
  ): Promise<Response> => {
    const [path, query] = url.replace("/api", "").split("?");
    this.requests.push(`${method} ${path}`);
    const user = new Headers(headers).get("X-User-Id");
    if (path === "/me" && method === "GET") {
      const deleted = !this.signedIn && this.deleted.has(user ?? "");
      return Response.json({
        user: this.signedIn,
        ...(deleted && { deleted }),
      });
    }
    if (path === "/question-bank") {
      return Response.json(this.bank);
    }
    if (path === "/question-revisions") {
      const ids = new URLSearchParams(query).getAll("id").map(Number);
      const questions = this.questions.filter((q) =>
        ids.includes(q.revision_id),
      );
      return ids.length > 100
        ? new Response(null, { status: 422 })
        : Response.json({ questions });
    }
    if (user === null || user !== this.signedIn?.id) {
      return new Response(null, { status: 401 });
    }
    if (path === "/me") {
      this.quizzes.clear();
      this.deleted.add(user);
      this.signedIn = null;
      return new Response(null, { status: 204 });
    }
    const [, id] = path.match(/^\/attempts\/([^/]+)/) ?? [];
    const sent = body ? JSON.parse(body as string) : null;
    if (method === "GET") {
      const time = (quiz: AccountQuiz) => quiz.finished_at ?? quiz.started_at;
      const attempts = [...this.quizzes.values()].toSorted((a, b) =>
        time(b).localeCompare(time(a)),
      );
      return Response.json({ attempts });
    }
    if (method === "DELETE") {
      const ifUnanswered = query === "if_unanswered=true";
      for (const quiz of [...this.quizzes.values()]) {
        const isFinished = quiz.finished_at !== null;
        const isKept = ifUnanswered && givenAnswers(quiz).length > 0;
        if (id ? quiz.id === id && !isFinished && !isKept : isFinished) {
          this.quizzes.delete(quiz.id);
        }
      }
      return new Response(null, { status: 204 });
    }
    if (id) {
      const isValid = (sent.answers as unknown[]).every(Array.isArray);
      return isValid && this.quizzes.has(id)
        ? this.#fill(id, sent.answers, sent.finished_at)
        : new Response(null, { status: isValid ? 404 : 422 });
    }
    const quiz = sent as AccountQuiz;
    if (!this.quizzes.has(quiz.id)) {
      const all = [...this.quizzes.values(), quiz];
      if (all.flatMap(({ answers }) => answers).length > this.room) {
        return new Response(null, { status: 413 });
      }
      const open = { selected: null, correct: null };
      this.quizzes.set(quiz.id, {
        ...quiz,
        finished_at: null,
        answers: quiz.answers.map((answer) => ({ ...answer, ...open })),
      });
    }
    const graded = quiz.answers.map(({ correct }) => correct);
    return this.#fill(quiz.id, givenAnswers(quiz), quiz.finished_at, graded);
  };

  /** The first answer to a question counts. */
  #fill(
    id: string,
    answers: number[][],
    finished_at: string | null,
    graded: (boolean | null)[] = [],
  ) {
    const quiz = this.quizzes.get(id)!;
    quiz.answers = quiz.answers.map((answer, i) => {
      const selected = answers[i];
      return answer.selected === null && selected
        ? { ...answer, selected, correct: graded[i] ?? true }
        : answer;
    });
    if (quiz.answers.every(({ selected }) => selected !== null)) {
      quiz.finished_at ??= finished_at ?? new Date().toISOString();
    }
    return Response.json({
      answers: givenAnswers(quiz),
      finished_at: quiz.finished_at,
    });
  }
}
