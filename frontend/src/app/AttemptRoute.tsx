import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { ReviewResults } from "@/features/review_results/ReviewResults";
import { AttemptPage } from "@/features/view_history/AttemptPage";
import { withLatestExplanations } from "@/shared/question_bank/explanations";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

/** Joins a quiz from the history to the results, which are another slice. */
export function AttemptRoute() {
  const state = useQuestionBank();
  // Only for the order of the topics and the latest explanations, so nothing waits for the bank, and it
  // doesn't matter much if it can't be loaded.
  const bank = state.status === "ready" ? state.bank : null;
  return (
    <AttemptPage
      renderResults={({ attempt, questions }, about) => {
        const explained = withLatestExplanations(questions, bank);
        const results = {
          answered: attempt.answers.map(({ selected }, i) => ({
            question: explained[i],
            selected,
          })),
          topics: bank?.topics ?? [],
          exam: attempt.mode === "exam",
        };
        return (
          <>
            <ResultsSummary
              {...results}
              about={about}
              back={{ to: "/history", text: "Back to your history" }}
            />
            <ReviewResults {...results} />
          </>
        );
      }}
    />
  );
}
