import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { current } from "@/lib/local";
import { GoogleButton } from "@/components/GoogleButton";
import hero from "@/assets/carcara-sertao.jpg";
export const Route = createFileRoute("/auth")({ component: Login, ssr: false });
const errors: Record<string, string> = {
  credencial: "Confira a credencial e o endereço de retorno no Google Cloud.",
  sessao: "Sua tentativa expirou. Inicie uma nova conexão.",
  cancelado: "Entrada cancelada. Você pode tentar de novo.",
  google: "Não foi possível confirmar seu e-mail no Google. Tente novamente.",
};
function Login() {
  const info = useQuery({ queryKey: ["account"], queryFn: current, retry: false });
  const error = errors[new URLSearchParams(location.search).get("erro") || ""];
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <section className="panel overflow-hidden">
        <div className="relative h-44">
          <img alt="" src={hero} className="absolute size-full object-cover object-[right_42%]" />
          <div className="absolute inset-0 bg-linear-to-t from-card via-transparent to-transparent" />
          <p className="field-label absolute bottom-4 left-6 text-alert">
            Carcará do Sertão · Acesso
          </p>
        </div>
        <div className="space-y-5 px-6 pb-7">
          <h1 className="font-display text-4xl font-bold uppercase">Área do sobrevivente</h1>
          {error && (
            <p role="alert" className="text-alert">
              {error}
            </p>
          )}
          {info.isPending ? (
            <p>Conferindo acesso…</p>
          ) : info.isError ? (
            <p>Abra o portal em http://127.0.0.1:8080 pelo iniciador local.</p>
          ) : info.data?.user ? (
            <Link className="block text-ops underline" to="/meu-jogo">
              Abrir área do sobrevivente
            </Link>
          ) : (
            <>
              <p>
                Escolha sua conta Google. No primeiro acesso, criamos sua ficha automaticamente.
              </p>
              {info.data?.configured ? (
                <form method="post" action="/api/conta/google">
                  <GoogleButton />
                </form>
              ) : (
                <div className="border border-alert/40 p-4 text-sm" role="status">
                  Login em configuração. No PC do servidor, abra CONFIGURAR-GOOGLE.cmd e selecione o
                  JSON do cliente web. Depois atualize esta página.
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                Pode usar o e-mail que você usa na Steam. Na Área do Sobrevivente, vincule a Steam para
                localizar o personagem.
              </p>
              <div className="flex gap-5 text-xs underline">
                <Link to="/privacidade">Privacidade</Link>
                <Link to="/termos">Termos de uso</Link>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
