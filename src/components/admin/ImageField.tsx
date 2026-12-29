import { useEffect, useState } from "react";
import { toast } from "sonner";
import { store } from "@/lib/local";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ImageField({ path, alt, onChange, readOnly = false }: { readOnly?: boolean; path: string | null; alt: string; onChange: (path: string | null, alt: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setUrl(null);
    if (path) void store.storage.from("portal-images").createSignedUrl(path, 600).then(({ data }) => { if (current) setUrl(data?.signedUrl ?? null); });
    return () => { current = false; };
  }, [path]);
  const upload = async (file: File) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Use PNG, JPG ou WebP de até 5 MB."); return;
    }
    setBusy(true);
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const name = `images/${crypto.randomUUID()}.${extension}`;
    try {
      const { error } = await store.storage.from("portal-images").upload(name, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      onChange(name, alt);
      toast.success("Imagem enviada. Salve o conteúdo para utilizá-la.");
    } catch { toast.error("Não foi possível enviar a imagem."); }
    finally { setBusy(false); }
  };
  return <fieldset className="space-y-2 border border-border p-3">
    <legend className="field-label">Imagem autorizada</legend>
    {!readOnly && <><p className="text-xs text-muted-foreground">Envie somente imagens que você tem autorização para publicar. Rascunhos ficam privados.</p>
    <Label className="block">Enviar imagem (PNG, JPG ou WebP, até 5 MB)
      <Input className="mt-1" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ""; }} />
    </Label>
    {busy && <p role="status">Enviando imagem…</p>}</>}
    {url && <img src={url} alt={alt || "Prévia da imagem enviada"} width={640} height={360} className="aspect-video w-full object-contain" />}
    {path && !readOnly && <><Label className="block">Descrição da imagem<Input value={alt} maxLength={300} onChange={(e) => onChange(path, e.target.value)} /></Label><Button type="button" variant="outline" onClick={() => onChange(null, "")}>Retirar imagem do conteúdo</Button></>}
  </fieldset>;
}
