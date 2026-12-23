import { isCorrect } from "@/shared/grading";
import { EXAM_SECTIONS, type BankQuestion } from "@/shared/question_bank/bank";

export interface AnsweredQuestion {
  question: BankQuestion;
  /** The ids of the choices the visitor selected. */
  selected: readonly number[];
}

export interface Score {
  correct: number;
  total: number;
}

export interface TopicScore extends Score {
  /** The topic's own name, e.g. "MCP". */
  name: string;
  /** Their questions count in this topic's score as well. */
  subtopics: TopicScore[];
}

export interface SectionScore extends Score {
  /** The section's name, e.g. "Build". */
  name: string;
}

export function score(answered: readonly AnsweredQuestion[]): Score {
  const correct = answered.filter(({ question, selected }) =>
    isCorrect(question.choices, selected),
  );
  return { correct: correct.length, total: answered.length };
}

/** Rounded down, so that 100% always means every answer was right. */
export function percent({ correct, total }: Score): number {
  return total === 0 ? 0 : Math.floor((100 * correct) / total);
}

/**
 * The score for each course that had a question, with its topics below it, in the order of `topics`. In
 * the history, a question's topic can be missing there, because the course has changed since. It then
 * comes last.
 */
export function scoreByTopic(
  answered: readonly AnsweredQuestion[],
  topics: readonly string[][],
): TopicScore[] {
  const all = [...topics];
  for (const { question } of answered) {
    for (let depth = 1; depth <= question.topic.length; depth++) {
      const topic = question.topic.slice(0, depth);
      if (!all.some((other) => samePath(other, topic))) {
        all.push(topic);
      }
    }
  }
  return scoresBelow([], answered, all);
}

/** The score for each topic right below `parent` that had a question. */
function scoresBelow(
  parent: readonly string[],
  answered: readonly AnsweredQuestion[],
  topics: readonly string[][],
): TopicScore[] {
  const depth = parent.length;
  return topics
    .filter((topic) => topic.length === depth + 1 && isWithin(topic, parent))
    .map((topic) => ({
      name: topic[depth],
      ...score(answered.filter((a) => isWithin(a.question.topic, topic))),
      subtopics: scoresBelow(topic, answered, topics),
    }))
    .filter(({ total }) => total > 0);
}

/** The score for each exam section that had a question, in the exam's order. */
export function scoreBySection(
  answered: readonly AnsweredQuestion[],
): SectionScore[] {
  return EXAM_SECTIONS.map(({ id, name }) => ({
    name,
    ...score(answered.filter((a) => a.question.section === id)),
  })).filter(({ total }) => total > 0);
}

// Paths are compared name by name from the top, because names such as "Module 1" appear in several
// courses.

/** Whether `path` is `topic` or lies below it. */
function isWithin(path: readonly string[], topic: readonly string[]): boolean {
  return topic.every((name, i) => name === path[i]);
}

function samePath(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && isWithin(a, b);
}
