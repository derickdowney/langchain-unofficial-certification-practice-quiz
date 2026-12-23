import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { Disclaimer } from "@/features/show_disclaimer/Disclaimer";
import { DISCLAIMER, SHORT_DISCLAIMER, SITE_NAME } from "@/shared/disclaimer";
import { useShortcuts } from "@/shared/ui/useShortcuts";

beforeEach(() => {
  localStorage.clear();
});

function accept() {
  return userEvent.click(screen.getByRole("button", { name: "I understand" }));
}

test("covers the page with the full disclaimer on a first visit", () => {
  render(<Disclaimer />);

  const dialog = screen.getByRole("dialog", { name: SITE_NAME });
  expect(dialog).toHaveTextContent(DISCLAIMER);
});

test("stays closed on later visits once accepted, but keeps the banner", async () => {
  const firstVisit = render(<Disclaimer />);
  await accept();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  firstVisit.unmount();
  render(<Disclaimer />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("complementary", { name: "Disclaimer" }),
  ).toHaveTextContent(SHORT_DISCLAIMER);
});

test("Enter accepts it, even after a click on its text has taken the focus away", async () => {
  renderHook(useShortcuts); // As App does.
  render(<Disclaimer />);

  await userEvent.click(screen.getByText(DISCLAIMER));
  await userEvent.keyboard("{Enter}");

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("opens again from the banner", async () => {
  render(<Disclaimer />);
  await accept();

  await userEvent.click(screen.getByRole("button", { name: "Details" }));

  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("still opens and closes when storage is blocked", async () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });

  render(<Disclaimer />);
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  await accept();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
