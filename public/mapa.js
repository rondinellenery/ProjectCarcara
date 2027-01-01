// One viewer for private sheets and immutable invitations. Third-party map loads only after a deliberate click.
if (!customElements.get("carcara-mapa"))
  customElements.define(
    "carcara-mapa",
    class extends HTMLElement {
      static observedAttributes = ["x", "y", "kind"];
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML = `
   <style>
    :host{display:block;margin:12px 0;color:#ecebd9;font:14px/1.5 system-ui}
    .shell{background:#141914;border:1px solid #525640}
    .shell:fullscreen{display:flex;flex-direction:column}
    .shell:fullscreen .view{flex:1}
    [hidden]{display:none!important}
    .detail{padding:10px;border-bottom:1px solid #525640}
    .detail p{padding:6px 0;font-size:13px}
    .detail a{background:#ffca55;color:#141914;margin:0 5px 5px 0}
    .detail input{box-sizing:border-box;width:100%;font:14px monospace;color:#fff;background:#121612;border:1px solid #65725a;padding:7px}
    .view{height:clamp(270px,45vh,490px);position:relative;overflow:hidden;touch-action:none;cursor:grab;user-select:none}
    .view:active{cursor:grabbing}
    img,i{position:absolute;pointer-events:none;max-width:none}
    i{box-sizing:border-box;transform:translate(-50%,-50%);border:3px dashed #ffe375;background:#ffc80033}
    i.pin{width:19px;height:19px;background:#f21b21;border:3px solid white;border-radius:50%;box-shadow:0 0 0 2px #601010,0 0 0 10px #ff21214d,0 3px 7px #000}
    output{position:absolute;bottom:10px;left:10px;padding:4px 10px;background:#111c;border-bottom:2px solid white;text-align:center}
    nav{display:flex;flex-wrap:wrap;gap:5px;padding:8px}
    button,a{background:#30382d;color:white;font:bold 14px system-ui;border:1px solid #65725a;border-radius:4px;padding:9px;cursor:pointer;min-width:40px}
    button:hover,a:hover{background:#46513c}
    p{margin:0;padding:8px 12px;color:#cfdbc0}
    a{display:inline-block;color:#ffda73;margin:8px 10px 0;text-decoration:none}
   </style>
   <div class="shell">
    <div class="detail">
      <a target="_blank" rel="noopener noreferrer">Abrir mapa detalhado B42 ↗</a>
      <button type="button" class="copy">Copiar link do mapa</button>
      <p class="explain"></p>
      <input hidden readonly aria-label="Link do mapa para copiar">
      <span role="status"></span>
    </div>
    <div class="view" tabindex="0" aria-label="Mapa do jogo. Use as setas para mover e mais ou menos para ampliar ou reduzir."><img alt="Mapa do servidor" draggable="false"><i hidden></i><output hidden></output></div>
   <nav><button type="button" aria-label="Aproximar">＋</button><button type="button" aria-label="Afastar">−</button><button type="button">Centralizar</button><button type="button">Mundo</button><button type="button">Tela cheia</button></nav>
   <p role="status">Carregando o mapa…</p>
   </div>`;
      }
      attributeChangedCallback() {
        this.refresh?.();
      }
      disconnectedCallback() {
        this.clean?.();
      }
      connectedCallback() {
        const root = this.shadowRoot,
          $ = (s) => root.querySelector(s),
          v = $(".view"),
          img = $("img"),
          pin = $("i"),
          bar = $("output"),
          status = $("p[role=status]"),
          shell = $(".shell");
        const keys = root.querySelectorAll("nav button"),
          base = this.getAttribute("base") || "/api/mapa-mundo";
        const ac = new AbortController(),
          { signal } = ac;
        let x,
          y,
          w,
          h,
          X,
          Y,
          cx,
          cy,
          k,
          min,
          ready = false,
          follow = true,
          timer;
        const clamp = (n, a, b) => Math.min(b, Math.max(n, a));
        function draw() {
          if (!ready || !v.clientWidth) return;
          const W = v.clientWidth,
            H = v.clientHeight;
          min = Math.min(W / w, H / h);
          k = clamp(k, min, Math.max(min, 8));
          cx = clamp(cx, x, x + w);
          cy = clamp(cy, y, y + h);
          Object.assign(img.style, {
            left: W / 2 + (x - cx) * k + "px",
            top: H / 2 + (y - cy) * k + "px",
            width: w * k + "px",
            height: h * k + "px",
          });
          const size = pin.className ? "" : k * 1000 + "px";
          Object.assign(pin.style, {
            left: W / 2 + (X - cx) * k + "px",
            top: H / 2 + (Y - cy) * k + "px",
            width: size,
            height: size,
          });
          const m =
            [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]
              .filter((n) => n * k <= 115)
              .pop() || 1;
          bar.textContent = m >= 1000 ? m / 1000 + " km" : m + " m";
          bar.style.width = k * m + "px";
          bar.style.paddingInline = "0";
        }
        function center(reset) {
          if (!ready) return;
          follow = true;
          cx = X;
          cy = Y;
          if (reset) k = Math.min(v.clientWidth, v.clientHeight) / (pin.className ? 200 : 1500);
          draw();
        }
        const link = $("a"),
          field = $("input"),
          notice = $("span[role=status]");
        $(".copy").onclick = async () => {
          const url = link.getAttribute("href");
          if (!url) return;
          try {
            await navigator.clipboard.writeText(url);
            if (link.href === url) notice.textContent = "Link do mapa copiado.";
          } catch {
            if (link.href !== url) return;
            field.value = url;
            field.hidden = false;
            field.select();
            notice.textContent = "Copie o endereço selecionado.";
          }
        };
        this.refresh = () => {
          const a = Number(this.getAttribute("x")),
            b = Number(this.getAttribute("y")),
            exact = this.getAttribute("kind") === "exact";
          const changed = exact !== !!pin.className;
          X = a + (exact ? 0.5 : 0);
          Y = b + (exact ? 0.5 : 0);
          pin.className = exact ? "pin" : "";
          const kind = this.getAttribute("kind");
          const valid =
            ["area", "exact", "meeting", "pending"].includes(kind) &&
            ["x", "y"].every((k) => this.hasAttribute(k) && /^\d+$/.test(this.getAttribute(k))) &&
            [a, b].every(
              (n) => Number.isSafeInteger(n) && n >= 0 && n < 151000 && (exact || n % 1000 === 500),
            );
          const approximate = kind === "pending" || kind === "area";
          const next = valid
            ? "https://projectzomboidmap.net/#" + a + "x" + b + (exact ? "x49" : "x12")
            : "";
          if (next !== link.getAttribute("href")) {
            notice.textContent = "";
            field.hidden = true;
            field.value = "";
          }
          $(".detail").hidden = !valid;
          link.textContent = exact
            ? "Abrir mapa B42 · posição registrada ↗"
            : kind === "meeting"
              ? "Abrir mapa B42 · encontro ↗"
              : "Abrir mapa B42 · região aproximada ↗";
          $(".copy").hidden = kind === "pending";
          $(".copy").textContent = exact ? "Copiar link da posição" : "Copiar link da área";
          if (valid) link.href = next;
          else link.removeAttribute("href");
          $(".explain").textContent =
            "O mapa abre em outra aba. O projectzomboidmap.net recebe " +
            (exact
              ? "a posição registrada (X " + a + ", Y " + b + ")."
              : approximate
                ? "apenas o centro da região de 1 km². A posição exata fica oculta."
                : "apenas o centro da área de encontro.");
          if (!ready) return;
          pin.hidden = X < x || Y < y || X >= x + w || Y >= y + h;
          status.textContent = pin.hidden
            ? "Esta localização fica fora do mapa instalado."
            : (exact
                ? "Ponto vermelho · última posição registrada."
                : this.getAttribute("kind") === "meeting"
                  ? "Área de encontro · 1 km²."
                  : "Área aproximada · 1 km².") +
              " Arraste para mover e use dois dedos ou a roda para ampliar.";
          if (follow || changed) center(changed || !k);
          else draw();
        };
        function zoom(f, dx = 0, dy = 0) {
          if (!ready) return;
          const next = clamp(k * f, min, Math.max(min, 8));
          cx += dx * (1 / k - 1 / next);
          cy += dy * (1 / k - 1 / next);
          k = next;
          if (dx || dy) follow = false;
          draw();
        }
        keys[0].onclick = () => zoom(1.6);
        keys[1].onclick = () => zoom(1 / 1.6);
        keys[2].onclick = () => center(true);
        keys[3].onclick = () => {
          if (ready) {
            follow = false;
            cx = x + w / 2;
            cy = y + h / 2;
            k = min;
            draw();
          }
        };
        keys[4].hidden = !document.fullscreenEnabled;
        keys[4].onclick = () =>
          (document.fullscreenElement
            ? document.exitFullscreen()
            : shell.requestFullscreen()
          ).catch(() => {
            status.textContent = "Tela cheia indisponível neste navegador.";
          });
        shell.onfullscreenchange = () =>
          (keys[4].textContent = document.fullscreenElement ? "Voltar" : "Tela cheia");
        v.onwheel = (e) => {
          if (!ready) return;
          e.preventDefault();
          const r = v.getBoundingClientRect();
          zoom(
            e.deltaY < 0 ? 1.25 : 0.8,
            e.clientX - r.left - r.width / 2,
            e.clientY - r.top - r.height / 2,
          );
        };
        v.onkeydown = (e) => {
          if (!ready) return;
          if (["+", "=", "-"].includes(e.key)) zoom(e.key === "-" ? 0.8 : 1.25);
          else if (e.key.startsWith("Arrow")) {
            follow = false;
            cx += ({ ArrowLeft: -50, ArrowRight: 50 }[e.key] || 0) / k;
            cy += ({ ArrowUp: -50, ArrowDown: 50 }[e.key] || 0) / k;
            draw();
          } else return;
          e.preventDefault();
        };
        const pointers = new Map();
        const gesture = () => {
          const [a, b = a] = pointers.values();
          return [
            (a.clientX + b.clientX) / 2,
            (a.clientY + b.clientY) / 2,
            Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
          ];
        };
        v.onpointerdown = (e) => {
          if (ready) {
            v.setPointerCapture(e.pointerId);
            pointers.set(e.pointerId, e);
          }
        };
        v.onlostpointercapture =
          v.onpointercancel =
          v.onpointerup =
            (e) => pointers.delete(e.pointerId);
        v.onpointermove = (e) => {
          if (!pointers.has(e.pointerId)) return;
          const [a, b, d] = gesture();
          pointers.set(e.pointerId, e);
          const [u, t, l] = gesture();
          follow = false;
          cx -= (u - a) / k;
          cy -= (t - b) / k;
          if (d && l) {
            const r = v.getBoundingClientRect();
            zoom(l / d, u - r.left - r.width / 2, t - r.top - r.height / 2);
          } else draw();
        };
        const observer = new ResizeObserver(draw);
        observer.observe(v);
        this.clean = () => {
          ac.abort();
          clearTimeout(timer);
          observer.disconnect();
          this.refresh = null;
        };
        this.refresh();
        const load = async () => {
          try {
            const r = await fetch(base + "/bounds", { signal, cache: "no-store" });
            if (!r.ok) throw Error();
            [x, y, w, h] = await r.json();
            if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) throw Error();
            img.src = base;
            await img.decode();
            if (signal.aborted) return;
            ready = true;
            bar.hidden = false;
            this.refresh();
          } catch {
            if (!signal.aborted) {
              status.textContent = "Mapa local indisponível. Tentando novamente em um minuto.";
              timer = setTimeout(load, 60000);
            }
          }
        };
        load();
      }
    },
  );
