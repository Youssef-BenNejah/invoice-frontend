import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // refetchOnReconnect/refetchOnWindowFocus are react-query defaults already, but a page the user
  // just leaves sitting open (e.g. a report) has no trigger to retry a request that failed during
  // a brief backend restart — refetchInterval gives stuck error states a chance to self-heal
  // without the user having to click "Réessayer" or reload.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // A request to the cloud database can hit a single transient blip (a cold connection pool,
        // a brief network hiccup) — retry several times with backoff *before* ever surfacing an
        // error, so a one-off failure is invisible instead of flashing a scary banner at the user.
        retry: 5,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
        refetchInterval: (query) => (query.state.status === "error" ? 10000 : false),
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
