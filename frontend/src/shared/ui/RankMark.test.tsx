import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { RankMark } from "@/shared/ui/RankMark";

test.each([
  [99, "passed with 99%", "✓ 99%", "rank rank-green"],
  [83, "passed with 83%", "✓ 83%", "rank rank-yellow"],
  [60, "not passed, 60%", "✗ 60%", "rank rank-red"],
])("%i%% is a sign, a number and a color", (percentage, name, text, color) => {
  render(<RankMark percentage={percentage} />);

  const mark = screen.getByRole("img", { name });
  expect(mark).toHaveTextContent(text);
  expect(mark).toHaveAttribute("class", color);
});

test("100% is a gold star, without a number", () => {
  const { container } = render(<RankMark percentage={100} />);

  expect(screen.getByRole("img", { name: "gold star" })).toHaveClass(
    "gold-star",
  );
  expect(container).toHaveTextContent(/^$/);
});
