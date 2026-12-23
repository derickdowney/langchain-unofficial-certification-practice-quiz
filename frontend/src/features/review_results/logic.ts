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

export interface QuestionResult extends AnsweredQuestion {
  /** Its place in the quiz, counted from 1. */
  number: number;
  right: boolean;
}

export interface TopicResult extends Score {
  /** Its whole path, because names such as "Module 1" appear in several courses. */
  id: string;
  /** The topic's own name, e.g. "MCP". */
  name: string;
  /** Only the ones right in this topic, in quiz order. */
  questions: QuestionResult[];
  /** Their questions count in this topic's score as well. */
  subtopics: TopicResult[];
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
 * The topics that had a question, nested as in the course and in the order of `topics`, each with its
 * score and its questions. In the history, a question's topic can be missing there, because the course
 * has changed since. It then comes last.
 *
 * A topic that holds the whole quiz is left out if it has subtopics, because its score is the quiz's.
 */
export function resultsByTopic(
  answered: readonly AnsweredQuestion[],
  topics: readonly string[][],
): TopicResult[] {
  const all = [...topics];
  for (const { question } of answered) {
    for (let depth = 1; depth <= question.topic.length; depth++) {
      const topic = question.topic.slice(0, depth);
      if (!all.some((other) => samePath(other, topic))) {
        all.push(topic);
      }
    }
  }
  const questions = answered.map((item, index) => ({
    ...item,
    number: index + 1,
    right: isCorrect(item.question.choices, item.selected),
  }));
  let results = resultsBelow([], questions, all);
  while (results.length === 1 && results[0].questions.length === 0) {
    results = results[0].subtopics;
  }
  return results;
}

/** The result for each topic right below `parent` that had a question. */
function resultsBelow(
  parent: readonly string[],
  questions: readonly QuestionResult[],
  topics: readonly string[][],
): TopicResult[] {
  const depth = parent.length;
  return topics
    .filter((topic) => topic.length === depth + 1 && isWithin(topic, parent))
    .map((topic) => ({
      id: topic.join("\n"),
      name: topic[depth],
      ...score(questions.filter((q) => isWithin(q.question.topic, topic))),
      questions: questions.filter((q) => samePath(q.question.topic, topic)),
      subtopics: resultsBelow(topic, questions, topics),
    }))
    .filter(({ total }) => total > 0);
}

export function hasWrong({ correct, total }: Score): boolean {
  return correct < total;
}

/** Only the questions that were wrong, in their topics. The scores stay as they are. */
export function onlyWrong(results: readonly TopicResult[]): TopicResult[] {
  return results.filter(hasWrong).map((topic) => ({
    ...topic,
    questions: topic.questions.filter(({ right }) => !right),
    subtopics: onlyWrong(topic.subtopics),
  }));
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
