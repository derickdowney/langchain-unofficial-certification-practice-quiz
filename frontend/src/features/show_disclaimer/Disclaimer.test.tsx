import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MouseEvent } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { Disclaimer } from "@/features/show_disclaimer/Disclaimer";
import { DISCLAIMER, SHORT_DISCLAIMER, SITE_NAME } from "@/shared/disclaimer";

beforeEach(() => {
  localStorage.clear();
});

/** Starts on the start page. `goTo` then opens another one. */
function renderDisclaimer(start = "/") {
  const openPage = vi.fn((event: MouseEvent) => event.preventDefault()); // jsdom can't follow a link.
  const at = (pathname: string) => (
    <Disclaimer location={{ pathname }} openPage={openPage} />
  );
  const { rerender, unmount } = render(at(start));
  return { openPage, goTo: (path: string) => rerender(at(path)), unmount };
}

function accept() {
  return userEvent.click(screen.getByRole("button", { name: "I understand" }));
}

test("covers the start page with the full disclaimer on a first visit", () => {
  renderDisclaimer();

  const dialog = screen.getByRole("dialog", { name: SITE_NAME });
  expect(dialog).toHaveTextContent(DISCLAIMER);
});

test("stays closed on later visits once accepted, but keeps the banner", async () => {
  const firstVisit = renderDisclaimer();
  await accept();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(document.body).toHaveFocus(); // So that the next Enter starts the quiz.

  firstVisit.unmount();
  renderDisclaimer();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: "Disclaimer" }),
  ).toHaveTextContent(SHORT_DISCLAIMER);
});

test("opens again from the banner", async () => {
  renderDisclaimer();
  await accept();

  await userEvent.click(screen.getByRole("button", { name: "Details" }));

  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("covers only the start page, and comes back there until the visitor accepts it", async () => {
  const { openPage, goTo } = renderDisclaimer("/about");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  goTo("/");
  await userEvent.click(screen.getByRole("link", { name: "Learn more" }));
  expect(openPage).toHaveBeenCalledOnce();
  goTo("/about");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  goTo("/");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await accept();
  goTo("/about");
  goTo("/");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("still opens and closes when storage is blocked", async () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });

  const { goTo } = renderDisclaimer();
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  await accept();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  goTo("/quiz");
  goTo("/");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
