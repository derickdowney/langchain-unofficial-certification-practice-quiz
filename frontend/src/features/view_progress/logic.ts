import type { Attempt } from "@/shared/attempts/attempt";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import { isWithin, samePath } from "@/shared/question_bank/topics";

/** The day a quiz was finished, in the visitor's own language and time zone. */
export function day(attempt: Attempt): string {
  return new Date(attempt.finished_at).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });
}

/** What the visitor knew right after a quiz, or before the first one. */
export interface Step {
  /** The quiz, or `null` before the first one. */
  attempt: Attempt | null;
  /** How many questions were right the last time they were asked, in either mode. */
  known: number;
  /** How many were wrong the last time. */
  missed: number;
  /** How many had never been asked. */
  unasked: number;
}

/**
 * The step before the first quiz, and then one for each quiz up to the latest. Only `questions` count,
 * also in the past. `attempts` has the newest first, as `useAttempts` gives them.
 */
export function knownOverTime(
  questions: readonly BankQuestion[],
  attempts: readonly Attempt[],
): Step[] {
  const ids = new Set(questions.map(({ id }) => id));
  // Whether the latest answer to each question was right.
  const latest = new Map<string, boolean>();
  const steps: Step[] = [
    { attempt: null, known: 0, missed: 0, unasked: ids.size },
  ];
  for (const attempt of attempts.toReversed()) {
    for (const { question_id, correct } of attempt.answers) {
      if (ids.has(question_id)) latest.set(question_id, correct);
    }
    const known = [...latest.values()].filter(Boolean).length;
    steps.push({
      attempt,
      known,
      missed: latest.size - known,
      unasked: ids.size - latest.size,
    });
  }
  return steps;
}

/**
 * The quizzes that asked any of these questions, each with only its answers to them. So its score is the one in
 * these questions alone.
 */
export function quizzesAbout(
  questions: readonly BankQuestion[],
  attempts: readonly Attempt[],
): Attempt[] {
  const ids = new Set(questions.map(({ id }) => id));
  return attempts
    .map((attempt) => ({
      ...attempt,
      answers: attempt.answers.filter(({ question_id }) =>
        ids.has(question_id),
      ),
    }))
    .filter(({ answers }) => answers.length > 0);
}

/**
 * How the answers to a question have gone, as the page calls it, and in its order. The first two are the known
 * questions, and the next two the missed ones.
 */
export const KINDS = [
  "Improved",
  "Always right",
  "Slipped back",
  "Never right yet",
  "Not asked yet",
] as const;
export type Kind = (typeof KINDS)[number];

export interface GivenAnswer {
  attempt: Attempt;
  correct: boolean;
}

export interface QuestionProgress {
  question: BankQuestion;
  /** Every answer that the visitor has given to it, the oldest first. */
  answers: GivenAnswer[];
  kind: Kind;
}

export interface TopicProgress {
  /** Its whole path, because names such as "Module 1" appear in several courses. */
  id: string;
  /** The topic's own name, e.g. "MCP". */
  name: string;
  /** How many of its questions were right the last time, how many were wrong, and how many there are. */
  known: number;
  missed: number;
  total: number;
  /** Only the ones right in this topic, in the bank's order. */
  questions: QuestionProgress[];
  /** Their questions count in this topic's numbers as well. */
  subtopics: TopicProgress[];
}

/**
 * The topics that have questions, nested as in the course, with every answer to each question. `attempts` has the
 * newest first. A topic that holds the whole bank is left out if it has subtopics: it's the same as every topic.
 */
export function progressByTopic(
  { questions, topics }: QuestionBank,
  attempts: readonly Attempt[],
): TopicProgress[] {
  const answers = new Map<string, GivenAnswer[]>(
    questions.map(({ id }) => [id, []]),
  );
  for (const attempt of attempts.toReversed()) {
    for (const { question_id, correct } of attempt.answers) {
      answers.get(question_id)?.push({ attempt, correct });
    }
  }
  const all = questions.map((question) => {
    const given = answers.get(question.id)!;
    return { question, answers: given, kind: kindOf(given) };
  });
  let results = topicsBelow([], all, topics);
  while (results.length === 1 && results[0].questions.length === 0) {
    results = results[0].subtopics;
  }
  return results;
}

function kindOf(answers: readonly GivenAnswer[]): Kind {
  const latest = answers.at(-1);
  if (!latest) {
    return "Not asked yet";
  }
  const hasChanged = answers.some(({ correct }) => correct !== latest.correct);
  if (latest.correct) {
    return hasChanged ? "Improved" : "Always right";
  }
  return hasChanged ? "Slipped back" : "Never right yet";
}

/** Each topic right below `parent` that has questions. */
function topicsBelow(
  parent: readonly string[],
  questions: readonly QuestionProgress[],
  topics: readonly string[][],
): TopicProgress[] {
  const depth = parent.length;
  return topics
    .filter((topic) => topic.length === depth + 1 && isWithin(topic, parent))
    .map((topic) => {
      const inside = questions.filter(({ question }) =>
        isWithin(question.topic, topic),
      );
      const latest = inside.map(({ answers }) => answers.at(-1)?.correct);
      return {
        id: topic.join("\n"),
        name: topic[depth],
        known: latest.filter((correct) => correct === true).length,
        missed: latest.filter((correct) => correct === false).length,
        total: inside.length,
        questions: inside.filter(({ question }) =>
          samePath(question.topic, topic),
        ),
        subtopics: topicsBelow(topic, inside, topics),
      };
    })
    .filter(({ total }) => total > 0);
}

/** All of them, each right before its subtopics, with how deep it is nested. */
export function flatten(
  topics: readonly TopicProgress[],
  depth = 0,
): { topic: TopicProgress; depth: number }[] {
  return topics.flatMap((topic) => [
    { topic, depth },
    ...flatten(topic.subtopics, depth + 1),
  ]);
}

/** Every question in these topics and below them. */
export function questionsIn(
  topics: readonly TopicProgress[],
): QuestionProgress[] {
  return flatten(topics).flatMap(({ topic }) => topic.questions);
}

/** Only the questions of this kind, in their topics. The numbers of the topics stay as they are. */
export function onlyKind(
  topics: readonly TopicProgress[],
  kind: Kind,
): TopicProgress[] {
  return topics
    .map((topic) => ({
      ...topic,
      questions: topic.questions.filter((question) => question.kind === kind),
      subtopics: onlyKind(topic.subtopics, kind),
    }))
    .filter(
      ({ questions, subtopics }) =>
        questions.length > 0 || subtopics.length > 0,
    );
}
