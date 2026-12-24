import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import {
  score,
  scoreBySection,
  type AnsweredQuestion,
  type SectionScore,
} from "@/features/review_results/logic";
import { percent } from "@/shared/grading";
import { KeyCap } from "@/shared/ui/KeyCap";

interface ResultsSummaryProps {
  answered: readonly AnsweredQuestion[];
  /** After an exam: also show the score of each exam section. */
  exam: boolean;
  /** Which quiz it was. Only for one from the history: right after a quiz, the visitor knows. */
  about?: ReactNode;
  /** Where the way back leads. */
  back: { to: string; text: string };
}

/** The score, and the way back. */
export function ResultsSummary({
  answered,
  exam,
  about,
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
      {exam && <SectionTable scores={scoreBySection(answered)} />}
      {/* Not Enter: pressed once too often after the last question, it would skip the results. */}
      <Link to={back.to} aria-keyshortcuts="1">
        <KeyCap name="1" />
        {back.text}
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
