import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Regression checks on the shipped SQL: the actual access predicates must not
// regress to unconditional reads. Runtime checks also exercise the Data API.
const sql = readFileSync("drizzle/migrations/0002_restringe_leitura_perfis.sql", "utf8");

describe("private survivor profiles", () => {
  it("removes anonymous profile access", () => {
    expect(sql).toMatch(/drop policy "Public can read profiles" on public\.profiles;/);
    expect(sql).toMatch(/revoke select on public\.profiles from anon;/);
  });
  it("restricts signed-in reads to the owner or authorized administrators", () => {
    expect(sql).toMatch(/alter policy "Signed-in can read profiles" on public\.profiles\s+using \(id = \(select auth\.uid\(\)\) or \(select public\.is_admin\(\(select auth\.uid\(\)\)\)\)\);/);
    expect(sql).not.toMatch(/using\s*\(true\)/i);
  });
});
