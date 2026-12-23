import { useEffect, useId, useRef } from "react";
import { Link } from "react-router";
import {
  percent,
  score,
  scoreBySection,
  scoreByTopic,
  type AnsweredQuestion,
  type SectionScore,
  type TopicScore,
} from "@/features/review_results/logic";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ResultsSummaryProps {
  answered: readonly AnsweredQuestion[];
  /** Every topic's path, in course order. */
  topics: readonly string[][];
  /** After an exam: also show the score of each exam section. */
  exam: boolean;
}

export function ResultsSummary({
  answered,
  topics,
  exam,
}: ResultsSummaryProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const overall = score(answered);
  const topicScores = scoreByTopic(answered, topics);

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
      <p>Your score: {percent(overall)}%</p>
      <p>
        Out of {overall.total} total questions, you got {overall.correct}{" "}
        correct and {overall.total - overall.correct} wrong.
      </p>
      {exam && <SectionTable scores={scoreBySection(answered)} />}
      <h2>Score per Topic</h2>
      <TopicTable
        caption="Topics with Any Incorrect Answers"
        className="topics-missed"
        scores={topicScores.filter(({ correct, total }) => correct < total)}
      />
      <TopicTable
        caption="Topics with All Correct Answers"
        className="topics-all-correct"
        scores={topicScores.filter(({ correct, total }) => correct === total)}
      />
      {/* Not Enter: pressed once too often after the last question, it would skip the results. */}
      <Link to="/" aria-keyshortcuts="1">
        <KeyCap name="1" />
        Back to the start
      </Link>
    </div>
  );
}

/** One table in the exam's order, which people know by heart, so not split like the topics. */
function SectionTable({ scores }: { scores: readonly SectionScore[] }) {
  const id = useId();
  return (
    <>
      <h2 id={id}>Score per Section</h2>
      <table className="sections" aria-labelledby={id}>
        <tbody>
          {scores.map((section) => (
            <tr
              key={section.name}
              className={
                section.correct === section.total
                  ? "section-all-correct"
                  : "section-missed"
              }
            >
              <th scope="row">{section.name}</th>
              <td>
                {section.correct} of {section.total} ({percent(section)}%)
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

interface TopicTableProps {
  caption: string;
  className: string;
  scores: readonly TopicScore[];
}

/** One section of the topics, or nothing if no topic belongs in it. */
function TopicTable({ caption, className, scores }: TopicTableProps) {
  if (scores.length === 0) {
    return null;
  }
  return (
    <table className={className}>
      <caption>{caption}</caption>
      <tbody>
        {scores.map(({ topic, correct, total }) => (
          <tr key={topic.join("\n")}>
            <th scope="row">{topic.join(" → ")}</th>
            <td>
              {correct} of {total}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
