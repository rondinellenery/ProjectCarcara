import { useState, useEffect } from "react";
export function Portrait({ storage }: { storage: string }) {
  const [url, set] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    try {
      set(localStorage.getItem(storage) || "");
    } catch {
      warn("Armazenamento indisponível.");
    }
  }, [storage]);
  async function upload(f?: File) {
    if (!f) return;
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 8000000)
        throw Error();
      const image = await createImageBitmap(f);
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 400;
      const w = Math.min(image.width, image.height * 0.8),
        h = w / 0.8;
      c.getContext("2d")!.drawImage(
        image,
        (image.width - w) / 2,
        (image.height - h) / 2,
        w,
        h,
        0,
        0,
        320,
        400,
      );
      image.close();
      const result = c.toDataURL("image/jpeg", 0.86);
      localStorage.setItem(storage, result);
      set(result);
      warn("");
    } catch {
      warn("Use JPG, PNG ou WebP de até 8 MB e permita armazenamento local.");
    }
  }
  return (
    <div className="cr-photo">
      {url && <img width={96} height={120} src={url} alt="Retrato escolhido pelo jogador" />}
      <div>
        <label>
          Escolher retrato
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
        </label>
        <small>Recorte central · só neste navegador</small>
        {url && (
          <button
            onClick={() => {
              localStorage.removeItem(storage);
              set("");
            }}
          >
            Remover retrato
          </button>
        )}
        {error}
      </div>
    </div>
  );
}
