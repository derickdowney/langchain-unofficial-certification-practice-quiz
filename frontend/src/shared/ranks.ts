import type { Attempt } from "@/shared/attempts/attempt";
import { percent } from "@/shared/grading";
import type { QuestionBank } from "@/shared/question_bank/bank";
import { isWithin, samePath } from "@/shared/question_bank/topics";

/** What an exam wins in a topic: a gold star, a green or a yellow pass, or none of them. */
export type Rank = "gold" | "green" | "yellow" | "red";

/** `percentage` is rounded down (`percent`), so a gold star always means that every answer was right. */
export function rankOf(percentage: number): Rank {
  if (percentage === 100) return "gold";
  if (percentage >= 90) return "green";
  return percentage >= 80 ? "yellow" : "red";
}

/** What the visitor's exams have won so far. */
export interface BestExams {
  /** Every topic with questions in it or below it, in course order. */
  topics: {
    path: string[];
    /**
     * Its best exam, as a percentage, or `null` as long as there is none. A topic with subtopics has 100 once
     * each of them has, no matter in how many exams, and `null` until then.
     */
    best: number | null;
  }[];
  /** How many of those topics have a gold star. */
  stars: number;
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
  const withQuestions = bank.topics
    .map((path) => ({
      path,
      questions: bank.questions.filter(({ topic }) => samePath(topic, path)),
    }))
    .filter(({ questions }) => questions.length > 0)
    .map(({ path, questions }) => ({ path, best: bestIn(questions, exams) }));
  const topics = bank.topics.flatMap((path) => {
    const inside = withQuestions.filter((topic) => isWithin(topic.path, path));
    if (inside.length === 0) {
      return [];
    }
    // Questions sit only in topics without subtopics (content/README.md), so above them, those decide.
    const hasAll = inside.every(({ best }) => best === 100);
    return (
      inside.find((topic) => samePath(topic.path, path)) ?? {
        path,
        best: hasAll ? 100 : null,
      }
    );
  });
  return { topics, stars: topics.filter(({ best }) => best === 100).length };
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
