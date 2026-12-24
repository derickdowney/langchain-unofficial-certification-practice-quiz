/** The best score, in the browser's `localStorage`, like the theme. Clearing the history doesn't delete it. */
const KEY = "minigame-best-score";

/** Gives `null` as long as nobody has jumped over a single ✗ here. */
export function readBestScore(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || null;
  } catch {
    return null; // Storage is blocked.
  }
}

/** Keeps the score if it's better than the best one so far. */
export function saveScore(score: number): void {
  if (score <= (readBestScore() ?? 0)) {
    return;
  }
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // Storage is blocked, so the score lasts until the page is closed.
  }
}
