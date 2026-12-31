import { memo, useDeferredValue, useId, useMemo } from "react";
import {
  KINDS,
  onlyKind,
  questionsIn,
  type Kind,
  type QuestionProgress,
  type TopicProgress,
} from "@/features/view_progress/logic";
import { Panel } from "@/features/view_progress/Panel";
import { QuestionItem } from "@/features/view_progress/QuestionItem";
import { useEntryState } from "@/features/view_progress/useEntryState";

interface QuestionListProps {
  /** The ID of the topic that the page is about, or "" for every topic. */
  about: string;
  /** The topics in it, or itself if it has none. */
  topics: readonly TopicProgress[];
}

/**
 * Every question in these topics, with how it has gone so far. It's always about today, and doesn't follow the
 * slider.
 */
export function QuestionList({ about, topics }: QuestionListProps) {
  const [chosen, setChosen] = useEntryState<Kind | null>("kind", null);
  const id = useId();
  const questions = questionsIn(topics);
  const kinds = KINDS.map((kind) => ({
    kind,
    count: questions.filter((question) => question.kind === kind).length,
  })).filter(({ count }) => count > 0);
  // The chosen kind can have no questions in another topic, or after another quiz.
  const kind = kinds.some((other) => other.kind === chosen) ? chosen : null;
  // Hundreds of questions can take a second on a phone. So they come a moment after the rest of the page, which
  // reacts at once.
  const list = useDeferredValue(
    useMemo(() => ({ about, topics, kind }), [about, topics, kind]),
  );

  return (
    <>
      <h2 id={id}>Your questions</h2>
      {kinds.length > 1 && (
        <fieldset className="question-kinds" aria-labelledby={id}>
          {[{ kind: null, count: questions.length }, ...kinds].map((option) => (
            <label key={option.kind}>
              <input
                type="radio"
                name={id}
                checked={option.kind === kind}
                onChange={() => setChosen(option.kind)}
              />
              <span>
                {option.kind ?? "Every question"} <span>({option.count})</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <Questions key={`${list.about} ${list.kind}`} {...list} />
    </>
  );
}

/** What is the same in all of a list. */
interface View {
  /** The browser's history keeps what is open under this name, for each list by itself. */
  name: string;
  /** Whether the topics with questions right in them are open at first. The ones above them always are. */
  openAtFirst: boolean;
  saysNotAsked: boolean;
}

/** The questions of a kind, or all of them. `memo`, so that they don't hold up the rest of the page. */
const Questions = memo(function Questions({
  about,
  topics,
  kind,
}: QuestionListProps & { kind: Kind | null }) {
  const shown = kind ? onlyKind(topics, kind) : topics;
  const view = {
    name: `${about} ${kind}`,
    openAtFirst: kind !== null, // Without a kind, the list is an overview of the topics.
    saysNotAsked: questionsIn(shown).some(({ answers }) => answers.length > 0),
  };
  // A single topic doesn't need a line of its own: the rest of the page is about it already.
  return topics.length === 1 && topics[0].subtopics.length === 0 ? (
    <Items questions={shown[0].questions} view={view} />
  ) : (
    <Topics topics={shown} view={view} />
  );
});

interface TopicsProps {
  topics: readonly TopicProgress[];
  view: View;
}

function Topics({ topics, view }: TopicsProps) {
  return (
    <ul className="topic-progress">
      {topics.map((topic) => (
        <li key={topic.id}>
          <Panel
            name={`${view.name} ${topic.id}`}
            openAtFirst={view.openAtFirst || topic.questions.length === 0}
            line={<TopicLine topic={topic} />}
          >
            {topic.questions.length > 0 && (
              <Items questions={topic.questions} view={view} />
            )}
            {topic.subtopics.length > 0 && (
              <Topics topics={topic.subtopics} view={view} />
            )}
          </Panel>
        </li>
      ))}
    </ul>
  );
}

/** Its name, and how many of its questions the visitor knows, also as a bar. */
function TopicLine({ topic }: { topic: TopicProgress }) {
  const { name, known, missed, total } = topic;
  const width = (count: number) => ({ width: `${(100 * count) / total}%` });
  return (
    <>
      {name}{" "}
      <span className="topic-count">
        {known} of {total}
      </span>
      <span
        className="topic-bar"
        role="img"
        aria-label={`${missed} wrong last time, ${total - known - missed} not asked yet`}
      >
        <span className="bar-known" style={width(known)} />
        <span className="bar-missed" style={width(missed)} />
      </span>
    </>
  );
}

interface ItemsProps {
  questions: readonly QuestionProgress[];
  view: View;
}

function Items({ questions, view }: ItemsProps) {
  return (
    <ul className="question-progress">
      {questions.map((progress) => (
        <li key={progress.question.id}>
          <QuestionItem
            progress={progress}
            name={`${view.name} ${progress.question.id}`}
            saysNotAsked={view.saysNotAsked}
          />
        </li>
      ))}
    </ul>
  );
}
