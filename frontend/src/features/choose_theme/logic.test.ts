import { expect, test } from "vitest";
import { nextTheme, type Theme } from "@/features/choose_theme/logic";

/** The themes that three clicks lead to, starting from "system". */
function threeClicks(systemIsDark: boolean): Theme[] {
  const first = nextTheme("system", systemIsDark);
  const second = nextTheme(first, systemIsDark);
  return [first, second, nextTheme(second, systemIsDark)];
}

test("the first click changes how the page looks, and the third leads back to the system", () => {
  expect(threeClicks(false)).toEqual(["dark", "light", "system"]);
  expect(threeClicks(true)).toEqual(["light", "dark", "system"]);
});
