import { useMemo, useState } from "react";
import {
  hasWrong,
  onlyWrong,
  resultsByTopic,
  topicsWithQuestions,
  type AnsweredQuestion,
  type TopicResult,
} from "@/features/review_results/logic";
import { ResultsPanel } from "@/features/review_results/ResultsPanel";
import { ReviewedQuestion } from "@/features/review_results/ReviewedQuestion";
import { percent } from "@/shared/grading";
import { KeyCap } from "@/shared/ui/KeyCap";
import { RankMark } from "@/shared/ui/RankMark";

interface ReviewResultsProps {
  /** In quiz order, each with its choices in the order shown. */
  answered: readonly AnsweredQuestion[];
  /** Every topic's path, parents included, in course order. */
  topics: readonly string[][];
  /** After an exam: show what it has won in each topic. */
  exam: boolean;
}

/** The topics, nested as in the course, each with its score and its questions. */
export function ReviewResults({ answered, topics, exam }: ReviewResultsProps) {
  const [filtered, setFiltered] = useState(false);
  // The ids of the closed topics. All are open at first, so that every question is there to skim.
  const [closed, setClosed] = useState<readonly string[]>([]);
  const all = useMemo(
    () => resultsByTopic(answered, topics),
    [answered, topics],
  );
  const shown = filtered ? onlyWrong(all) : all;
  const collapsed = !showsQuestions(shown, closed);

  function toggle(id: string, details: HTMLDetailsElement) {
    // The browser also reports what the first render and "Collapse all" have done.
    if (details.open !== closed.includes(id)) {
      return;
    }
    if (details.open) {
      setClosed((ids) => ids.filter((other) => other !== id));
      // Near the end of the window, what opens would be below it, as if nothing had happened. The page
      // then moves just far enough to show the first line in the topic.
      const [, firstLine] = details.querySelectorAll("summary");
      firstLine.scrollIntoView({ block: "nearest" });
    } else {
      setClosed((ids) => [...ids, id]);
    }
  }

  return (
    <ResultsPanel title="Review Results" shortcut="2">
      {/* Without the questions, this is the score of each topic at a glance. */}
      <button
        type="button"
        className="collapse-all"
        aria-keyshortcuts="3"
        onClick={() =>
          setClosed(
            collapsed
              ? []
              : [...closed, ...topicsWithQuestions(all).map(({ id }) => id)],
          )
        }
      >
        <KeyCap name="3" />
        {collapsed ? "Expand all" : "Collapse all"}
      </button>
      {/* A short practice quiz is often all right, and then this would leave nothing to see. */}
      {all.some(hasWrong) && (
        <label className="only-wrong">
          <KeyCap name="4" />
          <input
            type="checkbox"
            aria-keyshortcuts="4"
            checked={filtered}
            onChange={(event) => setFiltered(event.target.checked)}
          />
          Only show the ones I got wrong
        </label>
      )}
      <TopicList
        results={shown}
        exam={exam}
        closed={closed}
        onToggle={toggle}
      />
    </ResultsPanel>
  );
}

interface TopicListProps {
  results: readonly TopicResult[];
  exam: boolean;
  closed: readonly string[];
  /** Called when the visitor has opened or closed a topic, and at other times too. */
  onToggle: (id: string, details: HTMLDetailsElement) => void;
}

function TopicList({ results, exam, closed, onToggle }: TopicListProps) {
  return (
    <ul className="topic-results">
      {results.map((topic) => (
        <li key={topic.id}>
          <details
            open={!closed.includes(topic.id)}
            onToggle={(event) => onToggle(topic.id, event.currentTarget)}
          >
            <summary>
              {topic.name}{" "}
              <span className={exam ? undefined : colorOf(topic)}>
                {topic.correct} of {topic.total}
                {exam && topic.questions.length > 0 && (
                  <>
                    {" "}
                    <RankMark percentage={percent(topic)} />
                  </>
                )}
              </span>
            </summary>
            {topic.questions.map((result) => (
              <ReviewedQuestion key={result.number} result={result} />
            ))}
            {topic.subtopics.length > 0 && (
              <TopicList
                results={topic.subtopics}
                exam={exam}
                closed={closed}
                onToggle={onToggle}
              />
            )}
          </details>
        </li>
      ))}
    </ul>
  );
}

/** After a practice quiz. Only where the questions are: above them, nearly every score would be red. */
function colorOf(topic: TopicResult): string | undefined {
  if (topic.questions.length === 0) {
    return undefined;
  }
  return hasWrong(topic) ? "topic-missed" : "topic-all-correct";
}

/** Whether a question is in an open topic, which isn't in a closed one itself. */
function showsQuestions(
  results: readonly TopicResult[],
  closed: readonly string[],
): boolean {
  return results.some(
    ({ id, questions, subtopics }) =>
      !closed.includes(id) &&
      (questions.length > 0 || showsQuestions(subtopics, closed)),
  );
}
