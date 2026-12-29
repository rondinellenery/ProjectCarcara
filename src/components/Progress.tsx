import React from "react";
const defaults = [0, 75, 225, 525, 1275, 2775, 5775, 10275, 16275, 23775, 32775];
const passive = [0, 1500, 4500, 10500, 19500, 37500, 67500, 127500, 217500, 337500, 487500];
export function progress(name: string, level: number, xp: number) {
  const steps = ["Força", "Condicionamento"].includes(name) ? passive : defaults;
  const base = steps[level]!,
    next = steps[level + 1]!;
  if (level === 10) return { percent: 100, remaining: 0, goal: 0, earned: 0 };
  if (!Number.isFinite(xp) || xp < base || xp > next || !Number.isFinite(next)) return null;
  return {
    percent: (100 * (xp - base)) / (next - base),
    remaining: next - xp,
    goal: next - base,
    earned: xp - base,
  };
}
// A escala visual é 0–10 níveis; progress() continua medindo apenas a
// fração do nível atual (também usada pelo ranking).
export function totalPercent(level: number, step: ReturnType<typeof progress>) {
  return Math.min(100, Math.max(0, level * 10 + (level < 10 ? (step?.percent ?? 0) / 10 : 0)));
}
const f = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
export function Progress({
  names,
  levels,
  xp,
}: {
  names: string[];
  levels: Record<string, number>;
  xp: Record<string, number> | undefined;
}) {
  return (
    <>
      {names.map((k) => {
        const level = levels[k] ?? 0,
          value = xp?.[k];
        const step = value == null ? null : progress(k, level, value);
        const total = totalPercent(level, step);
        return (
          <div className="cr-step" key={k}>
            <div>
              <b>{k}</b>
              <strong>
                Nível {level}
                {!xp && levels[k] == null ? "*" : ""} / 10
              </strong>
            </div>
            <progress
              aria-label={k + " • evolução total"}
              aria-valuetext={f(total) + "% da escala de 10 níveis"}
              max={100}
              value={total}
            />
            <div>
              <span>
                {level === 10
                  ? "Nível máximo"
                  : step
                    ? f(step.earned) + " / " + f(step.goal) + " XP"
                    : "XP do nível indisponível"}
              </span>
              <span>
                {step && level < 10
                  ? "Faltam " + f(step.remaining) + " XP para o nível " + (level + 1)
                  : ""}
              </span>
            </div>
            {value != null && <small>{f(value)} XP acumulados</small>}
          </div>
        );
      })}
    </>
  );
}
