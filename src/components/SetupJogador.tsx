import { useEffect, useState } from "react";
import { Download, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";

type Release = { version: string; hash: string; lua: string; info: string };
export function SetupJogador() {
  const [release, set] = useState<Release>();
  const [msg, show] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/carcara-setup.json", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (active && /^[a-f0-9]{12}$/.test(data?.version)) set(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  async function check(file?: File) {
    if (!release || !file) return;
    if (file.size > 1048576) {
      show("Selecione apenas CarcaraLeitura.lua ou mod.info.");
      return;
    }
    const field =
      file.name === "CarcaraLeitura.lua" ? "lua" : file.name === "mod.info" ? "info" : null;
    if (!field) {
      show("Selecione CarcaraLeitura.lua ou mod.info.");
      return;
    }
    try {
      const data = new TextEncoder().encode((await file.text()).replaceAll("\r\n", "\n"));
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      show(
        file.name +
          (hash === release[field]
            ? " corresponde à versão do portal."
            : " é diferente. Baixe o setup e atualize com o jogo fechado."),
      );
    } catch {
      show(
        "Não foi possível conferir o arquivo neste navegador. Use o setup para conferir os dois arquivos.",
      );
    }
  }
  return (
    <section
      aria-label="Setup do jogador"
      className="rounded-md border border-ops/50 bg-ops/5 p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="field-label flex items-center gap-2 text-ops">
          <Monitor size={16} /> Windows · Build 42
        </p>
        {release && (
          <span className="text-xs font-mono text-muted-foreground">Pacote {release.version}</span>
        )}
      </div>
      <h3 className="text-2xl font-bold">O jogo pediu CarcaraLeitura?</h3>
      <p>
        Use o setup se aparecer um aviso de mod ausente ou versão diferente para{" "}
        <strong>CarcaraLeitura</strong>. Se já consegue entrar normalmente, siga para a conexão.
      </p>
      <Button asChild>
        <a
          href={"/Carcara-Setup-Jogador.zip" + (release ? "?v=" + release.hash : "")}
          download="Carcara-Setup-Jogador.zip"
        >
          <Download /> Baixar setup do jogador
        </a>
      </Button>
      <ol className="list-decimal pl-5 space-y-1">
        <li>
          Feche o Project Zomboid. No ZIP baixado, clique com o botão direito e escolha{" "}
          <strong>Extrair tudo</strong>.
        </li>
        <li>
          Abra a pasta extraída, execute <strong>INSTALAR.cmd</strong> e pressione{" "}
          <strong>S</strong> para confirmar.
        </li>
        <li>
          Aguarde a confirmação, reabra o jogo e entre no servidor. Para atualizar, baixe o pacote
          mais recente aqui e repita.
        </li>
      </ol>
      <p className="text-sm text-muted-foreground">
        O setup confere os arquivos e guarda a versão anterior antes de substituí-la. Funciona sem a
        Oficina Steam e sem senha de administrador. Outros mods podem exigir a Oficina.
      </p>
      <details>
        <summary className="cursor-pointer text-ops">Conferir minha versão sem instalar</summary>
        <p className="my-3 text-sm">
          Pressione Windows + R e abra{" "}
          <code className="break-all">%USERPROFILE%\Zomboid\mods\CarcaraLeitura\42</code>. Confira o
          mod.info e depois o CarcaraLeitura.lua em media\lua\server. Selecione um por vez. A
          verificação é local, sem envio de arquivos.
        </p>
        {release ? (
          <>
            <input
              className="max-w-full text-sm"
              type="file"
              accept=".lua,.info"
              aria-label="Conferir arquivo do mod"
              onChange={(e) => void check(e.target.files?.[0])}
            />
            <p role="status" className="mt-2">
              {msg}
            </p>
            <p className="mt-3 break-all text-xs font-mono text-muted-foreground">
              SHA-256 do ZIP · {release.hash}
            </p>
          </>
        ) : (
          <p>Versão indisponível. Use o setup para conferir.</p>
        )}
      </details>
    </section>
  );
}
