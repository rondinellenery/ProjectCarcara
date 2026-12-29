import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { store } from "@/lib/local";
import type { Tables } from "@/lib/schema";
import { contentSchema } from "@/lib/content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ListState, FieldError, ConfirmDelete } from "./shared";
import { ImageField } from "./ImageField";

type Draft = Tables<"content_drafts">;
export function ContentTab({ kind }: { kind: "regra" | "tutorial" }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["admin", "content", kind], queryFn: async () => {
    const [drafts, published] = await Promise.all([
      store.from("content_drafts").select("*").eq("kind", kind).order("sort_order").order("id"),
      store.from("portal_content").select("id,updated_at").eq("kind", kind),
    ]);
    if (drafts.error || published.error) throw drafts.error ?? published.error;
    return { drafts: drafts.data ?? [], published: published.data ?? [] };
  }});
  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["admin", "content"] }), qc.invalidateQueries({ queryKey: ["portal"] })]); };
  const save = useMutation({ mutationFn: async (draft: Draft) => {
    const values = contentSchema.parse(draft);
    const { error: err } = await store.from("content_drafts").upsert({ id: draft.id, kind, step: draft.step, ...values });
    if (err) throw err;
  }, onSuccess: async () => { setEditing(null); toast.success("Rascunho salvo. A versão pública não foi alterada."); await refresh(); }, onError: () => toast.error("Não foi possível salvar o rascunho.") });
  const publish = useMutation({ mutationFn: async ({ id, visible }: { id: string; visible: boolean }) => {
    const { error: err } = await store.rpc("publish_content", { draft_id: id, make_public: visible }); if (err) throw err;
  }, onSuccess: async (_, v) => { toast.success(v.visible ? "Conteúdo publicado." : "Conteúdo retirado da página pública."); await refresh(); }, onError: () => toast.error("Não foi possível alterar a publicação.") });
  const remove = useMutation({ mutationFn: async (id: string) => { const { error: err } = await store.from("content_drafts").delete().eq("id", id); if (err) throw err; }, onSuccess: refresh, onError: () => toast.error("Não foi possível excluir.") });
  const submit = (event: FormEvent) => { event.preventDefault(); if (!editing) return; const result = contentSchema.safeParse(editing); if (!result.success) { setError(result.error.issues[0]?.message ?? "Confira os campos"); return; } setError(null); save.mutate(editing); };
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Salve o rascunho, confira a prévia e só então publique. Alterações de regras devem ser aprovadas pelo proprietário e anunciadas nas notícias.</p>
    {kind === "regra" && <Button onClick={() => { setError(null); setPreview(false); setEditing({ id: crypto.randomUUID(), kind, step: null, title: "", body: "", sort_order: list.data?.drafts.length ?? 0, image_path: null, image_alt: "", updated_at: new Date().toISOString() }); }}>Adicionar seção de regras</Button>}
    <ListState loading={list.isLoading} error={list.isError} empty={list.data?.drafts.length === 0 && "Nenhum conteúdo cadastrado."} retry={() => void list.refetch()}>
      <ul className="panel divide-y divide-border">{list.data?.drafts.map((draft) => { const isPublished = list.data.published.some((p) => p.id === draft.id); return <li key={draft.id} className="space-y-3 p-4">
        <h2 className="text-xl">{draft.step !== null ? `Etapa ${draft.step + 1} — ` : ""}{draft.title}</h2><p className="field-label">{isPublished ? "Versão pública disponível · rascunho independente" : "Somente rascunho"}</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setError(null); setPreview(false); setEditing(draft); }}>Editar rascunho</Button><Button variant="secondary" onClick={() => { setError(null); setPreview(true); setEditing(draft); }}>Ver prévia</Button><Button disabled={publish.isPending} onClick={() => publish.mutate({ id: draft.id, visible: true })}>Publicar rascunho</Button>{isPublished && <Button variant="outline" disabled={publish.isPending} onClick={() => publish.mutate({ id: draft.id, visible: false })}>Retirar publicação</Button>}{kind === "regra" && <ConfirmDelete what={draft.title} onConfirm={() => remove.mutate(draft.id)} />}</div>
      </li>; })}</ul>
    </ListState>
    <Dialog open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>{preview ? "Prévia do rascunho" : "Editar rascunho"}</DialogTitle><DialogDescription>Salvar não publica. O texto é exibido com parágrafos, sem executar HTML.</DialogDescription></DialogHeader>{editing && (preview ? <section className="space-y-4"><h2 className="text-2xl">{editing.title}</h2><p className="whitespace-pre-wrap text-muted-foreground">{editing.body}</p><ImageField readOnly path={editing.image_path} alt={editing.image_alt} onChange={() => {}} /><Button onClick={() => setPreview(false)}>Voltar à edição</Button></section> : <form onSubmit={submit} className="space-y-4"><Label className="block">Título<Input value={editing.title} maxLength={120} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Label><Label className="block">Texto<Textarea value={editing.body} maxLength={12000} rows={10} onChange={(e) => setEditing({ ...editing, body: e.target.value })} /></Label><Label className="block">Ordem<Input type="number" min={0} max={9999} value={editing.sort_order} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} /></Label><ImageField path={editing.image_path} alt={editing.image_alt} onChange={(path, alt) => setEditing({ ...editing, image_path: path, image_alt: alt })} /><FieldError message={error} /><Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar rascunho"}</Button></form>)}</DialogContent></Dialog>
  </div>;
}
