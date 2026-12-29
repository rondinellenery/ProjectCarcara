import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useSuspenseQuery: () => ({
    data: {
      settings: {
        server_name: "Carcará",
        server_address: "servidor.example.test",
        steam_port: 52500,
        build: "Build 42",
        discord_url: null,
      },
      content: [],
    },
  }),
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/PreparationChecklist", () => ({
  PreparationChecklist: () => <p>Checklist do primeiro dia</p>,
}));
import { Route } from "@/routes/jogar";
const Page = Route.options.component!;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/");
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("Tutorial de conexão", () => {
  it("ensina os cinco passos e conserva o progresso neste navegador", async () => {
    const view = render(<Page />);
    expect(screen.getByRole("heading", { name: "Instalar o jogo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Concluir e avançar" }));
    expect(screen.getByRole("heading", { name: "Conferir a versão" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Concluir e avançar" }));
    expect(screen.getByRole("heading", { name: "Adicionar o servidor" })).toBeInTheDocument();
    expect(screen.getAllByText("servidor.example.test")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Concluir e avançar" }));
    expect(screen.getByText("Senha do servidor / Server Password")).toBeInTheDocument();
    expect(screen.getByText("Senha da conta / Account Password")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Concluir e avançar" }));
    expect(screen.getByRole("link", { name: "Minha área do sobrevivente" })).toHaveAttribute(
      "href",
      "/meu-jogo",
    );
    fireEvent.click(screen.getByRole("button", { name: "Concluir tutorial" }));
    expect(screen.getByRole("progressbar", { name: "Etapas concluídas" })).toHaveAttribute(
      "aria-valuenow",
      "5",
    );
    view.unmount();
    render(<Page />);
    await waitFor(() =>
      expect(screen.getByRole("progressbar", { name: "Etapas concluídas" })).toHaveAttribute(
        "aria-valuenow",
        "5",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reiniciar tutorial" }));
    expect(screen.getByRole("progressbar", { name: "Etapas concluídas" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });
  it("permite pular para conexão e copiar a configuração fornecida pelo portal", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Já tenho o jogo" }));
    fireEvent.click(screen.getByRole("button", { name: "Copiar IP ou endereço" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("servidor.example.test"));
    fireEvent.click(screen.getByRole("button", { name: "Copiar Porta" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("52500"));
    expect(screen.getByRole("progressbar", { name: "Etapas concluídas" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });
});
