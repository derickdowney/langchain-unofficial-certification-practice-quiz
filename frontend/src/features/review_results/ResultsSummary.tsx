import { useEffect, useId, useRef } from "react";
import { Link } from "react-router";
import {
  percent,
  score,
  scoreBySection,
  type AnsweredQuestion,
  type SectionScore,
} from "@/features/review_results/logic";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ResultsSummaryProps {
  answered: readonly AnsweredQuestion[];
  /** After an exam: also show the score of each exam section. */
  exam: boolean;
}

/** The score, and the way back to the start. */
export function ResultsSummary({ answered, exam }: ResultsSummaryProps) {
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
      <p>Your score: {percent(overall)}%</p>
      <p>
        Out of {overall.total} total questions, you got {overall.correct}{" "}
        correct and {overall.total - overall.correct} wrong.
      </p>
      {exam && <SectionTable scores={scoreBySection(answered)} />}
      {/* Not Enter: pressed once too often after the last question, it would skip the results. */}
      <Link to="/" aria-keyshortcuts="1">
        <KeyCap name="1" />
        Back to the start
      </Link>
    </div>
  );
}

/** In the exam's order, which people know by heart. */
function SectionTable({ scores }: { scores: readonly SectionScore[] }) {
  const id = useId();
  return (
    <>
      <h2 id={id}>Score per Section</h2>
      <table aria-labelledby={id}>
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
