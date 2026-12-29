import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { store } from "@/lib/local";
import { FieldError, ListState } from "./shared";

const port = z.coerce.number().int().min(1, "Porta inválida").max(65535, "Porta inválida");
const schema = z.object({
  server_name: z.string().trim().min(1, "Informe o nome do servidor").max(60),
  build: z.string().trim().min(1, "Informe a versão").max(40),
  max_players: z.coerce.number().int().min(1, "Mínimo de 1 jogador").max(500),
  server_address: z.string().trim().max(120),
  public_join_password: z.string().max(128).refine((v) => !/[\x00-\x1f\x7f]/.test(v), "Senha inválida"),
  steam_port: port,
  udp_port: port,
  discord_url: z.string().trim().max(200).refine((v) => v === "" || /^https:\/\/(discord\.gg|discord\.com)\//.test(v), "Use um link https://discord.gg/… ou https://discord.com/…"),
  alert_active: z.boolean(),
  alert_message: z.string().trim().max(240),
});

type Form = { [K in keyof z.infer<typeof schema>]: K extends "alert_active" ? boolean : string };

export function SettingsTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error: err } = await store.from("server_settings").select("*").limit(1).single();
      if (err) throw err;
      return data;
    },
  });

  useEffect(() => {
    const s = settings.data;
    if (!s) return;
    setForm({
      server_name: s.server_name,
      build: s.build,
      max_players: String(s.max_players),
      server_address: s.server_address ?? "",
      public_join_password: s.public_join_password ?? "",
      steam_port: String(s.steam_port),
      udp_port: String(s.udp_port),
      discord_url: s.discord_url ?? "",
      alert_active: s.alert_active,
      alert_message: s.alert_message ?? "",
    });
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof schema>) => {
      const { error: err } = await store
        .from("server_settings")
        .update({ ...v, server_address: v.server_address || null, public_join_password: v.public_join_password || null, discord_url: v.discord_url || null, alert_message: v.alert_message || null })
        .eq("id", true);
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Configurações salvas.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["portal"] }),
      ]);
    },
    onError: () => toast.error("Não foi possível salvar as configurações."),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const parsed = schema.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Confira os campos.");
    if (parsed.data.alert_active && !parsed.data.alert_message) return setError("Escreva a mensagem do alerta antes de ativá-lo.");
    setError(null);
    save.mutate(parsed.data);
  };

  const text = (key: Exclude<keyof Form, "alert_active">, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`set-${key}`}>{label}</Label>
      <Input id={`set-${key}`} value={form?.[key] ?? ""} onChange={(e) => setForm((f) => (f ? { ...f, [key]: e.target.value } : f))} {...props} />
    </div>
  );

  return (
    <ListState loading={settings.isLoading || !form} error={settings.isError} empty={false} retry={() => void settings.refetch()}>
      <form onSubmit={submit} className="panel space-y-6 p-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("server_name", "Nome do servidor")}
          {text("build", "Versão do jogo")}
          {text("max_players", "Capacidade (jogadores)", { type: "number", min: 1, max: 500 })}
          {text("server_address", "Endereço IP público ou domínio", { placeholder: "Ainda não divulgado" })}
          {text("steam_port", "Porta de conexão", { type: "number" })}
          {text("udp_port", "Porta UDP", { type: "number" })}
          <div className="space-y-1 sm:col-span-2">
            {text("public_join_password", "Senha pública de entrada no servidor", { maxLength: 128, autoComplete: "off", placeholder: "Deixe em branco para não divulgar" })}
            <p className="text-sm text-muted-foreground">Esta senha será visível a qualquer visitante no guia Jogar agora. Use somente a senha compartilhada dos jogadores, nunca uma senha de administrador, Steam ou Google. Alterar este campo não altera a senha no jogo.</p>
          </div>
          <div className="sm:col-span-2">{text("discord_url", "Link de convite do Discord", { placeholder: "https://discord.gg/…" })}</div>
        </div>
        <p className="text-sm text-muted-foreground">
        </p>
        <div className="space-y-3 border-t border-border pt-6">
          <div className="flex items-center gap-3">
            <Switch id="set-alert" checked={form?.alert_active ?? false} onCheckedChange={(c) => setForm((f) => (f ? { ...f, alert_active: c } : f))} />
            <Label htmlFor="set-alert">Mostrar alerta global de emergência em todas as páginas</Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="set-alert-message">Mensagem do alerta</Label>
            <Textarea id="set-alert-message" maxLength={240} value={form?.alert_message ?? ""} onChange={(e) => setForm((f) => (f ? { ...f, alert_message: e.target.value } : f))} />
          </div>
        </div>
        <FieldError message={error} />
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Salvando…" : "Salvar configurações"}
        </Button>
      </form>
    </ListState>
  );
}
