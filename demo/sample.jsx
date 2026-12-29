import React from "react";
import { createRoot } from "react-dom/client";
import { Career, skills, tasks } from "../src/components/Career";
const build = (list, n) =>
  Object.fromEntries(list.flatMap((g) => g.slice(1)).map((k, i) => [k, (i * 7 + n) % 10]));
function life(character, portrait, hours, kills, profession, cause, killer) {
  const dead = !!cause;
  return {
    character,
    native253: {
      levels: build(skills, portrait + 5),
      xp: Object.fromEntries(
        Object.entries(build(skills, portrait + 5)).map(([k, v]) => [
          k,
          (["Força", "Condicionamento"].includes(k)
            ? [0, 1500, 4500, 10500, 19500, 37500, 67500, 127500, 217500, 337500]
            : [0, 75, 225, 525, 1275, 2775, 5775, 10275, 16275, 23775])[v] + 32,
        ]),
      ),
    },
    portrait,
    hours,
    kills,
    profession,
    cause,
    killer,
    dead,
    sex: [1, 3].includes(portrait) ? "Feminino" : "Masculino",
    positive: portrait === 0 ? ["Organizado", "Forte"] : ["Ágil"],
    negative: ["Fumante"],
    survivors: 0,
    created: "2026-12-03T19:00Z",
    died: dead ? "2026-12-20T18:00Z" : null,
    seenFirst: Date.parse("2026-12-03T19:00Z"),
    seenLast: Date.parse(dead ? "2026-12-20T18:00Z" : "2026-12-28T17:00Z"),
    observed: hours * 180,
    segments: Math.ceil(hours / 48),
    skills: build(skills, portrait + 5),
    activities: build(tasks, portrait + 7),
    weapons: {
      Machado: Math.floor(kills * 0.52),
      Faca: Math.floor(kills * 0.22),
      "Arma de fogo": Math.floor(kills * 0.19),
      Veículo:
        kills - Math.floor(kills * 0.52) - Math.floor(kills * 0.22) - Math.floor(kills * 0.19),
    },
    ...(!dead
      ? {
          health: 82,
          injuries: [
            "Antebraço direito · arranhão com curativo",
            "Perna esquerda · corte superficial",
          ],
          status: {
            Fome: 37,
            Sede: 23,
            Cansaço: 53,
            Estresse: 17,
            Dor: 14,
            Pânico: 8,
            Tédio: 7,
            Umidade: 12,
            Resistência: 68,
          },
          nutrition: {
            "Peso (kg)": 78.5,
            Calorias: 1860,
            "Proteínas (g)": 75,
            "Carboidratos (g)": 202,
            "Gorduras (g)": 69,
            "Água ingerida (L)": 2.1,
          },
          weights: [76, 76.8, 77, 76.5, 77.4, 78.5],
          foods: ["14h · Ensopado de legumes", "10h · Maçã", "08h · Ovos mexidos"],
          distance: 81,
          region: "Oeste",
          sampled: "2026-12-28T17:00Z",
          events: [
            "14h · Preparou um ensopado",
            "12h · Consertou um motor",
            "09h · Montou uma barricada",
          ],
        }
      : {}),
  };
}
const lives = [
  { ...life("Caio Moura", 0, 582, 1240, "Carpinteiro"), online: true },
  life("Lia Rocha", 1, 307, 394, "Mecânica", "Infecção"),
  life("Davi Reis", 2, 121, 136, "Bombeiro", "Jogador", "Mandacaru"),
];
const visitors = [
  { id: "b", nick: "Caju", lives: [life("Vera Lima", 3, 715, 982, "Médica")] },
  { id: "c", nick: "Mandacaru", lives: [life("João Luz", 2, 401, 1560, "Lenhador")] },
  { id: "d", nick: "Jandaia", lives: [life("Eva Alves", 1, 840, 795, "Fazendeira")] },
];
createRoot(document.querySelector("#root")).render(
  <Career demo uid="a" nick="Sabiá" data={{ lives, visitors }} friends={["b", "c"]} />,
);
