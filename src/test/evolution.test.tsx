import React from "react";
import { test, expect } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { Progress, progress, totalPercent } from "../components/Progress";
import { Career } from "../components/Career";
test("XP é cumulativo, nível inicial e máximo", () => {
  expect(progress("Furtividade", 0, 1.25)?.remaining).toBe(73.75);
  expect(progress("Corrida", 1, 77.5)?.remaining).toBe(147.5);
  expect(progress("Força", 6, 67551)?.remaining).toBe(59949);
  expect(progress("Força", 10, 487500)?.percent).toBe(100);
  expect(progress("Força", 6, 42)).toBeNull();
});
test("barra usa a escala total, incluindo os níveis iniciais da profissão", () => {
  expect(totalPercent(0, progress("Machado", 0, 0))).toBe(0);
  expect(totalPercent(0, progress("Machado", 0, 37.5))).toBe(5);
  expect(totalPercent(5, progress("Força", 5, 37500))).toBe(50);
  expect(totalPercent(6, progress("Força", 6, 67500))).toBe(60);
  expect(totalPercent(6, progress("Força", 6, 97500))).toBe(65);
  expect(totalPercent(6, progress("Força", 6, 42))).toBe(60);
  expect(totalPercent(6, null)).toBe(60);
  expect(totalPercent(10, null)).toBe(100);
});
test("barra e XP restante são independentes; não inventa XP ausente", () => {
  render(<Progress names={["Força", "Condicionamento", "Machado", "Corrida"]} levels={{ Força: 6, Condicionamento: 5, Machado: 0, Corrida: 10 }} xp={{ Força: 67500, Machado: 0 }} />);
  function value(name: string) {
    return (screen.getByRole("progressbar", { name: name + " • evolução total" }) as HTMLProgressElement).value;
  }
  expect(value("Força")).toBe(60);
  expect(value("Condicionamento")).toBe(50);
  expect(value("Machado")).toBe(0);
  expect(value("Corrida")).toBe(100);
  expect(screen.getByText("Faltam 60.000 XP para o nível 7")).toBeTruthy();
  expect(screen.getByText("XP do nível indisponível")).toBeTruthy();
  expect(screen.getAllByText("0 XP acumulados")).toHaveLength(1);
  cleanup();
});
test("ranking sem o dono nos filtros externos e sem números fictícios", () => {
  const life = {
    character: "A",
    dead: false,
    native253: { levels: { Força: 6 }, xp: { Força: 67551 } },
  };
  render(
    <Career
      uid="a"
      nick="Dono"
      card={true}
      share={() => {}}
      friends={[]}
      data={{
        lives: [life],
        shared: true,
        visitors: [
          {
            id: "b",
            nick: "Colega",
            lives: [{ character: "B", dead: false, skills: { Machado: 3 } }],
          },
        ],
      }}
    />,
  );
  const click = (s: string) => fireEvent.click(screen.getByText(s));
  click("Ranking");
  expect(screen.getByText("6 pts")).toBeTruthy();
  click("Amigos");
  expect(screen.getByText(/Nenhum amigo compartilhou uma ficha/)).toBeTruthy();
  click("Outros jogadores");
  expect(screen.getByText("3 pts")).toBeTruthy();
  click("Zumbis");
  expect(screen.getByText(/Nenhum personagem com medição/)).toBeTruthy();
  cleanup();
});
test("a ficha diferencia minutos, abates sem método e dados corporais", () => {
  render(
    <Career
      uid="a"
      nick="Teste"
      card={false}
      share={() => {}}
      friends={[]}
      data={{
        shared: false,
        visitors: [],
        lives: [
          {
            character: "Teste",
            dead: false,
            hours: 0.5,
            kills: 2,
            regions: { "Mão esquerda": 93 },
            nutrition: { "Peso (kg)": 77.4 },
          },
        ],
      }}
    />,
  );
  expect(screen.getAllByText("30min 0s").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText("Combate"));
  expect(screen.queryByText("Sem método identificado")).toBeNull();
  fireEvent.click(screen.getByText("Saúde"));
  expect(screen.getByText("Mão esquerda")).toBeTruthy();
  fireEvent.click(screen.getByText("Nutrição"));
  expect(screen.getByText("77,4")).toBeTruthy();
  cleanup();
});
