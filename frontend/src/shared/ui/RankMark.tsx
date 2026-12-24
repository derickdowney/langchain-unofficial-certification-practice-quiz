import { rankOf } from "@/shared/ranks";

/** What an exam has won in a topic: a gold star, or its percentage in the color of a pass or of none. */
export function RankMark({ percentage }: { percentage: number }) {
  const rank = rankOf(percentage);
  if (rank === "gold") {
    return <GoldStar name="gold star" />;
  }
  const passed = rank !== "red";
  return (
    <span
      className={`rank rank-${rank}`}
      role="img"
      aria-label={
        passed ? `passed with ${percentage}%` : `not passed, ${percentage}%`
      }
    >
      {passed ? "✓" : "✗"} {percentage}%
    </span>
  );
}

/** Drawn, because not every font has one. `name` is for screen readers. */
export function GoldStar({ name }: { name: string }) {
  return (
    <svg className="gold-star" viewBox="0 0 24 24" role="img" aria-label={name}>
      <path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.6l6.5-.9z" />
    </svg>
  );
}
