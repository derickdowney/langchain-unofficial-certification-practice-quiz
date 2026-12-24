/** The question bank, exactly as `GET /api/question-bank` sends it. */

/**
 * The only format this code can read. It always changes together with `BANK_FORMAT` in
 * `backend/features/get_question_bank/handler.py`.
 */
export const BANK_FORMAT = 2;

export type QuestionType = "single_choice" | "multiple_select" | "true_false";
/** The sections of the real exam. No page shows them. */
export type ExamSection = "build" | "test" | "deploy" | "monitor";

export interface BankChoice {
  id: number;
  text: string;
  correct: boolean;
}

export interface BankQuestion {
  id: string;
  revision_id: number;
  type: QuestionType;
  section: ExamSection;
  topic: string[];
  prompt: string;
  choices: BankChoice[];
  /** Why the right answer is right, in Markdown. Quizzes saved before 2027 may lack this and `sources`. */
  explanation?: string | null;
  /** Where to read more. Each is a link in Markdown. */
  sources?: string[];
  tags: string[];
}

export interface QuestionBank {
  format: number;
  version: string;
  /** Every topic's path, parents included, in course order. */
  topics: string[][];
  questions: BankQuestion[];
}
