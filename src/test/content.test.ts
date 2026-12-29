import { describe, expect, it } from "vitest";
import { CHECKLIST, normalizeChecklist, mergeChecklist, contentSchema } from "@/lib/content";

describe("checklist pessoal", () => {
  it("conserva apenas os itens da preparação definida", () => { expect(normalizeChecklist([CHECKLIST[0], "não pertence à checklist", CHECKLIST[0]])).toEqual([CHECKLIST[0]]); });
  it("importa o progresso antigo sem apagar os itens da conta nem duplicar", () => { expect(mergeChecklist([CHECKLIST[1]], [CHECKLIST[0], CHECKLIST[1]])).toEqual([CHECKLIST[0], CHECKLIST[1]]); });
  it("não aceita conteúdo antigo inválido", () => { expect(normalizeChecklist({ done: CHECKLIST })).toEqual([]); });
});
describe("validação de conteúdo", () => {
  const valid = { title: "Convivência", body: "Respeito aos jogadores", sort_order: 0, image_path: null, image_alt: "" };
  it("exige título preenchido", () => { expect(contentSchema.safeParse({ ...valid, title: "  " }).success).toBe(false); });
  it("limita o tamanho do texto", () => { expect(contentSchema.safeParse({ ...valid, body: "x".repeat(12001) }).success).toBe(false); });
  it("exige descrição ao publicar uma imagem", () => { expect(contentSchema.safeParse({ ...valid, image_path: "images/test.png" }).success).toBe(false); expect(contentSchema.safeParse({ ...valid, image_path: "images/test.png", image_alt: "Esquema de conexão" }).success).toBe(true); });
});
