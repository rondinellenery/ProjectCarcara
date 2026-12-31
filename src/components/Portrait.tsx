import { useState, useEffect } from "react";
const change = "carcara:retrato";
function read(key: string) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}
export function HeroPortrait({
  storage,
  sex,
  name,
  demo,
}: {
  storage?: string;
  sex?: string;
  name: string | null;
  demo?: number;
}) {
  const [photo, setPhoto] = useState("");
  const [choice, setChoice] = useState("");
  useEffect(() => {
    if (!storage) return;
    const refresh = () => {
      const saved = read(storage);
      setPhoto(saved.startsWith("data:image/jpeg;base64,") ? saved : "");
      setChoice(read(storage + ":arte"));
    };
    refresh();
    window.addEventListener(change, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(change, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [storage]);
  const art = choice || sex;
  const index = demo ?? (art === "Feminino" ? 1 : art === "Masculino" ? 0 : -1);
  if (!photo && index < 0) return null;
  return (
    <>
      <span className="cr-cover" aria-hidden="true">
        {photo ? (
          <img src={photo} alt="" />
        ) : (
          <i
            style={{
              backgroundPosition:
                (index % 2) * 100 + "% " + Math.floor(index / 2) * 100 + "%",
            }}
          />
        )}
      </span>
      <label>
        {photo
          ? "Retrato de " + (name || "personagem")
          : "Ilustração do portal"}
      </label>
    </>
  );
}
export function Portrait({ storage }: { storage: string }) {
  const [choice, setChoice] = useState("");
  const [url, set] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    try {
      setChoice(read(storage + ":arte"));
      set(localStorage.getItem(storage) || "");
    } catch {
      warn("Armazenamento indisponível.");
    }
  }, [storage]);
  async function upload(f?: File) {
    if (!f) return;
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 8000000
      )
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
      window.dispatchEvent(new Event(change));
      set(result);
      warn("");
    } catch {
      warn("Use JPG, PNG ou WebP de até 8 MB e permita armazenamento local.");
    }
  }
  return (
    <div className="cr-photo">
      {url && (
        <img
          width={96}
          height={120}
          src={url}
          alt="Retrato escolhido pelo jogador"
        />
      )}
      <div>
        <label>
          Usar captura do jogo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
        </label>
        <small>
          JPG, PNG ou WebP até 8 MB · Recorte central · Só neste navegador
        </small>
        {!url && (
          <select
            aria-label="Ilustração na capa"
            value={choice}
            onChange={(e) => {
              const v = e.currentTarget.value;
              try {
                if (v) localStorage.setItem(storage + ":arte", v);
                else localStorage.removeItem(storage + ":arte");
                setChoice(v);
                warn("");
                window.dispatchEvent(new Event(change));
              } catch {
                warn("Armazenamento indisponível.");
              }
            }}
          >
            <option value="">Automático pelo jogo</option>
            <option value="Feminino">Ilustração feminina</option>
            <option value="Masculino">Ilustração masculina</option>
          </select>
        )}
        {url && (
          <button
            onClick={() => {
              localStorage.removeItem(storage);
              window.dispatchEvent(new Event(change));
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
