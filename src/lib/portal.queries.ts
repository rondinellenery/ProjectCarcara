import { queryOptions } from "@tanstack/react-query";
import { getNewsBySlug, getNewsList, getPortal } from "./portal.functions";

// Public portal data refreshes every 30 seconds, as the owner asked for the status panels.
export const portalQuery = queryOptions({
  queryKey: ["portal"],
  queryFn: () => getPortal(),
  staleTime: 15_000,
  refetchInterval: 30_000,
});

export const newsListQuery = queryOptions({
  queryKey: ["news", "list"],
  queryFn: () => getNewsList(),
  refetchInterval: 30000,
  staleTime: 30_000,
});

export const newsQuery = (slug: string) =>
  queryOptions({
    queryKey: ["news", "item", slug],
    queryFn: () => getNewsBySlug({ data: { slug } }),
    staleTime: 30_000,
  });

export type Portal = Awaited<ReturnType<typeof getPortal>>;

