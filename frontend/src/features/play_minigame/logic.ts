/**
 * The rules of "Jump over the wrong answers": the player stays where it is, and ✗ come towards it. The whole
 * game gets faster and faster. Lengths are in the units of the field, times in seconds, and speeds in units
 * per second. All of them are as at the beginning, and `paceAt` says how much faster the game has become.
 */

export const FIELD = { width: 400, height: 150 };
/** Its left edge, and its width and height. */
export const PLAYER = { x: 40, size: 24 };
export const CROSS_WIDTH = 18;

/** How fast the ✗ come. */
export const SPEED = 240;
const GRAVITY = 2200;
const JUMP_SPEED = 620;
/** How long a jump takes, down to the ground again. */
export const JUMP_TIME = (2 * JUMP_SPEED) / GRAVITY;
/** The least time on the ground between two ✗ that are jumped over just in time. */
const REST = 0.3;
/** A touch that is no deeper than this doesn't count, or the end would feel unfair. */
const FORGIVEN = 4;

export interface Cross {
  /** The time when it entered the field. No two have the same, so it also tells them apart. */
  since: number;
  /** Its left edge. */
  x: number;
  height: number;
}

export interface Game {
  /** Since it began, in real seconds. */
  time: number;
  /** How far the player has run. */
  distance: number;
  /** How high above the ground the player is, and how fast it rises. */
  height: number;
  rise: number;
  /** From left to right, also those that are behind the player already. */
  crosses: Cross[];
  /** The time until the next one enters the field. */
  untilNext: number;
  /** How many ✗ are behind the player. */
  score: number;
  over: boolean;
}

/** The first ✗ is on the field already, so that a still picture of it explains the game. */
export function newGame(): Game {
  return {
    time: 0,
    distance: 0,
    height: 0,
    rise: 0,
    crosses: [{ since: 0, x: 340, height: 26 }],
    untilNext: 1,
    score: 0,
    over: false,
  };
}

/**
 * How fast the game runs after so many seconds: twice as fast after 30, and three times after 60. That goes for
 * the jumps and the gaps between the ✗ as well. If only the ✗ got faster, the game would even get easier,
 * because each would pass under a jump in less time.
 */
export function paceAt(time: number): number {
  return 1 + time / 30;
}

/**
 * The game after so many seconds. `jump` says whether the visitor has asked for a jump, which does nothing
 * in the air. `random` gives numbers from 0 to 1, like `Math.random`. How many steps there are in a second
 * makes no difference to the game.
 */
export function step(
  game: Game,
  seconds: number,
  jump: boolean,
  random: () => number,
): Game {
  if (game.over) {
    return game;
  }
  const time = game.time + seconds;
  // How much of the game that is.
  const passed = seconds * paceAt(game.time);
  let { height, rise, untilNext } = game;
  if (jump && height === 0) {
    rise = JUMP_SPEED;
  }
  height += rise * passed - (GRAVITY * passed ** 2) / 2;
  rise -= GRAVITY * passed;
  if (height < 0) {
    height = rise = 0;
  }

  const run = SPEED * passed;
  const crosses = game.crosses.map((cross) => ({
    ...cross,
    x: cross.x - run,
  }));
  untilNext -= passed;
  if (untilNext <= 0) {
    crosses.push({
      since: time,
      // It was due a little before the end of this step, so it's a little way in already.
      x: FIELD.width + SPEED * untilNext,
      height: 18 + 18 * random(),
    });
    untilNext += JUMP_TIME + REST + 0.6 * random() * random();
  }

  return {
    time,
    distance: game.distance + run,
    height,
    rise,
    crosses: crosses.filter(({ x }) => x + CROSS_WIDTH > 0),
    untilNext,
    score: game.score + countBehind(crosses) - countBehind(game.crosses),
    over: crosses.some((cross) => touches(cross, height)),
  };
}

function countBehind(crosses: readonly Cross[]): number {
  return crosses.filter(({ x }) => x + CROSS_WIDTH < PLAYER.x).length;
}

/** Whether the player, that high above the ground, runs into the ✗. */
function touches(cross: Cross, height: number): boolean {
  return (
    cross.x + FORGIVEN < PLAYER.x + PLAYER.size &&
    cross.x + CROSS_WIDTH - FORGIVEN > PLAYER.x &&
    height < cross.height - FORGIVEN
  );
}
