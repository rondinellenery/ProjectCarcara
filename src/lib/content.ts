import { z } from "zod";

export const contentSchema = z.object({
  title: z.string().trim().min(1, "Informe o título").max(120),
  body: z.string().trim().max(12000, "Máximo de 12.000 caracteres"),
  sort_order: z.coerce.number().int().min(0).max(9999),
  image_path: z.string().nullable(),
  image_alt: z.string().trim().max(300),
}).refine((v) => !v.image_path || v.image_alt.length > 0, { message: "Descreva a imagem", path: ["image_alt"] });

export const CHECKLIST = [
  "Tenho o Project Zomboid instalado na versão do servidor",
  "Conferi os requisitos de acesso",
  "Anotei o endereço e a porta do servidor",
  "Escolhi o nome de usuário e a senha do meu personagem",
  "Li as regras do servidor",
  "Sei onde pedir ajuda à administração",
];
export const CHECKLIST_STORAGE_KEY = "rondi42-checklist-primeiro-dia";
export function normalizeChecklist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return CHECKLIST.filter((item) => value.includes(item));
}
export function mergeChecklist(saved: unknown, legacy: unknown): string[] {
  return normalizeChecklist([...normalizeChecklist(saved), ...normalizeChecklist(legacy)]);
}
