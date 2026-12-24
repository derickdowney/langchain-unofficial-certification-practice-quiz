import { useEffect, useId, useRef, type ReactNode } from "react";
import { isEverything } from "@/features/configure_quiz/logic";
import {
  TopicPicker,
  type TopicPickerProps,
} from "@/features/configure_quiz/TopicPicker";
import { samePath } from "@/shared/question_bank/topics";
import type { BestExams } from "@/shared/ranks";
import { KeyCap } from "@/shared/ui/KeyCap";
import { GoldStar, RankMark } from "@/shared/ui/RankMark";

interface ExamTopicsProps extends Omit<TopicPickerProps, "markOf"> {
  /** How many questions there are in all. */
  questionCount: number;
  best: BestExams;
  /** The number key of "Nightmare Mode". */
  nightmareKey: string;
  /** The rows below it. */
  children: ReactNode;
}

/**
 * What an exam asks about: the topics, and below them "Nightmare Mode", which ticks every one. Each shows
 * what its best exam has won.
 */
export function ExamTopics({
  questionCount,
  best,
  nightmareKey,
  children,
  ...picker
}: ExamTopicsProps) {
  const { tree, chosen, onChange } = picker;
  const everything = isEverything(tree, chosen);
  const groupRef = useRef<HTMLFieldSetElement>(null);
  const titleId = useId();

  // The key of Exam Mode leaves the focus alone (useShortcuts). From here, Tab goes to the first topic.
  useEffect(() => {
    if (document.activeElement === document.body) {
      groupRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const mark = (percentage: number | null | undefined) =>
    percentage != null && <RankMark percentage={percentage} />;

  return (
    <fieldset
      ref={groupRef}
      className="exam-topics"
      tabIndex={-1}
      aria-labelledby={titleId}
    >
      <div className="exam-topics-title">
        <h2 id={titleId}>Exam topics</h2>
        <span>
          <GoldStar name="Gold stars:" /> {best.stars} of {best.topics.length}
        </span>
      </div>
      <TopicPicker
        {...picker}
        markOf={(path) =>
          mark(best.topics.find((topic) => samePath(topic.path, path))?.best)
        }
      />
      <label className="setup-option">
        <KeyCap name={nightmareKey} />
        <input
          type="checkbox"
          aria-keyshortcuts={nightmareKey}
          checked={everything}
          onChange={() =>
            onChange(everything ? [] : tree.map(({ path }) => path))
          }
        />
        <span>
          <strong>Nightmare Mode</strong>: every question{" "}
          <span className="question-count">({questionCount})</span>{" "}
          {mark(best.nightmare)}
        </span>
      </label>
      {children}
    </fieldset>
  );
}
