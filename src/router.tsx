import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { z } from "zod";
import { routeTree } from "./routeTree.gen";

// Enable Zod v4 jitless mode before any route or schema initializes so strict CSP
// (without 'unsafe-eval') never logs a `securitypolicyviolation` event.
z.config({ jitless: true });

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  return router;
};
