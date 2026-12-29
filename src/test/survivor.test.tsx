import { it, expect, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { Survivor, actorKey, events } from "@/components/Survivor";
const first = { username: "a", character: "A", dead: false },
  second = { username: "b", character: "B", dead: false };
it("separa observações de personagens diferentes e não repete estados", () => {
  const logs = events([
    { at: 40, players: [{ ...first, dead: true }, second] },
    { at: 30, players: [first, second] },
    { at: 20, players: [first] },
  ]);
  expect(logs).toHaveLength(3);
  expect(logs[0]?.what).toBe("Morte registrada");
});
it("filtra, associa uma nota, aceita pedido e mantém o diário antigo sem outro login", () => {
  const save = vi.fn(async () => true),
    social = vi.fn(async () => true);
  render(
    <Survivor
      email="test@example.invalid"
      uid="a"
      admin={false}
      profile={undefined}
      data={{
        players: [first, second],
        ending: "1234",
        journal: [{ at: 3, id: 1, body: "entrada geral" }],
      }}
      friends={[{ sender: "b", recipient: "a", accepted: false }]}
      cards={[first, second].map((p) => ({
        id: p.username,
        nick: p.username,
        stage: "",
        skill: "",
      }))}
      status={null}
      busy={false}
      loading={false}
      error={undefined}
      socialError={false}
      refresh={() => {}}
      save={save}
      social={social}
    />,
  );
  expect(document.querySelector('input[type="password"]')).toBeNull();
  fireEvent.click(screen.getByText("Aceitar"));
  expect(social).toHaveBeenCalledWith("accept", expect.objectContaining({ id: "b" }));
  fireEvent.click(document.querySelector(".sv-card")!);
  expect(screen.queryByText("entrada geral")).toBeNull();
  fireEvent.change(screen.getByLabelText("Texto da anotação"), { target: { value: "Saída" } });
  fireEvent.click(screen.getByText("Salvar nota"));
  expect(save).toHaveBeenCalledWith({ action: "add", actor: actorKey(first), note: "Saída" });
  fireEvent.click(screen.getByText("Todos"));
  expect(screen.getByText("entrada geral")).toBeTruthy();
  cleanup();
});
