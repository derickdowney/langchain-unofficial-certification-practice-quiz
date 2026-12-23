import type { BankQuestion } from "@/shared/question_bank/bank";
import { KeyCap } from "@/shared/ui/KeyCap";
import { MarkdownText } from "@/shared/ui/MarkdownText";

interface ExplanationProps {
  question: BankQuestion;
  /** One level below the question's own heading. */
  heading: "h2" | "h4";
  /** The key that opens and closes it, or none where there can be hundreds. */
  shortcut?: string;
}

/**
 * Why the right answer is right, and where to read more, behind a line that the visitor opens. It gives the
 * answer away, so only show it once they may know: after an answer in Practice Mode, and in the results.
 */
export function Explanation({
  question,
  heading: Heading,
  shortcut,
}: ExplanationProps) {
  const { explanation, sources = [] } = question;
  if (!explanation && sources.length === 0) {
    return null; // A quiz from before there were any, whose question has changed since.
  }
  return (
    <details
      className="explanation"
      onToggle={({ currentTarget }) => {
        // Its line is often at the end of the window, and it would open below that, out of sight.
        if (currentTarget.open) {
          currentTarget.scrollIntoView({ block: "nearest" });
        }
      }}
    >
      <summary aria-keyshortcuts={shortcut}>
        {shortcut && <KeyCap name={shortcut} />}
        <Heading>{explanation ? "Explanation" : "Learn more"}</Heading>
      </summary>
      {explanation && <MarkdownText>{explanation}</MarkdownText>}
      {sources.length > 0 && (
        <div className="sources">
          {explanation && <span>Learn more:</span>}
          <div>
            {sources.map((source) => (
              <MarkdownText key={source}>{source}</MarkdownText>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}
