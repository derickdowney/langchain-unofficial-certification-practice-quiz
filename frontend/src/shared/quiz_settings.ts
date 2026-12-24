/** Practice Mode says after each answer whether it was right. Exam Mode says nothing until the end. */
export type QuizMode = "practice" | "exam";

/**
 * What a visitor chose for a quiz. It is saved with the quiz and with its attempt. In Exam Mode, they choose
 * only topics, and the rest is as in `DEFAULT_SETTINGS`.
 */
export interface QuizSettings {
  /**
   * The chosen topics, in course order. None means every topic. They have no subtopics, but in older quizzes
   * and attempts, one can stand for everything below it.
   */
  topics: string[][];
  /**
   * The chosen tags. A question needs at least one of them. None means any question. Quizzes and
   * attempts saved before there was a choice of tags don't have it.
   */
  tags?: string[];
  /**
   * "missed": only questions that the visitor got wrong the last time they answered them. Older quizzes
   * and attempts don't have it.
   */
  only?: "missed" | null;
  order: "shuffled" | "by_topic";
  /** The most questions to ask, or `null` for all that match. */
  length: number | null;
}

/** Every question, shuffled. The setup screen starts from these. */
export const DEFAULT_SETTINGS: Required<QuizSettings> = {
  topics: [],
  tags: [],
  only: null,
  order: "shuffled",
  length: null,
};
