import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Acesso à conta — Carcará do Sertão" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <p className="field-label text-ops">Posto de controle</p>
      <h1 className="mt-2 text-4xl font-bold">Acesso à conta</h1>
      <div className="panel mt-6 space-y-4 p-6">
        <p className="text-muted-foreground">
          O portal utiliza a sua conta Google e não possui uma senha própria.
          Para recuperar o acesso à sua conta Google, utilize os recursos de recuperação do Google.
        </p>
        <Button asChild>
          <Link to="/auth">Voltar ao login</Link>
        </Button>
      </div>
    </div>
  );
}
