import React, { useState } from "react";
export type Logbook = {
  entries: { body: string; actor?: string | null; at: number }[];
  save: (actor: string, note: string) => Promise<boolean>;
};
export function Reports({
  actor,
  category,
  options,
  journal,
}: {
  actor: string;
  category: string;
  options: string[];
  journal: Logbook;
}) {
  const [name, choose] = useState(options[0]!),
    [n, set] = useState("1"),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const prefix = "[" + category + "] ";
  const notes = journal.entries.filter((r) => r.actor === actor && r.body.startsWith(prefix));
  const death = category === "Morte";
  return (
    <section className="cr-panel">
      <h3>Relato pessoal · {category}</h3>
      <p>
        Salvo no diário privado. Não muda os valores do jogo nem os rankings. Para corrigir, edite
        ou apague a nota no diário.
      </p>
      <form
        className="cr-actions"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          wait(true);
          try {
            const ok = await journal.save(actor, prefix + name + (death ? "" : " × " + n));
            say(ok ? "Relato salvo." : "Falha ao salvar.");
          } finally {
            wait(false);
          }
        }}
      >
        <select aria-label="Tipo de relato" value={name} onChange={(e) => choose(e.target.value)}>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {!death && (
          <input
            aria-label="Quantidade"
            type="number"
            min={1}
            max={9999}
            required
            value={n}
            onChange={(e) => set(e.target.value)}
          />
        )}
        <button disabled={busy}>Registrar</button>
      </form>
      <p role="status">{msg}</p>
      {notes.slice(0, 5).map((r, i) => (
        <div className="cr-line" key={i}>
          <span>{new Date(r.at).toLocaleDateString("pt-BR")}</span>
          {r.body.slice(prefix.length)}
        </div>
      ))}
    </section>
  );
}
