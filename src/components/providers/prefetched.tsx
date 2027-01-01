import "server-only";
import { dehydrate, HydrationBoundary, QueryClient, type QueryKey } from "@tanstack/react-query";
import type { ReactNode } from "react";

type PrefetchedQuery = { queryKey: QueryKey; queryFn: () => Promise<unknown> };

/**
 * Loads a page's data together with the page, so a phone does not show an empty list, run the scripts
 * and only then ask for the data. A failed query is left out: the client asks for it again as usual.
 */
export async function Prefetched({ queries, children }: { queries: PrefetchedQuery[]; children: ReactNode }) {
  const client = new QueryClient();
  await Promise.all(queries.map((query) => client.prefetchQuery(query)));
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
