import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="field-label text-destructive">Falha na transmissão</p>
      <h1 className="mt-2 text-3xl font-bold">Não foi possível carregar esta página</h1>
      <p className="mt-3 text-muted-foreground">Os dados não chegaram. Tente de novo em instantes.</p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar novamente
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="field-label">Registro não localizado</p>
      <h1 className="mt-2 text-3xl font-bold">Nada por aqui</h1>
      <p className="mt-3 text-muted-foreground">O conteúdo que você procura não existe ou foi removido.</p>
      <Button asChild className="mt-6">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}

export function PageHeader({ code, title, children }: { code: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="border-b border-border bg-card/60">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p className="field-label text-ops">{code}</p>
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">{title}</h1>
        {children && <p className="mt-3 max-w-2xl text-muted-foreground">{children}</p>}
      </div>
    </header>
  );
}
