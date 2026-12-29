import type { Tables } from "./schema";
import { news, portal } from "../../tools/public.mjs";
export async function fetchPortal(): Promise<{
  settings: Tables<"server_settings">;
  content: (Tables<"portal_content"> & { image_url: string | null })[];
  maintenances: Tables<"maintenances">[];
  pinnedNews: Tables<"news">[];
}> {
  return portal();
}
export async function fetchNewsList(): Promise<Tables<"news">[]> {
  return news();
}
export async function fetchNewsBySlug(slug: string) {
  return (await fetchNewsList()).find((n) => n.slug === slug) ?? null;
}
