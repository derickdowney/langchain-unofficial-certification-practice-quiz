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
 * The score for each topic right below `parent` that had a question, in the order of `topics`, with its
 * subtopics. Without a `parent`, these are the courses.
 */
export function scoreByTopic(
  answered: readonly AnsweredQuestion[],
  topics: readonly string[][],
  parent: readonly string[] = [],
): TopicScore[] {
  const depth = parent.length;
  return topics
    .filter((topic) => topic.length === depth + 1 && isWithin(topic, parent))
    .map((topic) => ({
      name: topic[depth],
      ...score(answered.filter((a) => isWithin(a.question.topic, topic))),
      subtopics: scoreByTopic(answered, topics, topic),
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

/**
 * Whether `path` is `topic` or lies below it. Compares name by name from the top, because names such as
 * "Module 1" appear in several courses.
 */
function isWithin(path: readonly string[], topic: readonly string[]): boolean {
  return topic.every((name, i) => name === path[i]);
}
