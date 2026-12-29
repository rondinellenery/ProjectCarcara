import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("leitura de imagens publicadas", () => {
  const sql = readFileSync("drizzle/migrations/0005_scope_portal_image_reads_to_exact_objects.sql", "utf8");
  const policies = sql.split("ALTER POLICY").slice(1);

  it("liga as duas permissões ao arquivo exato, não ao nome do mod", () => {
    expect(policies).toHaveLength(2);
    for (const policy of policies) {
      expect(policy).toContain("mod.active AND mod.image_path = objects.name");
      expect(policy).not.toMatch(/mod\.image_path\s*=\s*mod\.name/);
      expect(policy).toContain("published.image_path = objects.name");
      expect(policy).toContain("objects.bucket_id = 'portal-images'");
    }
  });

  it("mantém a prévia privada apenas para administradores", () => {
    expect(policies[0]).not.toContain("public.is_admin");
    expect(policies[1]).toContain("public.is_admin((SELECT auth.uid()))");
    expect(sql).not.toMatch(/FOR (INSERT|UPDATE|DELETE)|WITH CHECK/);
  });

  it("bloqueia leituras diretas de visitantes e membros comuns", () => {
    const privateSql = readFileSync("drizzle/migrations/0006_private_portal_images_with_server_signed_publication.sql", "utf8");
    expect(privateSql).toMatch(/"Read referenced portal images"[^;]+USING \(false\)/);
    expect(privateSql).toMatch(/"Read portal images as member"[^;]+auth.uid\(\)\) IS NOT NULL[^;]+public.is_admin/);
    expect(privateSql).not.toMatch(/OR EXISTS|owner_id\s*IS NULL/);
  });
});