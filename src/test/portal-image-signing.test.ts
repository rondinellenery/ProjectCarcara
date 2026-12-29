import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), sign: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => ({ createSignedUrl: mocks.sign }) } },
}));
import { fetchPortal } from "@/lib/portal.server";

function mockPortal(published: boolean, active: boolean, failed = false) {
  mocks.createClient.mockReturnValue({
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      const rows = table === "portal_content" ? [{ id: "content", image_path: "images/test.png" }] : [];
      const query = {
        select: vi.fn().mockReturnThis(),
        eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
        order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
        single: async () => ({ data: {}, error: null }),
        maybeSingle: async () => {
          expect(filters).toContainEqual(["image_path", "images/test.png"]);
          if (table === "server_mods") expect(filters).toContainEqual(["active", true]);
          return { data: (table === "portal_content" ? published : active) ? { id: "reference" } : null, error: failed ? { message: "failure" } : null };
        },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve),
      };
      return query;
    },
  });
}

describe("links temporários de imagens públicas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    mocks.sign.mockResolvedValue({ data: { signedUrl: "https://example.test/image" }, error: null });
  });
  it.each([[true, false], [true, true]])("assina uma referência publicada independente do catálogo (%s, %s)", async (published, active) => {
    mockPortal(published, active);
    const portal = await fetchPortal();
    expect(mocks.sign).toHaveBeenCalledWith("images/test.png", 600);
    expect(portal.content[0]?.image_url).not.toBeNull();
  });
  it("não assina um arquivo sem referência pública", async () => {
    mockPortal(false, false);
    expect((await fetchPortal()).content[0]?.image_url).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it("nega a assinatura quando a verificação falha", async () => {
    mockPortal(true, false, true);
    expect((await fetchPortal()).content[0]?.image_url).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});