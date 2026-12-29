import type { Database } from "@/lib/schema";

export type AppRole = Database["public"]["Enums"]["app_role"];

export const ROLE_LABEL: Record<AppRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  moderator: "Moderador",
  organizer: "Organizador",
  player: "Jogador",
};

export const ROLE_PERMISSION: Record<AppRole, string> = {
  owner: "Controle total do portal",
  admin: "Gerenciamento operacional",
  moderator: "Atendimento e moderação",
  organizer: "Eventos e missões",
  player: "Área pessoal",
};

/** Roles the owner can grant from the panel; the owner role itself is never granted there. */
export const GRANTABLE_ROLES: AppRole[] = ["admin", "moderator", "organizer"];
