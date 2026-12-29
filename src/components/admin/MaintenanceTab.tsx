import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { store } from "@/lib/local";
import { ConfirmDelete, FieldError, ListState, fmtDateTime, toLocalInput } from "./shared";

const KIND = { programada: "Programada", emergencial: "Emergencial" } as const;
const STATUS = { agendada: "Agendada", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada" } as const;

const schema = z.object({
  title: z.string().trim().min(3, "O título precisa ter pelo menos 3 caracteres").max(140),
  reason: z.string().trim().max(600),
  kind: z.enum(["programada", "emergencial"]),
  status: z.enum(["agendada", "em_andamento", "concluida", "cancelada"]),
  responsible: z.string().trim().max(80),
  starts_at: z.string().min(1, "Informe a data e o horário de início"),
  expected_return_at: z.string(),
});
type Draft = z.infer<typeof schema> & { id: string | null };
const EMPTY: Draft = { id: null, title: "", reason: "", kind: "programada", status: "agendada", responsible: "", starts_at: "", expected_return_at: "" };

export function MaintenanceTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["admin", "maintenances"],
    queryFn: async () => {
      const { data, error: err } = await store.from("maintenances").select("*").order("starts_at", { ascending: false }).limit(200);
      if (err) throw err;
      return data;
    },
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["portal"] })]);

  const save = useMutation({
    mutationFn: async ({ id, v }: { id: string | null; v: z.infer<typeof schema> }) => {
      const row = { ...v, starts_at: new Date(v.starts_at).toISOString(), expected_return_at: v.expected_return_at ? new Date(v.expected_return_at).toISOString() : null };
      const { error: err } = id ? await store.from("maintenances").update(row).eq("id", id) : await store.from("maintenances").insert(row);
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Manutenção salva.");
      setEditing(null);
      await refresh();
    },
    onError: () => toast.error("Não foi possível salvar a manutenção."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error: err } = await store.from("maintenances").delete().eq("id", id);
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Manutenção excluída.");
      await refresh();
    },
    onError: () => toast.error("Não foi possível excluir a manutenção."),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const parsed = schema.safeParse(editing);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Confira os campos.");
    if (parsed.data.expected_return_at && new Date(parsed.data.expected_return_at) <= new Date(parsed.data.starts_at))
      return setError("A previsão de retorno precisa ser depois do início.");
    setError(null);
    save.mutate({ id: editing.id, v: parsed.data });
  };

  return (
    <div className="space-y-4">
      <Button onClick={() => { setError(null); setEditing(EMPTY); }}>Registrar manutenção</Button>
      <p className="text-sm text-muted-foreground">O site avisa os visitantes quando faltarem 60, 30, 15, 5 e 1 minuto para o início de uma manutenção agendada.</p>
      <ListState loading={list.isLoading} error={list.isError} empty={list.data?.length === 0 && "Nenhuma manutenção registrada."} retry={() => void list.refetch()}>
        <ul className="panel divide-y divide-border">
          {list.data?.map((m) => (
            <li key={m.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="field-label">
                  {KIND[m.kind as keyof typeof KIND] ?? m.kind} · {STATUS[m.status as keyof typeof STATUS] ?? m.status} · {fmtDateTime(m.starts_at)}
                </p>
                <p className="truncate font-display text-lg uppercase">{m.title}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => { setError(null); setEditing({ id: m.id, title: m.title, reason: m.reason, kind: m.kind as Draft["kind"], status: m.status as Draft["status"], responsible: m.responsible, starts_at: toLocalInput(m.starts_at), expected_return_at: toLocalInput(m.expected_return_at) }); }}>
                  Editar
                </Button>
                <ConfirmDelete what={m.title} onConfirm={() => remove.mutate(m.id)} />
              </div>
            </li>
          ))}
        </ul>
      </ListState>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar manutenção" : "Registrar manutenção"}</DialogTitle>
            <DialogDescription>As datas usam o horário deste aparelho.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div className="space-y-1">
                <Label htmlFor="mt-title">Título</Label>
                <Input id="mt-title" maxLength={140} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="mt-reason">Motivo</Label>
                <Textarea id="mt-reason" rows={3} maxLength={600} value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="mt-kind">Tipo</Label>
                  <Select value={editing.kind} onValueChange={(v) => setEditing({ ...editing, kind: v as Draft["kind"] })}>
                    <SelectTrigger id="mt-kind"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(KIND).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mt-status">Situação</Label>
                  <Select value={editing.status} onValueChange={(v) => setEditing({ ...editing, status: v as Draft["status"] })}>
                    <SelectTrigger id="mt-status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mt-start">Início</Label>
                  <Input id="mt-start" type="datetime-local" value={editing.starts_at} onChange={(e) => setEditing({ ...editing, starts_at: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="mt-return">Previsão de retorno</Label>
                  <Input id="mt-return" type="datetime-local" value={editing.expected_return_at} onChange={(e) => setEditing({ ...editing, expected_return_at: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="mt-resp">Responsável</Label>
                <Input id="mt-resp" maxLength={80} value={editing.responsible} onChange={(e) => setEditing({ ...editing, responsible: e.target.value })} />
              </div>
              <FieldError message={error} />
              <DialogFooter>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar manutenção"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
