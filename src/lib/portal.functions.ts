import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchNewsBySlug, fetchNewsList, fetchPortal } from "./portal.server";

export const getPortal = createServerFn({ method: "GET" }).handler(async () => fetchPortal());

export const getNewsList = createServerFn({ method: "GET" }).handler(async () => fetchNewsList());

export const getNewsBySlug = createServerFn({ method: "GET" })
  .validator((d) => z.object({ slug: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => fetchNewsBySlug(data.slug));
