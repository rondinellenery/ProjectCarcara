import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/jogadores")({
  beforeLoad: () => {
    throw redirect({ to: "/meu-jogo", replace: true, hash: "amigos" });
  },
});
