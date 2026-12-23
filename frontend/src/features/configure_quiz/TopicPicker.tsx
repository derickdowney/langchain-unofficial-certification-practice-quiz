import {
  tickOf,
  toggleTopic,
  type TopicNode,
} from "@/features/configure_quiz/logic";

interface TopicPickerProps {
  tree: TopicNode[];
  chosen: string[][];
  onChange: (chosen: string[][]) => void;
}

/** A tree of checkboxes. A topic is half ticked when only some of the topics below it are. */
export function TopicPicker(props: TopicPickerProps) {
  return <TopicList nodes={props.tree} {...props} />;
}

function TopicList({
  nodes,
  tree,
  chosen,
  onChange,
}: TopicPickerProps & { nodes: TopicNode[] }) {
  return (
    <ul className="topic-list">
      {nodes.map((node) => {
        const tick = tickOf(node.path, chosen);
        return (
          <li key={JSON.stringify(node.path)}>
            <label className="setup-option">
              <input
                type="checkbox"
                checked={tick === "all"}
                // HTML has no attribute for it, so it's set on the element.
                ref={(box) => {
                  if (box) box.indeterminate = tick === "some";
                }}
                onChange={() => onChange(toggleTopic(tree, chosen, node.path))}
              />
              <span>
                {node.path.at(-1)}{" "}
                <span className="question-count">({node.questionCount})</span>
              </span>
            </label>
            {node.children.length > 0 && (
              <TopicList
                nodes={node.children}
                tree={tree}
                chosen={chosen}
                onChange={onChange}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
