import type { Attempt } from "@/shared/attempts/attempt";
import { percent } from "@/shared/grading";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { samePath } from "@/shared/question_bank/topics";

/** What an exam wins in a topic: a gold star, a green or a yellow pass, or none of them. */
export type Rank = "gold" | "green" | "yellow" | "red";

/** `percentage` is rounded down (`percent`), so a gold star always means that every answer was right. */
export function rankOf(percentage: number): Rank {
  if (percentage === 100) return "gold";
  if (percentage >= 90) return "green";
  return percentage >= 80 ? "yellow" : "red";
}

/** The visitor's best exams, as percentages. Each is `null` as long as there is none. */
export interface BestExams {
  /** Every topic that has questions, in course order. */
  topics: { path: string[]; best: number | null }[];
  /** How many of those topics have a gold star. */
  stars: number;
  /** Nightmare Mode, which asks about every topic. */
  nightmare: number | null;
}

/** Whether every topic has a gold star, which wins the minigame. */
export function hasEveryStar({ stars, topics }: BestExams): boolean {
  return stars === topics.length;
}

/**
 * Nothing of this is stored. It always follows from the finished quizzes and from the questions that
 * there are now. An exam of several topics counts for each of them, by its score in that topic alone.
 */
export function bestExams(
  bank: QuestionBank,
  attempts: readonly Attempt[],
): BestExams {
  // Practice quizzes don't count: they show right and wrong as they go.
  const exams = attempts.filter(({ mode }) => mode === "exam");
  const topics = bank.topics
    .map((path) => ({
      path,
      questions: bank.questions.filter(({ topic }) => samePath(topic, path)),
    }))
    .filter(({ questions }) => questions.length > 0)
    .map(({ path, questions }) => ({ path, best: bestIn(questions, exams) }));
  return {
    topics,
    stars: topics.filter(({ best }) => best === 100).length,
    nightmare: bestIn(
      bank.questions,
      exams.filter(({ settings }) => !settings || settings.topics.length === 0),
    ),
  };
}

/** The best score in these questions alone. */
function bestIn(
  questions: QuestionBank["questions"],
  exams: readonly Attempt[],
): number | null {
  const ids = new Set(questions.map(({ id }) => id));
  const scores = exams
    .map(({ answers }) =>
      answers.filter((answer) => ids.has(answer.question_id)),
    )
    // Questions sometimes move to another topic. Without this, a single right answer from an older exam
    // could win that topic a gold star.
    .filter((answers) => answers.length >= ids.size / 2)
    .map((answers) =>
      percent({
        correct: answers.filter(({ correct }) => correct).length,
        total: answers.length,
      }),
    );
  return scores.length > 0 ? Math.max(...scores) : null;
}
