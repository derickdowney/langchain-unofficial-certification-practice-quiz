import { Link } from "react-router";
import {
  day,
  type GivenAnswer,
  type QuestionProgress,
} from "@/features/view_progress/logic";
import { Panel } from "@/features/view_progress/Panel";
import { describeAttempt } from "@/shared/attempts/describe";
import { MarkdownText } from "@/shared/ui/MarkdownText";

/** How many answers the line of a question shows. */
const LATEST = 8;

interface QuestionItemProps {
  progress: QuestionProgress;
  /** Under which the browser's history keeps whether it's open. */
  name: string;
  /** Whether a question without an answer says so. In a list of nothing else, that would only repeat itself. */
  saysNotAsked: boolean;
}

/** A question with its latest answers. It opens to show all of them, each with a link to its quiz. */
export function QuestionItem({
  progress: { question, answers },
  name,
  saysNotAsked,
}: QuestionItemProps) {
  const prompt = <MarkdownText>{question.prompt}</MarkdownText>;
  if (answers.length === 0) {
    return (
      <div className="not-asked">
        {saysNotAsked && <span>Not asked yet</span>}
        {prompt}
      </div>
    );
  }
  return (
    <Panel
      name={name}
      openAtFirst={false}
      line={
        <>
          <Marks answers={answers} />
          {prompt}
        </>
      }
    >
      <ul className="given-answers">
        {answers.toReversed().map((answer) => (
          <li key={answer.attempt.id}>
            <Marks answers={[answer]} />
            <time dateTime={answer.attempt.finished_at}>
              {day(answer.attempt)}
            </time>
            <Link to={`/history/${answer.attempt.id}`}>
              {describeAttempt(answer.attempt).title}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** ✓ or ✗ for each of the latest answers, the oldest at the left. */
function Marks({ answers }: { answers: readonly GivenAnswer[] }) {
  const latest = answers.slice(-LATEST);
  return (
    <span
      className="answer-marks"
      role="img"
      aria-label={latest
        .map(({ correct }) => (correct ? "right" : "wrong"))
        .join(", ")}
    >
      {answers.length > LATEST && "… "}
      {latest.map(({ attempt, correct }) => (
        <span
          key={attempt.id}
          className={correct ? "answer-right" : "answer-wrong"}
        />
      ))}
    </span>
  );
}
