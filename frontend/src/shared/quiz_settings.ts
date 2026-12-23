/** Practice Mode lets the visitor choose; Exam Mode asks everything, with no feedback until the end. */
export type QuizMode = "practice" | "exam";

/** What a visitor chose for a Practice Mode quiz. It is saved with the quiz and with its attempt. */
export interface PracticeSettings {
  /** The chosen topics, at any level. Each includes everything below it. None means every topic. */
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
export const DEFAULT_SETTINGS: Required<PracticeSettings> = {
  topics: [],
  tags: [],
  only: null,
  order: "shuffled",
  length: null,
};
