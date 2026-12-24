import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import {
  resultsByTopic,
  score,
  topicsWithQuestions,
  type AnsweredQuestion,
  type TopicResult,
} from "@/features/review_results/logic";
import { percent } from "@/shared/grading";
import { KeyCap } from "@/shared/ui/KeyCap";
import { RankMark } from "@/shared/ui/RankMark";

interface ResultsSummaryProps {
  answered: readonly AnsweredQuestion[];
  /** Every topic's path, parents included, in course order. */
  topics: readonly string[][];
  /** After an exam: also show the score of each topic, and what it has won there. */
  exam: boolean;
  /** Which quiz it was. Only for one from the history: right after a quiz, the visitor knows. */
  about?: ReactNode;
  /** Shown below the scores. */
  news?: ReactNode;
  /** Where the way back leads, with the `state` that the next page gets. */
  back: { to: string; text: string; state?: unknown };
}

/** The score, and the way back. */
export function ResultsSummary({
  answered,
  topics,
  exam,
  about,
  news,
  back,
}: ResultsSummaryProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const overall = score(answered);

  // So that screen readers notice the results, as with each new question. Scrolling is separate,
  // because Safari often skips the scroll of focus() when the page gets shorter.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div className="results">
      <h1 ref={headingRef} tabIndex={-1}>
        Your results
      </h1>
      {about}
      <p>Your score: {percent(overall)}%</p>
      <p>
        Out of {overall.total} total questions, you got {overall.correct}{" "}
        correct and {overall.total - overall.correct} wrong.
      </p>
      {exam && (
        <TopicTable
          results={topicsWithQuestions(resultsByTopic(answered, topics))}
        />
      )}
      {news}
      {/* Not Enter: pressed once too often after the last question, it would skip the results. */}
      <Link to={back.to} state={back.state} aria-keyshortcuts="1">
        <KeyCap name="1" />
        {back.text}
      </Link>
    </div>
  );
}

/** What the exam has won, topic by topic, in course order. */
function TopicTable({ results }: { results: readonly TopicResult[] }) {
  const id = useId();
  return (
    <>
      <h2 id={id}>Score per Topic</h2>
      <table aria-labelledby={id}>
        <tbody>
          {results.map((topic) => (
            <tr key={topic.id}>
              <th scope="row">{topic.name}</th>
              <td>
                {topic.correct} of {topic.total}
              </td>
              <td>
                <RankMark percentage={percent(topic)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
