import { ImageField } from "./ImageField";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { store } from "@/lib/local";
import { ConfirmDelete, FieldError, ListState, fmtDateTime } from "./shared";

export const NEWS_CATEGORIES = ["Atualizações", "Novidades", "Regras", "Manutenções", "Eventos", "Promoções", "Urgente", "Tutoriais"] as const;

const schema = z.object({
  title: z.string().trim().min(3, "O título precisa ter pelo menos 3 caracteres").max(140),
  category: z.enum(NEWS_CATEGORIES),
  excerpt: z.string().trim().max(300, "O resumo tem no máximo 300 caracteres"),
  body: z.string().trim().min(1, "Escreva o texto da notícia").max(20000),
  image_path:z.string().nullable().optional(), image_alt:z.string().max(300).optional(), event_at:z.string().nullable().optional(),
  pinned: z.boolean(),
  published: z.boolean(),
});
type Draft = { image_path?:string|null; image_alt?:string; event_at?:string|null; id: string | null; title: string; category: string; excerpt: string; body: string; pinned: boolean; published: boolean; published_at: string | null };
const EMPTY: Draft = { id: null, title: "", category: "Novidades", excerpt: "", body: "", pinned: false, published: false, published_at: null };

function slugify(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return `${base || "comunicado"}-${Date.now().toString(36)}`;
}

export function NewsTab({ userId,events=false }: { userId: string;events?:boolean }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const news = useQuery({
    queryKey: ["admin", "news"],
    queryFn: async () => {
      const { data, error: err } = await store.from("news").select("id, title, category, excerpt, body, pinned, published, published_at, created_at").order("created_at", { ascending: false });
      if (err) throw err;
      return data;
    },
  });
  const posts=news.data?.filter(n=>(n.category==="Eventos")===events);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["portal"] }), queryClient.invalidateQueries({ queryKey: ["news"] })]);

  const save = useMutation({
    mutationFn: async ({ draft, values }: { draft: Draft; values: z.infer<typeof schema> }) => {
      const published_at = values.published ? (draft.published_at ?? new Date().toISOString()) : null;
      const { error: err } = draft.id
        ? await store.from("news").update({ ...values, published_at }).eq("id", draft.id)
        : await store.from("news").insert({ ...values, published_at, slug: slugify(values.title), author_id: userId });
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Publicação salva.");
      setEditing(null);
      await refresh();
    },
    onError: () => toast.error("Não foi possível salvar a publicação."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error: err } = await store.from("news").delete().eq("id", id);
      if (err) throw err;
    },
    onSuccess: async () => {
      toast.success("Publicação excluída.");
      await refresh();
    },
    onError: () => toast.error("Não foi possível excluir a publicação."),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if(events&&editing.published&&!editing.event_at)return setError("Informe data e hora do evento.");
    const parsed = schema.safeParse(editing);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Confira os campos.");
    setError(null);
    save.mutate({ draft: editing, values: parsed.data });
  };

  return (
    <div className="space-y-4">
      <Button onClick={() => { setError(null); setEditing({...EMPTY,category:events?"Eventos":"Novidades"}); }}>{events?"Novo evento":"Nova notícia"}</Button>
      <ListState loading={news.isLoading} error={news.isError} empty={posts?.length === 0 && "Nenhuma publicação nesta seção."} retry={() => void news.refetch()}>
        <ul className="panel divide-y divide-border">
          {posts?.map((n) => (
            <li key={n.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="field-label">
                  {n.category} · {n.published ? "Publicada" : "Rascunho"}
                  {n.pinned ? " · Fixada" : ""} · {fmtDateTime(n.created_at)}
                </p>
                <p className="truncate font-display text-lg uppercase">{n.title}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => { setError(null); setEditing({ ...n,id: n.id, title: n.title, category: n.category, excerpt: n.excerpt, body: n.body, pinned: n.pinned, published: n.published, published_at: n.published_at }); }}>
                  Editar
                </Button>
                <ConfirmDelete what={n.title} onConfirm={() => remove.mutate(n.id)} />
              </div>
            </li>
          ))}
        </ul>
      </ListState>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar publicação" : events?"Novo evento":"Nova notícia"}</DialogTitle>
            <DialogDescription>Rascunhos só aparecem para a administração. As publicações aparecem na seção correspondente da página inicial.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div className="space-y-1">
                <Label htmlFor="news-title">Título</Label>
                <Input id="news-title" maxLength={140} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
              </div>
              {events?<label className="block">Data e horário de Fortaleza<Input type="datetime-local" value={editing.event_at||""} onChange={e=>setEditing({...editing,event_at:e.target.value||null})}/></label>:<div className="space-y-1">
                <Label htmlFor="news-category">Categoria</Label>
                <Select value={editing.category} onValueChange={(v) => setEditing({ ...editing, category: v })}>
                  <SelectTrigger id="news-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {NEWS_CATEGORIES.filter(c=>c!=="Eventos").map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>}
              <ImageField path={editing.image_path||null} alt={editing.image_alt||""} onChange={(image_path,image_alt)=>setEditing(prev=>prev?{...prev,image_path,image_alt}:null)}/>
              <div className="space-y-1">
                <Label htmlFor="news-excerpt">Resumo</Label>
                <Textarea id="news-excerpt" rows={2} maxLength={300} value={editing.excerpt} onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="news-body">Texto</Label>
                <Textarea id="news-body" rows={10} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={editing.published} onCheckedChange={(c) => setEditing({ ...editing, published: c })} /> Publicada
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={editing.pinned} onCheckedChange={(c) => setEditing({ ...editing, pinned: c })} /> Destacar na seção
                </label>
              </div>
              <FieldError message={error} />
              <DialogFooter>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : editing.published?"Salvar e publicar":"Salvar rascunho"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

