/**
 * Near the end of the window, what opens would be below it, as if nothing had happened. The page then
 * moves just far enough to show the first line in a topic, or all the choices of a question.
 */
export function showOpened(details: HTMLDetailsElement): void {
  const [, firstLine] = details.querySelectorAll("summary");
  (firstLine ?? details).scrollIntoView({ block: "nearest" });
}
