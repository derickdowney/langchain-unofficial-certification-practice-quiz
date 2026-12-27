# 5AM: A minigame for all the gold stars

**Needs:** 5AL
**Implements:** plan/spec/quiz-modes.md (Exam Mode), plan/spec/design.md, plan/spec/history.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result

## Goal
Whoever has a gold star for every topic has earned some fun. A new checkbox, "Minigame", then appears at the bottom of Exam Mode, and "Start quiz" plays it. The owner asked for this on 2026-12-23.

## Read first
- Completion notes of 5AL, 5AK and 5M. This file was written before 5AK and 5AL were done. Where a name here differs from their notes, use theirs.
- `frontend/src/features/configure_quiz/ConfigureQuizPage.tsx`, `frontend/src/shared/ui/useShortcuts.ts`, `frontend/src/shared/ui/KeyCap.tsx`, `frontend/src/app/routes.tsx`, and `quizAttributes` and `recordAction` for the span

## The owner's decisions
- **"Minigame" appears once every topic has a gold star.** Nightmare Mode doesn't need one, but a perfect Nightmare Mode wins all of them at once.
- **The game is "Jump over the wrong answers":** the site's Enter key runs along a line, and jumps over red ✗. One button is enough, so it works the same on a phone. The other two ideas were falling number keys and snake.
- **The game slowly speeds up.** The owner played the first version on 2026-12-24, and found it too easy.

## Other decisions
The owner can change any of these.

- **A new topic in the course hides the game** until that topic has its star too.
- **"Minigame" is the last row of Exam Mode,** below "Nightmare Mode", with the next number key. Ticking it unticks the topics, and ticking a topic unticks it. Next to "Start quiz" is then the best score, if there is one. "Your history" and "Your progress" move one number on. If that's more than 9, they have none.
- **The results say so once,** after the exam that won the last star: "Every topic has a gold star. There's now a minigame at the bottom of Exam Mode." On a phone, the new row is out of sight behind "Start quiz", so nobody would find it otherwise.
- **The game isn't a quiz.** It isn't in the history, and an unfinished exam stays as it is. Only the best score is kept, in `localStorage`, like the theme. "Clear history" leaves it alone.
- **The address `/game` isn't protected.** Whoever finds it may play.
- **No sound and no pictures to load.** Everything is SVG in the site's own colors, for both themes.

## The game
- **The page:** the heading "Jump over the wrong answers", `1` "Back to the start", the score and the best score, the field, and the key `↵` "Jump". Enter, Space, a click and a tap all jump.
- **It waits for the first jump** before anything moves. After the end, it says the score, and Enter plays again.
- **A pure function moves it:** `step(game, seconds, jump, random)` in `logic.ts`. `requestAnimationFrame` calls it with the time that has really passed, and at most 1/20 of a second. So it's equally fast on a 120 Hz screen, and nothing jumps after a while in another tab.
- **All of it speeds up:** the ✗, the jumps and the gaps between the ✗. In the first version, only the ✗ got faster. That even makes the game easier, because each of them passes under a jump in less time.
- **These numbers are fair.** In 400 simulated games, a perfect player always lasted three minutes, although everything is 7 times as fast by then. If the owner still finds it too easy or too hard, change `paceAt`: it decides how soon everything is twice as fast.

  | What | Value at the beginning |
  |---|---|
  | Field | 400 × 150 units, as wide as the page |
  | Player | 24 units, 40 from the left |
  | Jump | starts with 620 units per second, and gravity takes 2200 per second from that: 87 units high, 0.56 seconds long |
  | Speed | 240 units per second |
  | Each ✗ | 18 wide, and 18 to 36 high |
  | Between two ✗ | the length of a jump, 0.3 seconds, and up to 0.6 more at random |
  | Pace | all of this is twice as fast after 30 seconds, 3 times after 60, and so on without an end |
  | Forgiven | touching an ✗ by less than 4 units |
  | Score | 1 for each ✗ that is behind the player |

### Traps
Found with the site's real `useShortcuts` in a drawing of the game:
- **With only `onClick`, the mouse jumps too late,** when the button is released, and it leaves the focus on the field. After that, Space also acts only on release.
- **What works:** jump in `onPointerDown`, call `preventDefault()` there and in `onMouseDown`, and let `onClick` jump only if `event.detail === 0`, which is a key.
- **The heading keeps the focus,** not the field, so that the keys go through `useShortcuts`. It ignores a key that is held down, so one press is one jump.
- **`TakeQuizPage` doesn't wait for `saveAttempt`.** So `useAttempts()` may not have the exam that has just ended when the results ask whether the last star is won. Add it to the list yourself (`toAttempt`). The words show only if the stars were not complete without it.

## Steps
1. Create `src/features/play_minigame/` with `logic.ts`, `MinigamePage.tsx`, and a store for the best score. Add the route `/game` to `routes.tsx`.
2. In `ConfigureQuizPage.tsx`, add the row, for which `bestExams` (5AL) has all the marks. The host passes in what starts the game, because slices don't import each other.
3. In the host's `results` for a quiz that has just ended, add the words about the game. A quiz from the history doesn't have them.
4. Record a span `game.finish` with `game.score` at the end of each game, and add it to observability.md. It has no quiz attributes.
5. Style it in `global.css`.
6. Unit tests:
   - `step`: jumping, no second jump in the air, landing, scoring, touching, and the same game at 60 and 120 steps per second
   - a perfect player, written in the test, survives three minutes in 50 games with different random numbers
   - the row: only with every star, and ticking it and the topics against each other
   - the words in the results: only after the exam that wins the last star, also while it's still being saved
7. An end-to-end test: a perfect Nightmare Mode with the placeholder questions wins all stars. The results say so, the start page has the game, "Start quiz" opens it, and it ends by itself without a jump after the first one.
8. Update quiz-modes.md (Exam Mode, the list of keys), design.md (where the plain look makes an exception), history.md (where the best score is kept) and architecture.md (the slice).

## Out of scope
- Leaderboards (plan/spec/scope.md)
- More games or levels
- A version for screen readers. The page says in words what it is, and has the way back.

## Done when
- `make check` and `make e2e` pass.
- With a gold star missing, the start page and the results look the same as before this task.
- The game runs smoothly in Chromium, Firefox and WebKit, in both themes, and at 320 px. A quick double press or a held key makes one jump.
- On a phone, or an emulated one, a tap jumps at once and never zooms or scrolls the page.
- The owner has played it, and finds it fun.

## Completion notes
- **Nobody has played it on a real phone yet.** Everything under *Done when* is checked, and the owner approved the faster game on 2026-12-24.
- **Where things are:** the rules in `play_minigame/logic.ts`, the best score in `store.ts` next to it (`minigame-best-score` in `localStorage`), and the words in the results in `app/MinigameNews.tsx`. `hasEveryStar` in `shared/ranks.ts` decides about the row and the words.
- **`useShortcuts` changed for the whole site:** a held key still presses its control only once, but now the browser doesn't get the repeats either. Before, a held Space jumped once and then scrolled the field out of the window.
- **Added to the plan,** and easy to take back:
  - *For 0.6 seconds after the end, a press does nothing* (`PAUSE`). Otherwise a jump that came a little too late would start the next game, and nobody would see their score.
  - *The first ✗ is on the field from the start,* so that the still picture explains the game.
  - *The best score counts up along with the score,* once that is higher. At the end, "Your score: 11, a new best" says so.
  - *On a touch screen, a tap anywhere between the field and the footer jumps,* because the thumb is down there.
  - *In a low window, everything is smaller and closer together.* On a phone held sideways, the ground with the player was out of sight at first, and a tap never scrolls.
- **"Jump" is a `<div role="button">`.** With the focus on it, a real button would keep Enter and Space to itself: Space would jump only on release, and a held Enter again and again.
- **The gap between two ✗ uses the product of two random numbers,** as in the simulation. So short gaps are more common than long ones.
- **How hard it is,** simulated with the real code: 400 games for each kind of player, who also slips up now and then. This is how long half of the games last at least, and their points:

  | A press is typically off by | First version | Now |
  |---|---|---|
  | 20 ms | more than 3 minutes | 78 seconds, 177 points |
  | 30 ms | more than 3 minutes | 48 seconds, 82 points |
  | 40 ms | 146 seconds, 135 points | 32 seconds, 47 points |
  | 50 ms | 144 seconds, 135 points | 23 seconds, 30 points |
  | 70 ms | 44 seconds, 40 points | 13 seconds, 14 points |
  | 100 ms | 8 seconds, 6 points | 6 seconds, 5 points |

  So it's as easy to begin as before, but now every game ends.
- **Checked in Chromium, Firefox and WebKit:**
  - It runs smoothly: at least 98% of the frames came on time, also at 120 per second. In Chromium all of them did, even with the processor slowed down 6 times.
  - Two quick presses, a held key, a long press with a finger, and a click are one jump each. Swipes, double taps and a pinch neither scroll nor zoom.
  - The whole way with the keyboard alone: the last star, the words, the game, a best score, and "Clear history", which takes the stars and leaves the best score.
  - With a star missing, 252 of 252 pictures of the site's pages are identical to those of 5AL.
- **The span is only checked on this computer,** where the browser's requests to Honeycomb were caught. After the deploy, look for `game.finish` there. Each jump also sends two or three `click` spans, as every click on the site does.
- The unit tests noticed 99 of 99 deliberate mistakes.
