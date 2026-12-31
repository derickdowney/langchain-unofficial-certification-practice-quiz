import { useId } from "react";
import { flatten, type TopicProgress } from "@/features/view_progress/logic";

const EVERY_TOPIC = "Every topic";

interface TopicSelectProps {
  topics: readonly TopicProgress[];
  /** The one that the page is about. Without one, it's about every topic. */
  chosen: TopicProgress | undefined;
  /** Gets the topic's ID, or "" for every topic. */
  onChoose: (id: string) => void;
}

/** Which topic the whole page is about. In the list, they're indented as in the course. */
export function TopicSelect({ topics, chosen, onChoose }: TopicSelectProps) {
  const id = useId();
  return (
    <div className="progress-topic">
      <label htmlFor={id}>Topic</label>
      {/* The browser's select lies on top of this, and can't be seen. Its own box would show the spaces before
          the name as well, as if something were wrong. */}
      <div className="small-button topic-select">
        <span aria-hidden="true">{chosen?.name ?? EVERY_TOPIC} ▾</span>
        <select
          id={id}
          value={chosen?.id ?? ""}
          onChange={(event) => onChoose(event.target.value)}
        >
          <option value="">{EVERY_TOPIC}</option>
          {flatten(topics).map(({ topic, depth }) => (
            <option key={topic.id} value={topic.id}>
              {/* Browsers drop other spaces here, and most of them ignore an option's styles. */}
              {"\u00a0".repeat(4 * depth) + topic.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
