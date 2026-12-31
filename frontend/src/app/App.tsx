import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type MouseEvent, useLayoutEffect, useSyncExternalStore } from "react";
import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigationType,
} from "react-router";
import { routes } from "@/app/routes";
import { SiteFooter } from "@/app/SiteFooter";
import { Disclaimer } from "@/features/show_disclaimer/Disclaimer";
import { SigningIn } from "@/features/sign_in/SigningIn";
import { followAccount } from "@/features/take_quiz/followAccount";
import { AccountProvider } from "@/shared/account/AccountProvider";
import { LoadHistory } from "@/shared/attempts/LoadHistory";
import { useShortcuts } from "@/shared/ui/useShortcuts";

const queryClient = new QueryClient();
const router = createBrowserRouter([{ element: <Pages />, children: routes }]);

export function App() {
  useShortcuts();
  const location = useSyncExternalStore(
    router.subscribe,
    () => router.state.location,
  );
  return (
    <QueryClientProvider client={queryClient}>
      {/* The disclaimer and the footer are outside the router, whose error pages replace everything
          inside it. */}
      <Disclaimer location={location} openPage={openPage} />
      <AccountProvider fallback={<SigningIn />}>
        <LoadHistory follow={followAccount}>
          <RouterProvider router={router} />
        </LoadHistory>
      </AccountProvider>
      <SiteFooter openPage={openPage} />
    </QueryClientProvider>
  );
}

/**
 * For a click on a link outside the router, where there is no <Link>. The browser itself would load the
 * whole site again, which takes seconds when the server has been idle.
 */
function openPage(event: MouseEvent<HTMLAnchorElement>) {
  const { metaKey, ctrlKey, shiftKey, altKey } = event;
  if (metaKey || ctrlKey || shiftKey || altKey) {
    return; // The browser opens a new tab or window, as with any link.
  }
  event.preventDefault();
  const { pathname } = event.currentTarget;
  // If the page is open already, the click adds no step to the browser's history, as with any link.
  const replace = pathname === router.state.location.pathname;
  void router.navigate(pathname, { replace });
}

/**
 * Opens every page at its top. Otherwise "Back to the start" at the end of the results would open
 * the long setup page halfway down. React Router's own <ScrollRestoration /> lost the Back
 * button's place.
 */
function Pages() {
  const { key } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type !== "POP") window.scrollTo(0, 0); // "POP" is the Back button, which keeps its place.
  }, [key, type]);
  return <Outlet />;
}
