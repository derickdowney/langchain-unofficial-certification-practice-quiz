// Deleting an account, from the page about the site to the start page. And what the account's other devices do.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import {
  ADA,
  BOB,
  openSite,
  saveFinishedQuiz,
  server,
  startEachTestAfresh,
} from "@/app/test-helpers";
import { saveDeclinedMove } from "@/shared/account/declinedMove";
import { saveAccount } from "@/shared/account/store";

startEachTestAfresh();

/** Opens a page that leads to another one by itself. What this gives back goes there with it. */
function openAndLeave(address: string) {
  openSite(address);
  // jsdom can't open another page, so `location` is a copy until then.
  const { location } = window;
  const replace = vi.fn<(address: string) => void>();
  vi.stubGlobal("location", { ...location, replace });
  return async () => {
    await waitFor(() => expect(replace).toHaveBeenCalledOnce());
    vi.stubGlobal("location", location);
    openSite(replace.mock.calls[0][0]);
  };
}

/** The start page says it, and has only what was in this browser before. */
async function expectDeleted() {
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your account was deleted.",
  );
  expect(window.location.search).toBe("");
  expect(
    await screen.findByRole("link", { name: "Your history" }),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  const databases = await indexedDB.databases();
  expect(databases.map(({ name }) => name)).toEqual(["langchain-quiz"]);
  expect({ ...localStorage }).not.toHaveProperty("account");
}

test("on the page about the site, a visitor can delete their account", async () => {
  const user = userEvent.setup();
  await saveFinishedQuiz(null);
  await saveFinishedQuiz(ADA.id, "exam");
  saveAccount(ADA);
  server.signedIn = ADA;
  saveDeclinedMove(ADA.id, true); // Or the start page would ask about the browser's own quiz.
  const goOn = openAndLeave("/about");
  await user.click(screen.getByRole("button", { name: "Delete account" }));
  expect(await screen.findByText(/^Your quiz, your stars/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Yes, delete it" }));

  await goOn();

  await expectDeleted();
  expect(server.quizzes.size).toBe(0);
  expect(localStorage.getItem("local-history-stays")).toBe("[]");
});

test("another device that opens any page then deletes its copy, and says why", async () => {
  await saveFinishedQuiz(null);
  await saveFinishedQuiz(BOB.id, "exam");
  saveAccount(BOB);
  server.deleted.add(BOB.id);
  const goOn = openAndLeave("/history");

  await goOn();

  await expectDeleted();
  expect(server.requests).not.toContain("GET /attempts");
});
