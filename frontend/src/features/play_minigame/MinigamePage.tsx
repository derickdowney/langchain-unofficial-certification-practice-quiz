import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Link } from "react-router";
import {
  CROSS_WIDTH,
  FIELD,
  newGame,
  PLAYER,
  step,
  type Cross,
  type Game,
} from "@/features/play_minigame/logic";
import { readBestScore, saveScore } from "@/features/play_minigame/store";
import { recordAction } from "@/shared/telemetry";
import { KeyCap } from "@/shared/ui/KeyCap";

/** In seconds. After a while in another tab, the game goes on where it was, instead of jumping ahead. */
const LONGEST_STEP = 1 / 20;
/**
 * So long after the end, in milliseconds, nothing starts a new game. Someone who jumps a little too late
 * would otherwise never see their score.
 */
const PAUSE = 600;

/** "Jump over the wrong answers", for those who have a gold star for every topic. */
export function MinigamePage() {
  const [game, setGame] = useState(newGame);
  const [running, setRunning] = useState(false);
  // From the games before this one.
  const [best, setBest] = useState(readBestScore);
  const jumping = useRef(false);
  const endedAt = useRef(-Infinity);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // It has the focus while the game runs, so that all keys go through `useShortcuts`, which presses once for
  // a key that is held down.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  function jump() {
    if (!running) {
      if (performance.now() - endedAt.current < PAUSE) {
        return;
      }
      setBest(Math.max(best ?? 0, game.score) || null);
      setRunning(true);
    }
    jumping.current = true; // For the next frame.
  }

  useEffect(() => {
    if (!running) {
      return;
    }
    let current = newGame();
    let last: number | null = null;
    let frame = requestAnimationFrame(function move(now) {
      // The time that has really passed, so it's equally fast on every screen.
      const seconds = Math.min((now - (last ?? now)) / 1000, LONGEST_STEP);
      last = now;
      current = step(current, seconds, jumping.current, Math.random);
      jumping.current = false;
      setGame(current);
      if (current.over) {
        endedAt.current = performance.now();
        setRunning(false);
        saveScore(current.score);
        recordAction("game.finish", { "game.score": current.score });
      } else {
        frame = requestAnimationFrame(move);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);

  return (
    <main className="minigame">
      <h1 ref={headingRef} tabIndex={-1}>
        Jump over the wrong answers
      </h1>
      <div className="minigame-top">
        {/* The start page then has Exam Mode chosen, where the game is (SetupRoute). */}
        <Link to="/" state={{ mode: "exam" }} aria-keyshortcuts="1">
          <KeyCap name="1" />
          Back to the start
        </Link>
        <span>
          Score: <strong>{game.score}</strong>
          {best !== null && ` · Best: ${Math.max(best, game.score)}`}
        </span>
      </div>
      {/* A press anywhere in here is a jump, as soon as the button or the finger is down. A click would come
          only when it's up again. */}
      <div
        className="minigame-field"
        onPointerDown={(event: PointerEvent) => {
          if (event.button === 0) jump();
        }}
        onMouseDown={(event: MouseEvent) => event.preventDefault()} // The heading keeps the focus.
      >
        <Field game={game} />
        <div className="minigame-row">
          <p role="status">
            {game.over &&
              `Your score: ${game.score}${best !== null && game.score > best ? ", a new best" : ""}`}
          </p>
          {/* Not a <button>, which keeps its own keys while it has the focus: it would act on Space only when
              that is up again, and again and again while Enter is held down. */}
          <div
            role="button"
            tabIndex={0}
            className="primary-button"
            aria-keyshortcuts="Enter Space"
            onClick={(event) => {
              if (event.detail === 0) jump(); // From a key. The pointer has jumped already.
            }}
          >
            <KeyCap name="Enter" />
            {game.over ? "Play again" : "Jump"}
          </div>
        </div>
      </div>
    </main>
  );
}

/** Where the ground is, from the top of the field. */
const GROUND = FIELD.height - 20;

function Field({ game }: { game: Game }) {
  return (
    <svg
      viewBox={`0 0 ${FIELD.width} ${FIELD.height}`}
      role="img"
      aria-label="The Enter key runs along a line, and red crosses come towards it."
    >
      <path className="minigame-ground" d={`M0 ${GROUND}H${FIELD.width}`} />
      {/* Moves, so that the player seems to run. */}
      <path
        className="minigame-stones"
        d={`M0 ${GROUND + 9}H${FIELD.width}`}
        strokeDashoffset={game.distance}
      />
      {game.crosses.map((cross) => (
        <CrossSign key={cross.since} cross={cross} />
      ))}
      {/* The key as it looks everywhere on the site (KeyCap, and `.key` in global.css). */}
      <g
        transform={`translate(${PLAYER.x} ${GROUND - PLAYER.size - game.height})`}
      >
        <rect className="minigame-key-edge" width="24" height="24" rx="4" />
        <rect
          className="minigame-key"
          x="1"
          y="1"
          width="22"
          height="20"
          rx="3"
        />
        <path
          className="minigame-key-sign"
          d="M20 5v8H4M9 8l-5 5 5 5"
          transform="translate(4 3) scale(0.667)"
        />
      </g>
    </svg>
  );
}

function CrossSign({ cross: { x, height } }: { cross: Cross }) {
  // The lines are 4 wide, with round ends, and stay within the cross.
  const [left, right] = [2, CROSS_WIDTH - 2];
  const [top, bottom] = [GROUND - height + 2, GROUND - 2];
  return (
    <path
      className="minigame-cross"
      d={`M${left} ${top}L${right} ${bottom}M${right} ${top}L${left} ${bottom}`}
      transform={`translate(${x} 0)`}
    />
  );
}
