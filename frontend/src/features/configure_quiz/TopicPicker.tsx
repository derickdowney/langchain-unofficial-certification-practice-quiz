import type { ReactNode } from "react";
import {
  tickOf,
  toggleTopic,
  type TopicNode,
} from "@/features/configure_quiz/logic";

export interface TopicPickerProps {
  tree: TopicNode[];
  chosen: string[][];
  onChange: (chosen: string[][]) => void;
  /** The ids (`topicId`) of the topics whose subtopics are out of sight. */
  closed: readonly string[];
  /** Called when the visitor has opened or closed a topic, and at other times too. */
  onToggle: (id: string, details: HTMLDetailsElement) => void;
  /** Shown at the end of a topic's line. */
  markOf?: (path: string[]) => ReactNode;
}

/**
 * A tree of checkboxes. A topic is half ticked when only some of the topics below it are. One with
 * subtopics has a triangle that hides them.
 */
export function TopicPicker(props: TopicPickerProps) {
  return <TopicList nodes={props.tree} {...props} />;
}

function TopicList({
  nodes,
  tree,
  chosen,
  onChange,
  closed,
  onToggle,
  markOf,
}: TopicPickerProps & { nodes: TopicNode[] }) {
  return (
    <ul className="topic-list">
      {nodes.map((node) => {
        const id = topicId(node.path);
        const name = node.path.at(-1);
        const tick = tickOf(node, chosen);
        return (
          <li key={id}>
            <label className="setup-option">
              <input
                type="checkbox"
                checked={tick === "all"}
                // HTML has no attribute for it, so it's set on the element.
                ref={(box) => {
                  if (box) box.indeterminate = tick === "some";
                }}
                onChange={() => onChange(toggleTopic(tree, chosen, node))}
              />
              <span>
                {name}{" "}
                <span className="question-count">({node.questionCount})</span>{" "}
                {markOf?.(node.path)}
              </span>
            </label>
            {node.children.length > 0 && (
              <details
                open={!closed.includes(id)}
                onToggle={(event) => onToggle(id, event.currentTarget)}
              >
                {/* Only the triangle. The CSS puts it in front of the checkbox. */}
                <summary aria-label={name} />
                <TopicList
                  nodes={node.children}
                  tree={tree}
                  chosen={chosen}
                  onChange={onChange}
                  closed={closed}
                  onToggle={onToggle}
                  markOf={markOf}
                />
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Its whole path, because names such as "Module 1" appear in several courses. */
function topicId(path: readonly string[]): string {
  return JSON.stringify(path);
}
