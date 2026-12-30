import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { SignOut } from "@/features/sign_out/SignOut";
import { readAccount, saveAccount } from "@/shared/account/store";

const ADA = { id: "user_ada", email: "ada@example.com" };
const WORKOS_PAGE = "https://workos.example/logout?session_id=1";

const assign = vi.fn<(url: string) => void>();
const button = () => screen.getByRole("button");

beforeEach(() => {
  saveAccount(ADA);
  assign.mockReset();
  // jsdom can't open another page, so `location` is a copy.
  vi.stubGlobal("location", { ...window.location, assign });
});

function renderButton(answer: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async () => answer());
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SignOut />
    </QueryClientProvider>,
  );
  return fetchMock;
}

test("signs out on the server, forgets the account, and goes to WorkOS's page", async () => {
  const user = userEvent.setup();
  const fetchMock = renderButton(() => Response.json({ url: WORKOS_PAGE }));

  await user.click(screen.getByRole("button", { name: "Sign out" }));

  await waitFor(() =>
    expect(assign).toHaveBeenCalledExactlyOnceWith(WORKOS_PAGE),
  );
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/sign-out", {
    method: "POST",
  });
  expect(readAccount()).toBeNull();
  // Until the browser has opened that page.
  await waitFor(() => expect(button()).toHaveTextContent("Signing out…"));
});

test.each<[string, () => Response | Promise<Response>]>([
  ["no network", () => Promise.reject(new TypeError("no network"))],
  ["the server is down", () => Response.json({}, { status: 503 })],
])(
  "if that fails, the visitor is still signed in, and can try again (%s)",
  async (_, failure) => {
    const user = userEvent.setup();
    const fetchMock = renderButton(failure);
    await user.click(button());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Signing out didn't work. Please try again.",
    );
    expect(button()).toHaveTextContent("Sign out");
    expect(readAccount()).toEqual(ADA);
    expect(assign).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(Response.json({ url: WORKOS_PAGE }));
    await user.click(button());
    await waitFor(() => expect(assign).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  },
);

test("a second click changes nothing, because its answer would lead past WorkOS's page", async () => {
  const user = userEvent.setup();
  let respond: (response: Response) => void = () => {};
  const fetchMock = renderButton(
    () => new Promise<Response>((resolve) => (respond = resolve)),
  );

  await user.click(button());
  await waitFor(() => expect(button()).toHaveTextContent("Signing out…"));
  await user.click(button());
  respond(Response.json({ url: WORKOS_PAGE }));
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  await user.click(button());

  expect(fetchMock).toHaveBeenCalledOnce();
  expect(assign).toHaveBeenCalledOnce();
});

test("without a network, it says at once that it didn't work", async () => {
  const user = userEvent.setup();
  renderButton(() => Promise.reject(new TypeError("no network")));
  window.dispatchEvent(new Event("offline")); // For TanStack Query, which would wait for the network.

  await user.click(button());

  expect(await screen.findByRole("alert")).toBeVisible();
  window.dispatchEvent(new Event("online"));
});
