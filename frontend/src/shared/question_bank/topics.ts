// Paths are compared name by name, never as joined text: "Module 1" must not match "Module 10", and
// several courses have a "Module 1".

/** Whether both are the same topic. */
export function samePath(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && isWithin(a, b);
}

/** Whether `path` is `topic` or lies below it. */
export function isWithin(
  path: readonly string[],
  topic: readonly string[],
): boolean {
  return topic.every((name, i) => name === path[i]);
}
