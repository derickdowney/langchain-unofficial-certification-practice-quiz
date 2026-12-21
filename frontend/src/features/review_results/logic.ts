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
  topic: string[];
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

/** The score for each topic that had a question, in the order of `topics`. */
export function scoreByTopic(
  answered: readonly AnsweredQuestion[],
  topics: readonly string[][],
): TopicScore[] {
  return topics
    .map((topic) => ({
      topic,
      ...score(answered.filter((a) => samePath(a.question.topic, topic))),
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

/** Compares whole paths, because names such as "Module 1" appear in several courses. */
function samePath(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, i) => name === b[i]);
}
