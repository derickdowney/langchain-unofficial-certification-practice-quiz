import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { AboutPage } from "@/features/read_about/AboutPage";

// Where it really scrolls to is in e2e/page.spec.ts.
test.each([
  ["/about", "About this site", []],
  ["/about#sign-in", "If you sign in", ["If you sign in"]],
  ["/about#nonsense", "About this site", []],
])("%s has the focus on the heading %s", (address, focused, scrolledTo) => {
  const scrolled: (string | null)[] = [];
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
  ) {
    scrolled.push(this.textContent);
  });

  render(
    <MemoryRouter initialEntries={[address]}>
      <AboutPage />
    </MemoryRouter>,
  );

  expect(screen.getByRole("heading", { name: focused })).toHaveFocus();
  expect(scrolled).toEqual(scrolledTo);
  vi.restoreAllMocks();
});
