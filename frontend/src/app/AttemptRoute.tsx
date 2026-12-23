import { QuestionList } from "@/features/review_results/QuestionList";
import { ResultsSummary } from "@/features/review_results/ResultsSummary";
import { TopicScores } from "@/features/review_results/TopicScores";
import { AttemptPage } from "@/features/view_history/AttemptPage";
import { useQuestionBank } from "@/shared/question_bank/useQuestionBank";

/** Joins a quiz from the history to the results, which are another slice. */
export function AttemptRoute() {
  const state = useQuestionBank();
  // Only for their order, so nothing waits for the bank, and it doesn't matter if it can't be loaded.
  const topics = state.status === "ready" ? state.bank.topics : [];
  return (
    <AttemptPage
      renderResults={({ attempt, questions }, about) => {
        const answered = attempt.answers.map(({ selected }, i) => ({
          question: questions[i],
          selected,
        }));
        return (
          <>
            <ResultsSummary
              answered={answered}
              exam={attempt.mode === "exam"}
              about={about}
              back={{ to: "/history", text: "Back to your history" }}
            />
            <TopicScores answered={answered} topics={topics} />
            <QuestionList answered={answered} />
          </>
        );
      }}
    />
  );
}
