import { all, get, put } from "./accounts.mjs";
if (!get("server_settings", true))
  put("server_settings", true, {
    id: true,
    game: "Project Zomboid",
    server_name: "Project Zomboid Carcaras do sertao",
    server_address: "edu-helper.tun.ply.gg",
    public_join_password: null,
    steam_port: 52500,
    udp_port: 52501,
    max_players: 70,
    timezone: "America/Fortaleza",
    build: "Build 42",
    discord_url: null,
    alert_message: null,
    alert_active: false,
  });
if (!get("system", "started")) {
  for (const [i, title] of [
    "Confira a versão do jogo",
    "Confira os mods",
    "Adicione o servidor",
    "Escolha seu usuário",
    "Entre no mundo",
  ].entries()) {
    const row = {
      kind: "tutorial",
      step: i + 1,
      id: "tutorial-" + i,
      title,
      body: [
        "Confira a versão do cliente antes de entrar.",
        "Veja os requisitos antes de conectar.",
        "Na tela Entrar, salve o endereço e a porta nos favoritos.",
        "Crie um usuário e uma senha exclusivos para o jogo.",
        "Conecte e escolha seu personagem.",
      ][i],
      sort_order: i,
      image_path: null,
      image_alt: "",
      updated_at: new Date().toISOString(),
    };
    put("content_drafts", row.id, row);
    put("portal_content", row.id, row);
  }
  put("system", "started", { ok: true });
}
export function news() {
  return all("news")
    .filter((n) => n.published === true)
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        String(b.published_at).localeCompare(String(a.published_at)),
    );
}
export function portal() {
  return {
    settings: get("server_settings", true),
    content: all("portal_content")
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((r) => ({
        ...r,
        image_url: r.image_path
          ? "/api/dados/imagem?nome=" + encodeURIComponent(r.image_path)
          : null,
      })),
    maintenances: all("maintenances").filter((m) =>
      ["agendada", "em_andamento"].includes(m.status),
    ),
    pinnedNews: news()
      .filter((n) => n.pinned)
      .slice(0, 3),
  };
}
