import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { ThemeButton } from "@/features/choose_theme/ThemeButton";

const page = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  delete page.dataset.theme;
  vi.stubGlobal("matchMedia", () => ({ matches: false })); // jsdom has none. A device set to light.
});

function clickOn(name: string) {
  return userEvent.click(screen.getByRole("button", { name }));
}

test("each click shows the next theme, and the browser remembers it", async () => {
  render(<ThemeButton />);

  await clickOn("Theme: system");
  expect(page.dataset.theme).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("dark");

  await clickOn("Theme: dark");
  expect(page.dataset.theme).toBe("light");
  expect(localStorage.getItem("theme")).toBe("light");

  await clickOn("Theme: light");
  expect(page.dataset.theme).toBe("system");
  expect(localStorage.getItem("theme")).toBe("system");
});

test("starts with the theme that index.html put on the page", () => {
  page.dataset.theme = "dark";
  render(<ThemeButton />);
  expect(screen.getByRole("button", { name: "Theme: dark" })).toBeVisible();
});

test("still changes the theme when storage is blocked", async () => {
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  render(<ThemeButton />);

  await clickOn("Theme: system");

  expect(page.dataset.theme).toBe("dark");
});
