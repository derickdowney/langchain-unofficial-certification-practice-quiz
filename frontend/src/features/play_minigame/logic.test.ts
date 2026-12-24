import { describe, expect, test } from "vitest";
import {
  CROSS_WIDTH,
  FIELD,
  JUMP_TIME,
  newGame,
  paceAt,
  PLAYER,
  SPEED,
  step,
  type Cross,
  type Game,
} from "@/features/play_minigame/logic";

/** Random numbers that are the same each time (mulberry32). */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Plays on until `until` says so, and gives the game after each step. */
function play(
  game: Game,
  until: (game: Game) => boolean,
  {
    jump = () => false,
    perSecond = 60,
    random = randomFrom(1),
  }: {
    jump?: (game: Game) => boolean;
    perSecond?: number;
    random?: () => number;
  } = {},
): Game[] {
  const games = [game];
  while (!until(games.at(-1)!)) {
    const last = games.at(-1)!;
    games.push(step(last, 1 / perSecond, jump(last), random));
  }
  return games;
}

const once = () => {
  let jumped = false;
  return () => {
    const jump = !jumped;
    jumped = true;
    return jump;
  };
};

/** A game with nothing to jump over for a while. */
const EMPTY: Game = { ...newGame(), crosses: [], untilNext: 100 };

/** Jumps so that it's highest above the middle of the next ✗. At any pace, that's from the same place. */
function perfectJump({ crosses }: Game): boolean {
  const next = crosses.find(({ x }) => x + CROSS_WIDTH >= PLAYER.x);
  if (!next) {
    return false;
  }
  const away = next.x + CROSS_WIDTH / 2 - (PLAYER.x + PLAYER.size / 2);
  return away <= (SPEED * JUMP_TIME) / 2;
}

describe("a jump", () => {
  const inAir = ({ time, height }: Game) => time > 0 && height > 0;
  const landed = ({ time, height }: Game) => time > 0.1 && height === 0;

  test("goes up and comes back to the ground", () => {
    const games = play(EMPTY, landed, { jump: once() });
    const heights = games.map(({ height }) => height);
    const highest = Math.max(...heights);
    expect(highest).toBeCloseTo(87.3, 0);
    expect(heights.slice(1, -1).every((height) => height > 0)).toBe(true);
    expect(games.at(-1)!.time).toBeCloseTo(0.57, 1);
    // Below the top of the field.
    expect(highest + PLAYER.size).toBeLessThan(FIELD.height - 20);
  });

  test("can't begin in the air, but right after the landing", () => {
    const single = play(EMPTY, landed, { jump: once() });
    const held = play(EMPTY, landed, { jump: () => true });
    expect(held).toEqual(single);
    expect(inAir(step(held.at(-1)!, 1 / 60, true, Math.random))).toBe(true);
  });

  test("also begins in a step that takes no time, as the first one does", () => {
    const begun = step(EMPTY, 0, true, Math.random);
    expect(begun.height).toBe(0);
    expect(inAir(step(begun, 1 / 60, false, Math.random))).toBe(true);
  });

  test("without one, the player stays on the ground", () => {
    const games = play(EMPTY, ({ time }) => time > 1);
    expect(games.every(({ height, rise }) => height === 0 && rise === 0)).toBe(
      true,
    );
  });
});

describe("the score", () => {
  /** A game in which this ✗ is all there is. */
  const withCross = (x: number, height = 26): Game => ({
    ...EMPTY,
    crosses: [{ since: 0, x, height }],
  });

  test("counts an ✗ once, when it's behind the player", () => {
    const games = play(
      withCross(PLAYER.x - CROSS_WIDTH + 1),
      ({ crosses }) => crosses.length === 0,
    );
    expect(games.map(({ score }) => score)).toEqual([
      0,
      ...games.slice(1).map(() => 1),
    ]);
  });

  test("an ✗ stays in view until it has left the field", () => {
    const after = (x: number) => step(withCross(x), 1 / 60, false, Math.random);
    expect(after(-10)).toMatchObject({ crosses: [{ height: 26 }], score: 0 });
    expect(after(-CROSS_WIDTH + 1)).toMatchObject({ crosses: [], score: 0 });
  });

  test("the game ends at an ✗ that the player runs into, and nothing moves after that", () => {
    const over = play(newGame(), (game) => game.over).at(-1)!;
    expect(over.score).toBe(0);
    expect(over.crosses[0].x).toBeLessThan(PLAYER.x + PLAYER.size);
    expect(over.crosses[0].x).toBeGreaterThan(PLAYER.x);
    expect(step(over, 1 / 60, true, Math.random)).toBe(over);
  });

  test.each<[string, Partial<Game>, Cross, boolean]>([
    ["in front of it", {}, { since: 0, x: 61, height: 30 }, false],
    ["too deep at the front", {}, { since: 0, x: 59, height: 30 }, true],
    ["too deep at the back", {}, { since: 0, x: 27, height: 30 }, true],
    ["just behind it", {}, { since: 0, x: 25, height: 30 }, false],
    ["just over it", { height: 27 }, { since: 0, x: 45, height: 30 }, false],
    ["too low over it", { height: 25 }, { since: 0, x: 45, height: 30 }, true],
  ])(
    "a touch by less than 4 units is forgiven (%s)",
    (_, state, cross, over) => {
      const game = { ...EMPTY, ...state, crosses: [cross] };
      expect(step(game, 0, false, Math.random).over).toBe(over);
    },
  );
});

describe("the pace", () => {
  test("grows evenly, and never stops", () => {
    expect([0, 15, 30, 60, 300].map(paceAt)).toEqual([1, 1.5, 2, 3, 11]);
  });

  test("after 30 seconds, a jump is as high as at first, but takes half the time", () => {
    const [early, late] = [0, 30].map((time) => {
      const games = play(
        { ...EMPTY, time },
        (game) => game.time > time + 0.1 && game.height === 0,
        { jump: once(), perSecond: 1000 },
      );
      return {
        highest: Math.max(...games.map(({ height }) => height)),
        seconds: games.at(-1)!.time - time,
      };
    });
    expect(late.highest).toBeCloseTo(early.highest, 1);
    expect(early.seconds).toBeCloseTo(JUMP_TIME, 1);
    expect(late.seconds / early.seconds).toBeCloseTo(0.5, 1);
  });

  test("the ✗ and the next one are twice as fast then, too", () => {
    const game = { ...EMPTY, crosses: [{ since: 0, x: 200, height: 26 }] };
    const early = step(game, 0.01, false, Math.random);
    const late = step({ ...game, time: 30 }, 0.01, false, Math.random);
    for (const [after, times] of [
      [early, 1],
      [late, 2],
    ] as const) {
      expect(200 - after.crosses[0].x).toBeCloseTo(times * 2.4, 1);
      expect(after.distance).toBeCloseTo(times * 2.4, 1);
      expect(100 - after.untilNext).toBeCloseTo(times * 0.01, 3);
    }
  });
});

describe("the ✗", () => {
  test("come one after the other, never too close, and of different heights", () => {
    const seen = new Map<number, number>();
    play(newGame(), ({ time }) => time > 100, {
      random: randomFrom(3),
      jump: (game) => {
        for (const { since, height } of game.crosses) seen.set(since, height);
        return perfectJump(game);
      },
    });
    const [, ...later] = seen.keys();
    // At the pace of the beginning: how much of the game was over by then.
    const passed = later.map((time) => time + time ** 2 / 60);
    // The first one is 60 units into the field already, as if it had come a little earlier.
    const gaps = passed.map((at, i) => at - (passed[i - 1] ?? -60 / SPEED));
    expect(gaps.length).toBeGreaterThan(200);
    expect(Math.min(...gaps)).toBeGreaterThan(JUMP_TIME + 0.23);
    expect(Math.min(...gaps)).toBeLessThan(JUMP_TIME + 0.33);
    expect(Math.max(...gaps)).toBeLessThan(JUMP_TIME + 0.97);
    expect(Math.max(...gaps)).toBeGreaterThan(JUMP_TIME + 0.75);

    const heights = [...seen.values()].sort();
    expect(heights[0]).toBeGreaterThanOrEqual(18);
    expect(heights[0]).toBeLessThan(20);
    expect(heights.at(-1)).toBeLessThanOrEqual(36);
    expect(heights.at(-1)).toBeGreaterThan(34);
  });

  test("one that was due during a step is a little way in already", () => {
    const due = { ...EMPTY, untilNext: 0.01 };
    const [cross] = step(due, 0.03, false, Math.random).crosses;
    expect(cross.x).toBeCloseTo(FIELD.width - 0.02 * SPEED, 1);
  });
});

test("the game is the same at 60 and at 120 steps per second", () => {
  const jumps: number[] = [];
  play(newGame(), ({ time }) => time > 20, {
    jump: (game) => {
      const jump = game.height === 0 && perfectJump(game);
      if (jump) jumps.push(game.time);
      return jump;
    },
  });
  expect(jumps.length).toBeGreaterThan(10);

  // Jumps at the same times, and then no longer.
  const [slow, fast] = [60, 120].map((perSecond) => {
    const left = [...jumps];
    const games = play(newGame(), (game) => game.over, {
      perSecond,
      jump: ({ time }) => time > left[0] - 0.001 && left.shift() !== undefined,
    });
    return games.at(-1)!;
  });
  expect(slow.score).toBe(jumps.length);
  expect(fast.score).toBe(slow.score);
  expect(Math.abs(fast.time - slow.time)).toBeLessThan(1 / 50);
  expect(fast.crosses.at(-1)!.x).toBeCloseTo(slow.crosses.at(-1)!.x, -1);
});

test("a perfect player survives three minutes, whatever comes", () => {
  for (let seed = 1; seed <= 50; seed++) {
    let game = newGame();
    const random = randomFrom(seed);
    while (!game.over && game.time < 180) {
      game = step(game, 1 / 60, perfectJump(game), random);
    }
    expect(game.over, `with the random numbers from ${seed}`).toBe(false);
    expect(game.score).toBeGreaterThan(130);
  }
});
