import { useEffect, useId, useRef } from "react";
import { isEverything } from "@/features/configure_quiz/logic";
import {
  TopicPicker,
  type TopicPickerProps,
} from "@/features/configure_quiz/TopicPicker";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ExamTopicsProps extends TopicPickerProps {
  /** How many questions there are in all. */
  questionCount: number;
  /** The number key of "Nightmare Mode". */
  nightmareKey: string;
}

/** What an exam asks about: the topics, and below them "Nightmare Mode", which ticks every one. */
export function ExamTopics({
  questionCount,
  nightmareKey,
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

  return (
    <fieldset
      ref={groupRef}
      className="exam-topics"
      tabIndex={-1}
      aria-labelledby={titleId}
    >
      <h2 id={titleId}>Exam topics</h2>
      <TopicPicker {...picker} />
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
          <span className="question-count">({questionCount})</span>
        </span>
      </label>
    </fieldset>
  );
}
