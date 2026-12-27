import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect } from "react";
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
import { useShortcuts } from "@/shared/ui/useShortcuts";

const queryClient = new QueryClient();
const router = createBrowserRouter([{ element: <Pages />, children: routes }]);

export function App() {
  useShortcuts();
  return (
    <QueryClientProvider client={queryClient}>
      {/* The banner and the footer are outside the router, whose error pages replace everything
          inside it. */}
      <Disclaimer />
      <RouterProvider router={router} />
      <SiteFooter onOpen={openPage} />
    </QueryClientProvider>
  );
}

/**
 * For a link outside the router. If its page is open already, the click adds no step to the browser's
 * history, as with any link.
 */
function openPage(path: string) {
  const replace = path === router.state.location.pathname;
  void router.navigate(path, { replace });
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
