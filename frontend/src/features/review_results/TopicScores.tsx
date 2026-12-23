import {
  scoreByTopic,
  type AnsweredQuestion,
  type TopicScore,
} from "@/features/review_results/logic";
import { ResultsPanel } from "@/features/review_results/ResultsPanel";

interface TopicScoresProps {
  answered: readonly AnsweredQuestion[];
  /** Every topic's path, parents included, in course order. */
  topics: readonly string[][];
}

/** The score for each topic, nested as in the course, so that each name is there only once. */
export function TopicScores({ answered, topics }: TopicScoresProps) {
  return (
    <ResultsPanel
      title="Score per Topic"
      shortcut="2" // 1 goes back to the start (ResultsSummary).
    >
      <TopicList scores={scoreByTopic(answered, topics)} />
    </ResultsPanel>
  );
}

function TopicList({ scores }: { scores: readonly TopicScore[] }) {
  return (
    <ul className="topic-scores">
      {scores.map((topic) => (
        <li key={topic.name}>
          <p className={colorOf(topic)}>
            <span>{topic.name}</span>{" "}
            <span>
              {topic.correct} of {topic.total}
            </span>
          </p>
          {topic.subtopics.length > 0 && <TopicList scores={topic.subtopics} />}
        </li>
      ))}
    </ul>
  );
}

/** Questions sit only in topics without subtopics (content/README.md), so only these get a color. */
function colorOf({ correct, total, subtopics }: TopicScore) {
  if (subtopics.length > 0) {
    return undefined;
  }
  return correct === total ? "topic-all-correct" : "topic-missed";
}
