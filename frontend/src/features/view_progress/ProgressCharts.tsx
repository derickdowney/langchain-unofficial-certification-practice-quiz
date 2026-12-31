import type { PointerEvent } from "react";
import type { Step } from "@/features/view_progress/logic";
import { describeAttempt } from "@/shared/attempts/describe";

interface ProgressChartsProps {
  /** At least two: before the first quiz, and after it. */
  steps: readonly Step[];
  /** How many questions there are. */
  total: number;
  /** The place in `steps` that the upright line marks. */
  shown: number;
  /** Said after "Score of each quiz": " in this topic", or nothing. */
  where: string;
  /** Called while the visitor points at a step, and with `null` when they no longer do. */
  onPoint: (step: number | null) => void;
  /** Called after a click on a step, or a drag to it. */
  onChoose: (step: number) => void;
}

/**
 * How many questions the visitor knew after each quiz, and its score. The charts are only a picture, for
 * the eye and the mouse: everything in them is also in the page's words and its slider.
 */
export function ProgressCharts({
  steps,
  total,
  shown,
  where,
  onPoint,
  onChoose,
}: ProgressChartsProps) {
  const last = steps.length - 1;

  function stepAt({ currentTarget, clientX }: PointerEvent): number {
    // Not of the whole box, which is a little wider, so that both ends are easy to hit.
    const chart = currentTarget.querySelector("svg")!.getBoundingClientRect();
    const step = Math.round(((clientX - chart.left) / chart.width) * last);
    return Math.min(Math.max(step, 0), last);
  }

  return (
    <div
      className="progress-charts"
      aria-hidden="true"
      onPointerDown={(event) => {
        // A drag goes on outside the charts, as on a slider. Only the main button: the menu that the
        // other one opens can swallow its release.
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }}
      onPointerMove={(event) => onPoint(stepAt(event))}
      // Not before the release: until then, a finger may be about to scroll the page.
      onPointerUp={(event) => {
        if (event.button === 0) onChoose(stepAt(event));
      }}
      onPointerLeave={() => onPoint(null)}
    >
      <KnownChart steps={steps} total={total} shown={shown} />
      <p>
        Score of each quiz{where}:
        <Dot exam /> exam
        <Dot exam={false} /> practice
      </p>
      <ScoreChart steps={steps} shown={shown} />
    </div>
  );
}

/** How far to the right a step is, in percent of the charts' width. */
function place(step: number, steps: readonly Step[]): number {
  return (100 * step) / (steps.length - 1);
}

/** The known questions from the bottom up, and the missed ones on top of them. */
function KnownChart({
  steps,
  total,
  shown,
}: Pick<ProgressChartsProps, "steps" | "total" | "shown">) {
  // The inner picture is 100 wide and `total` high, and stretches to any width.
  const corners = (values: number[]) =>
    values.map((value, step) => `${place(step, steps)},${total - value}`);
  const known = corners(steps.map((step) => step.known));
  const asked = corners(steps.map((step) => step.known + step.missed));
  return (
    <svg height="162">
      <text y="11">{total}</text>
      <line className="chart-line" x2="100%" y1="16.5" y2="16.5" />
      <line className="chart-line" x2="100%" y1="161.5" y2="161.5" />
      <svg
        y="17"
        height="144"
        viewBox={`0 0 100 ${total}`}
        preserveAspectRatio="none"
        overflow="visible"
      >
        <polygon
          className="chart-known-area"
          points={[...known, `100,${total}`].join(" ")}
        />
        <polygon
          className="chart-missed-area"
          points={[...asked, ...known.toReversed()].join(" ")}
        />
        {/* While nothing is missed, the two lines are in the same place, and only the green one shows. */}
        <polyline className="chart-missed" points={asked.join(" ")} />
        <polyline className="chart-known" points={known.join(" ")} />
      </svg>
      <NowLine step={shown} steps={steps} top={17} bottom={161} />
    </svg>
  );
}

/** The score of each quiz, between 0% and 100%. One pixel is one percent. */
function ScoreChart({
  steps,
  shown,
}: Pick<ProgressChartsProps, "steps" | "shown">) {
  const top = 20.5;
  const radius = steps.length > 60 ? 2.5 : 4; // Smaller ones where there are many.
  return (
    <svg height="126">
      <text y="11">100%</text>
      {[0, 50, 100].map((down) => (
        <line
          key={down}
          className="chart-line"
          x2="100%"
          y1={top + down}
          y2={top + down}
        />
      ))}
      <NowLine step={shown} steps={steps} top={top} bottom={top + 100} />
      {steps.map(
        ({ attempt }, step) =>
          attempt && (
            <circle
              key={attempt.id}
              className={dotClass(attempt.mode === "exam", step === shown)}
              cx={`${place(step, steps)}%`}
              cy={top + 100 - describeAttempt(attempt).percent}
              r={step === shown ? 6 : radius}
            />
          ),
      )}
    </svg>
  );
}

/** The upright line at the step that the page is about. */
function NowLine({
  step,
  steps,
  top,
  bottom,
}: {
  step: number;
  steps: readonly Step[];
  top: number;
  bottom: number;
}) {
  const x = `${place(step, steps)}%`;
  return <line className="chart-now" x1={x} x2={x} y1={top} y2={bottom} />;
}

/** The dot of a quiz, next to the words that explain it. */
function Dot({ exam }: { exam: boolean }) {
  return (
    <svg width="12" height="12">
      <circle className={dotClass(exam)} cx="6" cy="6" r="4" />
    </svg>
  );
}

function dotClass(exam: boolean, now = false): string {
  return `chart-dot${exam ? " exam" : ""}${now ? " now" : ""}`;
}
