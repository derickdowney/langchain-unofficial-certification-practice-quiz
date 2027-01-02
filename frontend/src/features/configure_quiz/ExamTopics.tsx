import { inShort } from "@/features/configure_quiz/logic";
import {
  OptionsPanel,
  type OptionsPanelProps,
} from "@/features/configure_quiz/OptionsPanel";
import {
  TopicPicker,
  type TopicPickerProps,
} from "@/features/configure_quiz/TopicPicker";
import { samePath } from "@/shared/question_bank/topics";
import { hasEveryStar, type BestExams } from "@/shared/ranks";
import { GoldStar, RankMark } from "@/shared/ui/RankMark";

interface ExamTopicsProps
  extends
    Omit<TopicPickerProps, "markOf">,
    Pick<OptionsPanelProps, "shown" | "lastRow"> {
  best: BestExams;
  /** Whether the minigame is ticked, which takes the place of the topics. */
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
}

/**
 * What an exam asks about. Each topic shows what its best exam has won. One with subtopics has a gold star once
 * each of them has one.
 */
export function ExamTopics({
  shown,
  lastRow,
  best,
  playing,
  onPlayingChange,
  ...picker
}: ExamTopicsProps) {
  const hasMinigame = hasEveryStar(best);

  function markOf(path: string[]) {
    const topic = best.topics.find((other) => samePath(other.path, path));
    return topic?.best != null && <RankMark percentage={topic.best} />;
  }

  return (
    <OptionsPanel
      name="Exam topics"
      chosen={
        hasMinigame && playing
          ? "Minigame"
          : inShort(
              picker.chosen.map((path) => path.at(-1)!),
              "none",
            )
      }
      shown={shown}
      corner={
        <span className="star-count">
          <GoldStar name="Gold stars:" /> {best.stars} of {best.topics.length}
        </span>
      }
      lastRow={lastRow}
    >
      <TopicPicker {...picker} markOf={markOf} />
      {hasMinigame && (
        <label className="setup-option">
          <input
            type="checkbox"
            checked={playing}
            onChange={() => onPlayingChange(!playing)}
          />
          <strong>Minigame</strong>
        </label>
      )}
    </OptionsPanel>
  );
}
