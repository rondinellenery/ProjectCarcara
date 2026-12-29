import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Criar nova senha — Carcará do Sertão" },
      { name: "description", content: "Defina uma nova senha para a sua conta do Carcará do Sertão." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Criar nova senha — Carcará do Sertão" },
      { property: "og:description", content: "Defina uma nova senha para a sua conta do Carcará do Sertão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (fromLink && session)) setReady("yes");
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      setReady((r) => (r === "yes" ? r : s.session && fromLink ? "yes" : fromLink ? "checking" : "no"));
    });
    const timer = setTimeout(() => setReady((r) => (r === "checking" ? "no" : r)), 6000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8 || password.length > 72) return setError("A senha precisa ter entre 8 e 72 caracteres.");
    if (password !== confirmation) return setError("As senhas precisam ser iguais.");
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) { setError("Não foi possível salvar a nova senha. Peça um novo link e tente outra vez."); return; }
      toast.success("Senha atualizada.");
      void navigate({ to: "/conta" });
    } catch { setError("Não foi possível salvar. Confira sua conexão e tente novamente."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <p className="field-label text-ops">Posto de controle</p>
      <h1 className="mt-2 text-4xl font-bold">Nova senha</h1>
      <div className="panel mt-6 p-6">
        {ready === "checking" && <p className="text-muted-foreground">Verificando o link…</p>}
        {ready === "no" && (
          <div className="space-y-4">
            <p className="text-muted-foreground">Este link é inválido ou expirou. Peça um novo na tela de login.</p>
            <Button asChild>
              <Link to="/auth">Ir para o login</Link>
            </Button>
          </div>
        )}
        {ready === "yes" && (
          <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
            <div className="space-y-1">
              <Label htmlFor="new-password">Nova senha</Label>
              <Input id="new-password" maxLength={72} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="space-y-1"><Label htmlFor="confirm-password">Repetir nova senha</Label><Input id="confirm-password" type="password" autoComplete="new-password" maxLength={72} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Salvando…" : "Salvar nova senha"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
