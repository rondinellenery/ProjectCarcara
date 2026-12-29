import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { store } from "@/lib/local";
import { CHECKLIST, CHECKLIST_STORAGE_KEY, mergeChecklist, normalizeChecklist } from "@/lib/content";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export function PreparationChecklist() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [visitor, setVisitor] = useState<string[]>([]);
  const [legacy, setLegacy] = useState<string[]>([]);
  useEffect(() => { try { setLegacy(normalizeChecklist(JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) ?? "[]"))); } catch { setLegacy([]); } }, []);
  const checklist = useQuery({ queryKey: ["preparation", user?.id], enabled: !!user, queryFn: async () => {
    const { data, error } = await store.from("profiles").select("preparation_checklist").eq("id", user!.id).single(); if (error) throw error; return normalizeChecklist(data.preparation_checklist);
  }});
  const save = useMutation({ mutationFn: async ({ items }: { items: string[]; imported?: boolean }) => {
    if (!user) throw new Error("Entre na conta");
    const { data, error } = await store.from("profiles").update({ preparation_checklist: normalizeChecklist(items) }).eq("id", user.id).select("id").single(); if (error || !data) throw error ?? new Error("Ficha não encontrada");
  }, onSuccess: async (_, v) => { qc.setQueryData(["preparation", user?.id], normalizeChecklist(v.items)); if (v.imported) { try { localStorage.removeItem(CHECKLIST_STORAGE_KEY); } catch { /* browser storage can be blocked */ } setLegacy([]); toast.success("Progresso importado para sua conta."); } }, onError: () => toast.error("Não foi possível salvar a checklist. Tente novamente.") });
  const done = user ? (checklist.data ?? []) : visitor;
  const blocked = loading || save.isPending || (!!user && !checklist.isSuccess);
  const toggle = (item: string) => { const next = done.includes(item) ? done.filter((x) => x !== item) : [...done, item]; if (user) save.mutate({ items: next }); else setVisitor(next); };
  return <div><h3 className="text-xl font-semibold">Checklist do primeiro dia</h3><p className="field-label mt-1">{done.length} de {CHECKLIST.length} concluídos · {user ? "salvo na sua conta" : "nesta sessão; entre para salvar na conta"}</p>
    {user && checklist.isLoading && <p role="status">Carregando seu progresso…</p>}
    {user && checklist.isError && <div><p role="alert">Não foi possível carregar seu progresso.</p><Button onClick={() => void checklist.refetch()}>Tentar carregar checklist</Button></div>}
    {legacy.length > 0 && <div className="my-3 border border-border p-3"><p className="text-sm">Há progresso antigo salvo neste aparelho.</p><Button variant="outline" disabled={user ? blocked : false} onClick={() => { if (user) save.mutate({ items: mergeChecklist(done, legacy), imported: true }); else setVisitor(mergeChecklist(visitor, legacy)); }}>{user ? "Importar progresso para minha conta" : "Usar progresso antigo nesta sessão"}</Button></div>}
    <ul className="mt-3 space-y-2">{CHECKLIST.map((item, i) => <li key={item} className="flex items-center gap-3"><Checkbox id={`check-${i}`} disabled={blocked} checked={done.includes(item)} onCheckedChange={() => toggle(item)} /><label htmlFor={`check-${i}`} className="cursor-pointer text-sm">{item}</label></li>)}</ul>
    {save.isPending && <p role="status" className="mt-2 text-sm">Salvando checklist…</p>}
  </div>;
}
