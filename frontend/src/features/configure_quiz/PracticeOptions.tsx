import { useId, useState, type InvalidEvent } from "react";
import {
  describeSettings,
  inShort,
  inWords,
  SECTIONS,
  toggleTag,
  type TagOption,
  type TopicNode,
} from "@/features/configure_quiz/logic";
import { OptionSection } from "@/features/configure_quiz/OptionSection";
import {
  OptionsPanel,
  type OptionsPanelProps,
} from "@/features/configure_quiz/OptionsPanel";
import { TopicPicker } from "@/features/configure_quiz/TopicPicker";
import type { QuizSettings } from "@/shared/quiz_settings";

interface PracticeOptionsProps extends Pick<
  OptionsPanelProps,
  "shown" | "lastRow"
> {
  /** Every one of them, because only quizzes from earlier versions can lack some. */
  settings: Required<QuizSettings>;
  onChange: (changes: Partial<QuizSettings>) => void;
  tree: TopicNode[];
  tags: TagOption[];
  /** How many questions the visitor got wrong the last time. */
  missedCount: number;
  /** The names of the closed sections, and the ids of the closed topics. */
  closed: readonly string[];
  onClosedChange: (closed: readonly string[]) => void;
  /** Called when the visitor has opened or closed one of them, and at other times too. */
  onToggle: (id: string, details: HTMLDetailsElement) => void;
}

/** What a practice quiz asks about, in which order and how much. */
export function PracticeOptions({
  shown,
  settings,
  onChange,
  tree,
  tags,
  missedCount,
  closed,
  onClosedChange,
  onToggle,
  lastRow,
}: PracticeOptionsProps) {
  // As typed, so that the field can hold "" or a number the browser won't accept.
  const [lengthText, setLengthText] = useState("");
  const id = useId();

  const sections = SECTIONS.filter(
    (name) => name !== "Tags" || tags.length > 0,
  );
  const collapsed = sections.every((name) => closed.includes(name));
  const onlyMissed = settings.only === "missed";

  function changeLength(text: string) {
    setLengthText(text);
    const length = Number(text);
    // The browser refuses the others when the form is sent: it has `min` and the default `step`.
    onChange({
      length:
        text !== "" && Number.isInteger(length) && length >= 1 ? length : null,
    });
  }

  const section = (name: string) => ({
    name,
    open: !closed.includes(name),
    onToggle: (details: HTMLDetailsElement) => onToggle(name, details),
  });

  // Where the number is out of sight, the browser can't show what is wrong with it, and "Start quiz" would
  // do nothing. It looks for the field right after this event, so everything around it must be open by then.
  function showRefusedNumber(event: InvalidEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    // As if the visitor had clicked their lines, so `onToggle` updates the state.
    for (const details of document.querySelectorAll("details")) {
      if (details.contains(field)) details.open = true;
    }
    field.focus(); // Safari doesn't find the field without this.
  }

  return (
    <OptionsPanel
      name="Practice options"
      chosen={describeSettings(settings, tags.length > 0)}
      shown={shown}
      corner={
        <button
          type="button"
          className="small-button collapse-all"
          onClick={() =>
            onClosedChange(collapsed ? [] : [...closed, ...sections])
          }
        >
          {collapsed ? "Expand all" : "Collapse all"}
        </button>
      }
      lastRow={lastRow}
    >
      {/* Not before there is something to practice again. While it's ticked, it can always be unticked. */}
      {(missedCount > 0 || onlyMissed) && (
        <label className="setup-option">
          <input
            type="checkbox"
            checked={onlyMissed}
            onChange={() => onChange({ only: onlyMissed ? null : "missed" })}
          />
          <span>
            Only the ones I got wrong{" "}
            <span className="question-count">({missedCount})</span>
          </span>
        </label>
      )}
      <OptionSection
        {...section("Limit")}
        chosen={settings.length === null ? "None" : inWords(settings.length)}
      >
        <label className="setup-length">
          How many questions at most?
          <input
            type="number"
            min={1}
            placeholder="All"
            value={lengthText}
            onChange={(event) => changeLength(event.target.value)}
            onInvalid={showRefusedNumber}
          />
        </label>
      </OptionSection>
      <OptionSection
        {...section("Order")}
        chosen={settings.order === "by_topic" ? "By topic" : "Shuffled"}
      >
        {(
          [
            ["shuffled", "Shuffled"],
            ["by_topic", "By topic, in course order"],
          ] as const
        ).map(([order, label]) => (
          <label key={order} className="setup-option">
            <input
              type="radio"
              name={`${id}-order`}
              checked={settings.order === order}
              onChange={() => onChange({ order })}
            />
            {label}
          </label>
        ))}
      </OptionSection>
      {tags.length > 0 && (
        <OptionSection
          {...section("Tags")}
          chosen={inShort(settings.tags, "All")}
        >
          <ul className="tag-list">
            {tags.map(({ tag, questionCount }) => (
              <li key={tag}>
                <label className="setup-option">
                  <input
                    type="checkbox"
                    checked={settings.tags.includes(tag)}
                    onChange={() =>
                      onChange({
                        tags: toggleTag(tags, settings.tags, tag),
                      })
                    }
                  />
                  <span>
                    {tag}{" "}
                    <span className="question-count">({questionCount})</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </OptionSection>
      )}
      <OptionSection
        {...section("Topics")}
        chosen={inShort(
          settings.topics.map((path) => path.at(-1)!),
          "All",
        )}
        hint="Leave all empty to practice every topic."
      >
        <TopicPicker
          tree={tree}
          chosen={settings.topics}
          onChange={(topics) => onChange({ topics })}
          closed={closed}
          onToggle={onToggle}
        />
      </OptionSection>
    </OptionsPanel>
  );
}
