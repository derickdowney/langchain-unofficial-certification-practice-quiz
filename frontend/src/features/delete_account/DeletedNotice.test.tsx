import { act, render, screen } from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, expect, test } from "vitest";
import { DeletedNotice } from "@/features/delete_account/DeletedNotice";

let router: ReturnType<typeof createBrowserRouter>;

afterEach(() => {
  router.dispose();
  window.history.replaceState(null, "", "/");
});

/** The site is opened at this address. */
function open(address: string) {
  window.history.replaceState(null, "", address);
  router = createBrowserRouter([
    { path: "/", element: <DeletedNotice /> },
    { path: "/about", element: <p>About this site</p> },
  ]);
  render(<RouterProvider router={router} />);
}

test("says once that the account was deleted: not after a reload, and not on the way back", async () => {
  open("/?account=deleted");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Your account was deleted.",
  );
  expect(window.location.href).toMatch(/\/$/); // What a reload would open.

  await act(() => router.navigate("/about"));
  await act(() => router.navigate(-1));

  expect(router.state.location.pathname).toBe("/");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test.each(["/", "/?account=", "/?sign-in=done"])(
  "says nothing otherwise, and leaves the address alone (%s)",
  (address) => {
    open(address);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(window.location.href).toMatch(address);
  },
);
