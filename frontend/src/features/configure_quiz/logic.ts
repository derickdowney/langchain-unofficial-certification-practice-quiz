import type { Attempt } from "@/shared/attempts/attempt";
import type { BankQuestion, QuestionBank } from "@/shared/question_bank/bank";
import { isWithin, samePath } from "@/shared/question_bank/topics";
import type { QuizSettings, QuizMode } from "@/shared/quiz_settings";

/**
 * What starting a quiz needs. `take_quiz` declares the same type: slices don't import each
 * other, and TypeScript checks in the host that the two fit.
 */
export interface QuizRequest {
  mode: QuizMode;
  bank: QuestionBank;
  /** What the visitor chose. */
  settings: QuizSettings;
  /** In quiz order, each with its choices in the order to show. */
  questions: BankQuestion[];
}

/** A number from 0 up to, but not including, 1, as `Math.random` gives. */
export type Random = () => number;

/** A shuffled copy (Fisher–Yates): every order is equally likely. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/** The questions that match both filters, in the bank's order. An empty filter matches every question. */
export function matchingQuestions(
  questions: readonly BankQuestion[],
  { topics = [], tags = [] }: Partial<QuizSettings>,
): BankQuestion[] {
  return questions.filter(
    (question) =>
      (topics.length === 0 ||
        topics.some((topic) => isWithin(question.topic, topic))) &&
      (tags.length === 0 || tags.some((tag) => question.tags.includes(tag))),
  );
}

/**
 * The questions that the visitor got wrong the last time they answered them, in either mode. A right
 * answer takes a question off the list. `attempts` has the newest first, as `useAttempts` gives them.
 */
export function missedQuestions(
  questions: readonly BankQuestion[],
  attempts: readonly Attempt[],
): BankQuestion[] {
  const missed = new Set<string>();
  for (const { answers } of attempts.toReversed()) {
    for (const { question_id, correct } of answers) {
      if (correct) missed.delete(question_id);
      else missed.add(question_id);
    }
  }
  return questions.filter(({ id }) => missed.has(id));
}

/**
 * The questions a quiz asks, in order. A set length is a random pick from the matching questions. Each
 * question's choices are shuffled too, except true/false, where True always comes first.
 */
export function quizQuestions(
  bank: QuestionBank,
  settings: QuizSettings,
  random: Random = Math.random,
): BankQuestion[] {
  const matching = matchingQuestions(bank.questions, settings);
  const picked = shuffle(matching, random).slice(
    0,
    settings.length ?? undefined,
  );
  const courseOrder = (question: BankQuestion) =>
    bank.topics.findIndex((topic) => samePath(topic, question.topic));
  // toSorted is stable, so questions of the same topic stay shuffled.
  const ordered =
    settings.order === "by_topic"
      ? picked.toSorted((a, b) => courseOrder(a) - courseOrder(b))
      : picked;
  return ordered.map((question) =>
    question.type === "true_false"
      ? question
      : { ...question, choices: shuffle(question.choices, random) },
  );
}

/** The groups of practice options, in the order on the page. */
export const SECTIONS = ["Limit", "Order", "Tags", "Topics"];

/** "1 question", "2 questions" and so on. */
export function inWords(questionCount: number): string {
  return `${questionCount} ${questionCount === 1 ? "question" : "questions"}`;
}

/**
 * All that is chosen, in a few words, such as "at most 20, shuffled, all tags, MCP". It's in the order of the
 * sections. Without tags in the bank, there is no section for them.
 */
export function describeSettings(
  { only, length, order, tags, topics }: Required<QuizSettings>,
  hasTags: boolean,
): string {
  const tagsInShort = tags.length > 1 ? `${tags.length} tags` : tags[0];
  return [
    only === "missed" && "only the ones I got wrong",
    length === null ? "no limit" : `at most ${length}`,
    order === "by_topic" ? "by topic" : "shuffled",
    hasTags && (tagsInShort ?? "all tags"),
    topics.length > 1
      ? `${topics.length} topics`
      : (topics[0]?.at(-1) ?? "all topics"),
  ]
    .filter(Boolean)
    .join(", ");
}

/** The name of a single choice, how many there are, or what it means that there is none. */
export function inShort(names: readonly string[], none: string): string {
  return names.length > 1 ? `${names.length} chosen` : (names[0] ?? none);
}

/** A tag to choose. */
export interface TagOption {
  tag: string;
  questionCount: number;
}

/** The tags that questions have, from A to Z. */
export function tagsInUse(questions: readonly BankQuestion[]): TagOption[] {
  const tags = new Set(questions.flatMap((question) => question.tags));
  return [...tags].toSorted().map((tag) => ({
    tag,
    questionCount: matchingQuestions(questions, { tags: [tag] }).length,
  }));
}

/**
 * The chosen tags after a click on one. They stay from A to Z, so that the same choice always looks
 * the same in the traces. Tags that aren't in use any more are dropped.
 */
export function toggleTag(
  inUse: readonly TagOption[],
  chosen: readonly string[],
  clicked: string,
): string[] {
  return inUse
    .map(({ tag }) => tag)
    .filter((tag) => chosen.includes(tag) !== (tag === clicked));
}

/** A topic in the picker. */
export interface TopicNode {
  path: string[];
  /** Including the questions of every topic below it. */
  questionCount: number;
  children: TopicNode[];
}

/** The topics as a tree, in course order, leaving out any without questions. */
export function topicTree(bank: QuestionBank): TopicNode[] {
  const roots: TopicNode[] = [];
  const nodes: TopicNode[] = [];
  // The bank lists parents before their children.
  for (const path of bank.topics) {
    const node: TopicNode = {
      path,
      questionCount: matchingQuestions(bank.questions, { topics: [path] })
        .length,
      children: [],
    };
    if (node.questionCount === 0) {
      continue;
    }
    const parent = nodes.find((other) =>
      samePath(other.path, path.slice(0, -1)),
    );
    (parent ? parent.children : roots).push(node);
    nodes.push(node);
  }
  return roots;
}

/** The topics without subtopics in there. Questions sit only in those (content/README.md). */
function leavesOf(topic: TopicNode): string[][] {
  return topic.children.length === 0
    ? [topic.path]
    : topic.children.flatMap(leavesOf);
}

/** How a topic's checkbox looks: ticked, half ticked or empty. */
export function tickOf(
  topic: TopicNode,
  chosen: readonly string[][],
): "all" | "some" | "none" {
  const leaves = leavesOf(topic);
  const ticked = leaves.filter((leaf) => isChosen(leaf, chosen)).length;
  if (ticked === 0) {
    return "none";
  }
  return ticked === leaves.length ? "all" : "some";
}

function isChosen(leaf: string[], chosen: readonly string[][]): boolean {
  return chosen.some((topic) => isWithin(leaf, topic));
}

/** Whether every topic is ticked, however that came about. */
export function isEverything(
  tree: readonly TopicNode[],
  chosen: readonly string[][],
): boolean {
  return tree.every((topic) => tickOf(topic, chosen) === "all");
}

/**
 * The chosen topics after a click on one, in course order. A ticked topic is unticked, and any other is
 * ticked. They are always ones without subtopics, and never their module instead, because a quiz is named
 * after them. Topics that aren't in the tree are dropped.
 */
export function toggleTopic(
  tree: readonly TopicNode[],
  chosen: readonly string[][],
  clicked: TopicNode,
): string[][] {
  const ticking = tickOf(clicked, chosen) !== "all";
  return tree
    .flatMap(leavesOf)
    .filter((leaf) =>
      isWithin(leaf, clicked.path) ? ticking : isChosen(leaf, chosen),
    );
}
