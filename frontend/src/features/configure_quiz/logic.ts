import type { Attempt } from "@/shared/attempts/attempt";
import {
  EXAM_SECTIONS,
  type BankQuestion,
  type QuestionBank,
} from "@/shared/question_bank/bank";
import type { PracticeSettings, QuizMode } from "@/shared/quiz_settings";

/**
 * What starting a quiz needs. `take_quiz` declares the same type: slices don't import each
 * other, and TypeScript checks in the host that the two fit.
 */
export interface QuizRequest {
  mode: QuizMode;
  bank: QuestionBank;
  /** What the visitor chose, or `null` in Exam Mode, which has no choices. */
  settings: PracticeSettings | null;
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

// Paths are compared name by name, never as joined text: "Module 1" must not match "Module 10",
// and several courses have a "Module 1".

function samePath(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, i) => name === b[i]);
}

/** Whether `path` is `topic` or lies below it. */
function isWithin(path: readonly string[], topic: readonly string[]): boolean {
  return (
    topic.length <= path.length && topic.every((name, i) => name === path[i])
  );
}

/** The questions that match both filters, in the bank's order. An empty filter matches every question. */
export function matchingQuestions(
  questions: readonly BankQuestion[],
  { topics = [], tags = [] }: Partial<PracticeSettings>,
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
 * The questions a Practice Mode quiz asks, in order. A set length is a random pick from the
 * matching questions. Each question's choices are shuffled too, except true/false, where True
 * always comes first.
 */
export function practiceQuestions(
  bank: QuestionBank,
  settings: PracticeSettings,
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
  return withShuffledChoices(ordered, random);
}

/** What differs from `DEFAULT_SETTINGS`, in a few words, such as "MCP, at most 20 questions". */
export function describeSettings({
  topics,
  tags = [],
  only,
  order,
  length,
}: PracticeSettings): string {
  return [
    only === "missed" && "the ones I got wrong",
    topics.length > 1 ? `${topics.length} topics` : topics[0]?.at(-1),
    tags.length > 1 ? `${tags.length} tags` : tags[0],
    order === "by_topic" && "in course order",
    length !== null &&
      `at most ${length} ${length === 1 ? "question" : "questions"}`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Every question, section by section in the exam's order, and shuffled within each section. */
export function examQuestions(
  bank: QuestionBank,
  random: Random = Math.random,
): BankQuestion[] {
  const sectionOrder = (question: BankQuestion) =>
    EXAM_SECTIONS.findIndex(({ id }) => id === question.section);
  // toSorted is stable, so questions of the same section stay shuffled.
  const ordered = shuffle(bank.questions, random).toSorted(
    (a, b) => sectionOrder(a) - sectionOrder(b),
  );
  return withShuffledChoices(ordered, random);
}

/** Each question's choices shuffled, except true/false, where True always comes first. */
function withShuffledChoices(
  questions: BankQuestion[],
  random: Random,
): BankQuestion[] {
  return questions.map((question) =>
    question.type === "true_false"
      ? question
      : { ...question, choices: shuffle(question.choices, random) },
  );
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

/** How a topic's checkbox looks: ticked, half ticked or empty. */
export function tickOf(
  path: readonly string[],
  chosen: readonly string[][],
): "all" | "some" | "none" {
  if (chosen.some((topic) => isWithin(path, topic))) {
    return "all";
  }
  return chosen.some((topic) => isWithin(topic, path)) ? "some" : "none";
}

/**
 * The chosen topics after a click on one. A ticked topic is unticked, and any other is ticked.
 * The result is as short as it can be: a topic stands for its children when all of them are
 * ticked. Topics that aren't in the tree are dropped.
 */
export function toggleTopic(
  tree: readonly TopicNode[],
  chosen: readonly string[][],
  clicked: readonly string[],
): string[][] {
  // Questions sit only in topics without subtopics (content/README.md), so the choice is a set
  // of those.
  const allLeaves = tree.flatMap(leavesOf);
  const clickedLeaves = allLeaves.filter((leaf) => isWithin(leaf, clicked));
  const wasChosen = (leaf: string[]) =>
    chosen.some((topic) => isWithin(leaf, topic));
  const inClicked = (leaf: string[]) =>
    clickedLeaves.some((other) => samePath(other, leaf));
  const ticking = tickOf(clicked, chosen) !== "all";
  const leaves = allLeaves.filter((leaf) =>
    inClicked(leaf) ? ticking : wasChosen(leaf),
  );
  return tree.flatMap((node) => shortest(node, leaves));
}

function leavesOf(node: TopicNode): string[][] {
  return node.children.length === 0
    ? [node.path]
    : node.children.flatMap(leavesOf);
}

/** The fewest topics under `node` that cover exactly the `leaves` there. */
function shortest(node: TopicNode, leaves: readonly string[][]): string[][] {
  const all = leavesOf(node).every((leaf) =>
    leaves.some((other) => samePath(other, leaf)),
  );
  return all
    ? [node.path]
    : node.children.flatMap((child) => shortest(child, leaves));
}
