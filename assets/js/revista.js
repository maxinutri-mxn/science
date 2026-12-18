/* MXN Science · Revista Digital
   Leitor próprio, sem dependências: páginas pré-renderizadas a partir do PDF original
   (assets/revista/<edição>/{t,m,z}), virada de página em CSS 3D, leitura contínua, zoom em alta,
   índice, miniaturas, tela cheia e memória local da última página lida. */
(() => {
  "use strict";
  const ED = JSON.parse(document.getElementById("edicao").textContent);
  const R = document.getElementById("leitor");
  if (!R || !ED) return;

  const N = ED.paginas, RATIO = ED.proporcao || .7069;
  const KEY = "mxn-revista:" + ED.id;
  const RM = matchMedia("(prefers-reduced-motion: reduce)");
  const src = (size, p) => `${ED.dir}/${size}/${String(p).padStart(3, "0")}.jpg`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = s => R.querySelector(s), $$ = s => [...R.querySelectorAll(s)];
  const store = { get(k) { try { return localStorage.getItem(KEY + k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(KEY + k, v); } catch (e) {} } };

  R.style.setProperty("--ratio", RATIO);
  const stage = $(".rd-stage"), book = $(".book"), slotL = $(".slot-l"), slotR = $(".slot-r");
  const input = $("#rd-page"), range = $(".rd-range"), status = $("#rd-status"), hint = $(".rd-hint");
  const scrollView = $(".rd-scroll");

  let single = false, page = 1, busy = false, queued = null, mode = "flip", pw = 300, ph = 424;
  const DUR = () => (RM.matches ? 0 : 780);

  /* ---------- páginas e pares ---------- */
  function spreadOf(p) {
    p = clamp(p, 1, N);
    if (p === 1) return { l: null, r: 1 };
    const l = p % 2 === 0 ? p : p - 1;
    return { l, r: l + 1 <= N ? l + 1 : null };
  }
  const first = s => s.l || s.r;
  const norm = p => (single ? clamp(p, 1, N) : first(spreadOf(p)));
  function visible(p = page) { if (single) return [p]; const s = spreadOf(p); return [s.l, s.r].filter(Boolean); }
  function nextOf(p) { if (single) return p < N ? p + 1 : null; const s = spreadOf(p), last = s.r || s.l; return last < N ? norm(last + 1) : null; }
  function prevOf(p) { if (single) return p > 1 ? p - 1 : null; const s = spreadOf(p), f = s.l || s.r; return f > 1 ? norm(f - 1) : null; }

  /* ---------- elementos de página (carregamento progressivo) ---------- */
  /* áreas clicáveis sobre a página (ED.links: pagina, href, rotulo, area [x, y, largura, altura] em frações) */
  function addLinks(el, p) {
    (ED.links || []).filter(l => l.pagina === p).forEach(l => {
      const a = document.createElement("a"), [x, y, w, h] = l.area.map(v => v * 100 + "%");
      a.className = "rd-link"; a.href = l.href; a.draggable = false; a.title = l.rotulo; a.setAttribute("aria-label", l.rotulo);
      Object.assign(a.style, { left: x, top: y, width: w, height: h });
      el.appendChild(a);
    });
  }
  function pageEl(p) {
    const d = document.createElement("div");
    if (!p) { d.className = "page empty"; return d; }
    d.className = "page"; d.dataset.p = p;
    d.style.backgroundImage = `url("${src("t", p)}")`;
    const img = new Image(); img.alt = `Página ${p} de ${N}`; img.decoding = "async"; img.draggable = false;
    img.onload = () => img.classList.add("ok"); img.src = src("m", p);
    if (img.complete) img.classList.add("ok");
    d.appendChild(img); addLinks(d, p); return d;
  }
  function face(p, cls) {
    const f = document.createElement("div"); f.className = "face " + cls;
    if (p) { f.style.backgroundImage = `url("${src("t", p)}")`; const img = new Image(); img.alt = ""; img.src = src("m", p); f.appendChild(img); }
    const sh = document.createElement("div"); sh.className = "shade"; f.appendChild(sh); return f;
  }
  const put = (slot, p) => { slot.replaceChildren(pageEl(p)); };
  const preloaded = new Set();
  function preload(p) {
    const around = [];
    let a = p, b = p;
    for (let i = 0; i < 3; i++) { a = a && nextOf(a); if (a) around.push(...visible(a)); }
    for (let i = 0; i < 1; i++) { b = b && prevOf(b); if (b) around.push(...visible(b)); }
    around.forEach(q => { if (!preloaded.has(q)) { preloaded.add(q); const im = new Image(); im.src = src("m", q); } });
  }

  /* ---------- medidas ---------- */
  function layout() {
    const w = stage.clientWidth || R.clientWidth, h = stage.clientHeight;
    const wasSingle = single;
    single = R.clientWidth < 760;
    const availH = Math.max(200, h - 44), availW = Math.max(200, w - (single ? 24 : 150));
    if (single) { ph = Math.min(availH, availW / RATIO); }
    else { ph = Math.min(availH, availW / 2 / RATIO); }
    pw = Math.round(ph * RATIO); ph = Math.round(ph);
    R.style.setProperty("--pw", pw + "px"); R.style.setProperty("--ph", ph + "px");
    book.classList.toggle("single", single);
    if (wasSingle !== single) page = norm(page);
    drawStatic();
  }
  function shiftFor(p) {
    if (single) return 0;
    const s = spreadOf(p);
    return !s.l ? -pw / 2 : !s.r ? pw / 2 : 0;
  }
  function setShift(p) {
    book.style.setProperty("--shift", shiftFor(p) + "px");
    const s = spreadOf(p);
    book.classList.toggle("cover-only", !single && !s.l);
    book.classList.toggle("back-only", !single && !s.r);
  }
  function drawStatic() {
    if (single) { put(slotR, page); }
    else { const s = spreadOf(page); put(slotL, s.l); put(slotR, s.r); }
    setShift(page); updateUI();
  }

  /* ---------- virada de página ---------- */
  function go(target, opts = {}) {
    if (target == null) return;
    target = norm(target);
    if (target === page) return;
    if (busy) { queued = target; return; }
    hideResume(); hint && hint.classList.add("off");
    const dir = target > page ? 1 : -1, from = page;
    page = target;
    if (!DUR() || opts.instant) { drawStatic(); afterNav(); return; }
    busy = true;
    const leaf = document.createElement("div"), cast = document.createElement("div");
    let frames, done;
    if (single) {
      if (dir > 0) {
        put(slotR, target);
        leaf.className = "leaf fwd"; leaf.append(face(from, "a"), face(null, "b"));
        frames = [{ transform: "rotateY(0deg)", opacity: 1 }, { transform: "rotateY(-70deg)", opacity: 1, offset: .55 }, { transform: "rotateY(-110deg)", opacity: 0 }];
      } else {
        leaf.className = "leaf fwd"; leaf.append(face(target, "a"), face(null, "b"));
        frames = [{ transform: "rotateY(-110deg)", opacity: 0 }, { transform: "rotateY(-70deg)", opacity: 1, offset: .45 }, { transform: "rotateY(0deg)", opacity: 1 }];
      }
      cast.className = "cast on-r";
      done = () => put(slotR, target);
    } else {
      const a = spreadOf(from), b = spreadOf(target);
      if (dir > 0) {
        put(slotR, b.r);
        leaf.className = "leaf fwd"; leaf.append(face(a.r, "a"), face(b.l, "b"));
        frames = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-180deg)" }];
        cast.className = "cast on-r";
        done = () => put(slotL, b.l);
      } else {
        put(slotL, b.l);
        leaf.className = "leaf back"; leaf.append(face(a.l, "a"), face(b.r, "b"));
        frames = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }];
        cast.className = "cast on-l";
        done = () => put(slotR, b.r);
      }
    }
    book.append(cast, leaf);
    setShift(target); updateUI();
    const T = { duration: DUR(), easing: "cubic-bezier(.42,.06,.26,1)", fill: "both" };
    const anim = leaf.animate(frames, T);
    const [sa, sb] = leaf.querySelectorAll(".shade");
    sa.animate([{ opacity: 0 }, { opacity: .85, offset: .5 }, { opacity: .85 }], T);
    sb.animate([{ opacity: .85 }, { opacity: .85, offset: .5 }, { opacity: 0 }], T);
    cast.animate([{ opacity: 0 }, { opacity: .75, offset: .35 }, { opacity: 0, offset: .7 }, { opacity: 0 }], T);
    anim.onfinish = () => {
      done(); leaf.remove(); cast.remove(); busy = false; afterNav();
      if (queued != null) { const q = queued; queued = null; go(q); }
    };
  }
  const next = () => (mode === "flip" ? go(nextOf(page)) : scrollToPage(curScroll + 1));
  const prev = () => (mode === "flip" ? go(prevOf(page)) : scrollToPage(curScroll - 1));

  function afterNav() {
    preload(page);
    store.set("", String(currentPage()));
    history.replaceState(null, "", "#p=" + currentPage());
    const v = mode === "flip" ? visible() : [curScroll];
    status.textContent = v.length > 1 ? `Páginas ${v[0]} e ${v[1]} de ${N}` : `Página ${v[0]} de ${N}`;
  }
  const currentPage = () => (mode === "flip" ? page : curScroll);

  /* ---------- interface ---------- */
  function updateUI() {
    const v = mode === "flip" ? visible() : [curScroll];
    range.textContent = v.length > 1 ? `${v[0]}–${v[1]}` : `${v[0]}`;
    if (document.activeElement !== input) input.value = v[0];
    const atStart = v[0] <= 1, atEnd = v[v.length - 1] >= N;
    $$('[data-act="prev"], [data-act="first"]').forEach(b => { b.disabled = atStart; });
    $$('[data-act="next"], [data-act="last"]').forEach(b => { b.disabled = atEnd; });
    $$(".rd-thumbs li").forEach(li => li.classList.toggle("cur", v.includes(+li.dataset.p)));
    let curToc = null;
    $$(".rd-toc li").forEach(li => { if (+li.dataset.p <= v[v.length - 1]) curToc = li; li.classList.remove("cur"); });
    if (curToc) curToc.classList.add("cur");
  }

  $$('[data-act="next"]').forEach(b => b.addEventListener("click", next));
  $$('[data-act="prev"]').forEach(b => b.addEventListener("click", prev));
  $('[data-act="first"]').addEventListener("click", () => jump(1));
  $('[data-act="last"]').addEventListener("click", () => jump(N));
  function jump(p) { p = clamp(p, 1, N); if (mode === "flip") go(p); else scrollToPage(p); }

  $(".rd-goto").addEventListener("submit", e => { e.preventDefault(); const v = parseInt(input.value, 10); if (v) { jump(v); input.blur(); } });
  input.addEventListener("change", () => { const v = parseInt(input.value, 10); if (v) jump(v); });
  input.addEventListener("blur", () => updateUI());

  /* clique na página e gesto de deslizar */
  let pd = null;
  stage.addEventListener("pointerdown", e => { if (e.target.closest("button, a")) return; pd = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  stage.addEventListener("pointerup", e => {
    if (!pd) return; const dx = e.clientX - pd.x, dy = e.clientY - pd.y; const p0 = pd; pd = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { dx < 0 ? next() : prev(); return; }
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6 && performance.now() - p0.t < 500) {
      const pgEl = e.target.closest(".page"); if (!pgEl || pgEl.classList.contains("empty")) return;
      if (single) { const r = pgEl.getBoundingClientRect(); (e.clientX - r.left < r.width * .35) ? prev() : next(); }
      else pgEl.closest(".slot-l") ? prev() : next();
    }
  });
  stage.addEventListener("pointercancel", () => { pd = null; });

  /* teclado */
  document.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (!zoomEl.hidden) {
      if (e.key === "Escape") closeZoom();
      else if (e.key === "+" || e.key === "=") setZoom(zi + 1);
      else if (e.key === "-") setZoom(zi - 1);
      return;
    }
    if (e.key === "Escape") { closePanels(); return; }
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.target.closest && e.target.closest(".rd-panel")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { if (mode === "flip" || e.key === "ArrowRight") { e.preventDefault(); next(); } }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { if (mode === "flip" || e.key === "ArrowLeft") { e.preventDefault(); prev(); } }
    else if (e.key === "Home" && mode === "flip") { e.preventDefault(); jump(1); }
    else if (e.key === "End" && mode === "flip") { e.preventDefault(); jump(N); }
  });

  /* ---------- painéis: índice e miniaturas ---------- */
  const panels = { indice: $("#rd-indice"), miniaturas: $("#rd-miniaturas") };
  let opener = null;
  function openPanel(name, btn) {
    const el = panels[name], isOpen = !el.hidden;
    closePanels(false);
    if (isOpen) return;
    if (name === "miniaturas") buildThumbs();
    el.hidden = false; btn.setAttribute("aria-expanded", "true"); opener = btn;
    const cur = el.querySelector("li.cur button") || el.querySelector("button, a");
    if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: "nearest" }); }
  }
  function closePanels(restore = true) {
    Object.values(panels).forEach(p => { p.hidden = true; });
    $$("[data-panel]").forEach(b => b.setAttribute("aria-expanded", "false"));
    if (restore && opener) { opener.focus(); } opener = null;
  }
  $$("[data-panel]").forEach(b => b.addEventListener("click", () => openPanel(b.dataset.panel, b)));
  $$(".rd-panel [data-close]").forEach(b => b.addEventListener("click", () => closePanels()));
  const pick = p => { closePanels(false); jump(p); };

  (function buildIndex() {
    const hl = $(".rd-highlights");
    (ED.destaques || []).forEach(d => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; b.innerHTML = `<small></small><b></b><em>p. ${d.pagina}</em>`;
      b.querySelector("small").textContent = d.tag; b.querySelector("b").textContent = d.titulo;
      b.setAttribute("aria-label", `${d.tag}: ${d.titulo}. Ir para a página ${d.pagina}`);
      b.addEventListener("click", () => pick(d.pagina)); li.appendChild(b); hl.appendChild(li);
    });
    const toc = $(".rd-toc");
    (ED.indice || []).forEach(it => {
      const li = document.createElement("li"); li.dataset.p = it.pagina;
      const b = document.createElement("button"); b.type = "button";
      b.innerHTML = `<span class="n"></span><span><b></b>${it.sub ? '<span class="s"></span>' : ""}</span>`;
      b.querySelector(".n").textContent = String(it.pagina).padStart(2, "0");
      b.querySelector("b").textContent = it.titulo; if (it.sub) b.querySelector(".s").textContent = it.sub;
      b.setAttribute("aria-label", `${it.titulo}, página ${it.pagina}`);
      b.addEventListener("click", () => pick(it.pagina)); li.appendChild(b);
      if (it.slug) { const a = document.createElement("a"); a.href = `materias/${it.slug}.html`; a.textContent = "Ler na web"; a.setAttribute("aria-label", `Ler ${it.titulo} na web`); li.appendChild(a); }
      toc.appendChild(li);
    });
  })();

  let thumbsBuilt = false;
  function buildThumbs() {
    if (thumbsBuilt) return; thumbsBuilt = true;
    const ol = $(".rd-thumbs"), frag = document.createDocumentFragment();
    for (let p = 1; p <= N; p++) {
      const li = document.createElement("li"); li.dataset.p = p;
      li.innerHTML = `<button type="button" aria-label="Ir para a página ${p}"><img alt="" width="200" height="${Math.round(200 / RATIO)}" src="${src("t", p)}"><span>${p}</span></button>`;
      li.firstChild.addEventListener("click", () => pick(p));
      frag.appendChild(li);
    }
    ol.appendChild(frag); updateUI();
  }

  /* ---------- leitura contínua ---------- */
  let curScroll = 1, scrollBuilt = false, scrollIO = null, lockIO = 0;
  function buildScroll() {
    if (scrollBuilt) return; scrollBuilt = true;
    const frag = document.createDocumentFragment();
    for (let p = 1; p <= N; p++) {
      const f = document.createElement("figure"); f.dataset.p = p; f.id = "rd-p" + p;
      f.innerHTML = `<img alt="Página ${p} de ${N}" decoding="async" data-src="${src("m", p)}"><figcaption>${p}</figcaption>`;
      addLinks(f, p); frag.appendChild(f);
    }
    scrollView.appendChild(frag);
    const loader = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return; const img = en.target.querySelector("img");
      if (img.dataset.src) { img.onload = () => img.classList.add("ok"); img.src = img.dataset.src; delete img.dataset.src; }
      loader.unobserve(en.target);
    }), { root: scrollView, rootMargin: "1200px 0px" });
    const ratios = new Map();
    scrollIO = new IntersectionObserver(es => {
      es.forEach(en => ratios.set(+en.target.dataset.p, en.intersectionRatio));
      let best = curScroll, bv = 0; ratios.forEach((v, k) => { if (v > bv) { bv = v; best = k; } });
      if (performance.now() < lockIO) return;
      if (best !== curScroll) { curScroll = best; updateUI(); afterNav(); hideResume(); }
    }, { root: scrollView, threshold: [0, .25, .5, .75, 1] });
    scrollView.querySelectorAll("figure").forEach(f => { loader.observe(f); scrollIO.observe(f); });
  }
  function scrollToPage(p, smooth = true) {
    p = clamp(p, 1, N); const f = scrollView.querySelector("#rd-p" + p); if (!f) return;
    scrollView.scrollTo({ top: f.offsetTop - 8, behavior: smooth && !RM.matches ? "smooth" : "instant" });
    curScroll = p; lockIO = performance.now() + (smooth ? 1400 : 300); updateUI(); afterNav();
  }
  function setMode(m) {
    if (m === mode) return;
    const at = currentPage();
    mode = m; R.dataset.mode = m; store.set(":modo", m);
    $$("[data-mode-set]").forEach(b => b.setAttribute("aria-pressed", b.dataset.modeSet === m ? "true" : "false"));
    if (m === "scroll") { scrollView.hidden = false; buildScroll(); scrollToPage(at, false); }
    else { scrollView.hidden = true; page = norm(at); layout(); afterNav(); }
  }
  $$("[data-mode-set]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.modeSet)));

  /* ---------- zoom (imagens em alta resolução) ---------- */
  const zoomEl = $(".rd-zoom"), zView = $(".rd-zoom-view"), zCanvas = $(".rd-zoom-canvas"), zPct = $(".rd-zoom-pct"), zLabel = $(".rd-zoom-label");
  const LEVELS = [1, 1.5, 2, 3]; let zi = 0, zPages = [], zOpener = null;
  function openZoom() {
    zPages = mode === "flip" ? visible() : [curScroll];
    zCanvas.replaceChildren(...zPages.map(p => { const im = new Image(); im.alt = `Página ${p} de ${N}, ampliada`; im.src = src("z", p); im.draggable = false; im.style.backgroundImage = `url("${src("m", p)}")`; im.style.backgroundSize = "cover"; return im; }));
    zLabel.textContent = zPages.length > 1 ? `Páginas ${zPages[0]}–${zPages[1]}` : `Página ${zPages[0]}`;
    zOpener = document.activeElement; zoomEl.hidden = false; zi = 0; setZoom(zi); zView.focus();
  }
  function setZoom(i) {
    zi = clamp(i, 0, LEVELS.length - 1);
    const vw = zView.clientWidth - 32, vh = zView.clientHeight - 48;
    const base = Math.min(vw / zPages.length, vh * RATIO);
    const cx = (zView.scrollLeft + zView.clientWidth / 2) / (zView.scrollWidth || 1), cy = (zView.scrollTop + zView.clientHeight / 2) / (zView.scrollHeight || 1);
    zCanvas.querySelectorAll("img").forEach(im => { im.style.width = Math.round(base * LEVELS[zi]) + "px"; });
    zPct.textContent = Math.round(LEVELS[zi] * 100) + "%";
    zView.scrollLeft = cx * zView.scrollWidth - zView.clientWidth / 2; zView.scrollTop = cy * zView.scrollHeight - zView.clientHeight / 2;
    $$("[data-z]").forEach(b => { b.disabled = (+b.dataset.z < 0 && zi === 0) || (+b.dataset.z > 0 && zi === LEVELS.length - 1); });
  }
  function closeZoom() { zoomEl.hidden = true; zCanvas.replaceChildren(); if (zOpener) zOpener.focus(); }
  $('[data-act="zoom"]').addEventListener("click", openZoom);
  $$("[data-z]").forEach(b => b.addEventListener("click", () => setZoom(zi + +b.dataset.z)));
  $("[data-z-close]").addEventListener("click", closeZoom);
  zCanvas.addEventListener("dblclick", () => setZoom(zi === 0 ? 2 : 0));
  let pan = null;
  zView.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; pan = { x: e.clientX, y: e.clientY, l: zView.scrollLeft, t: zView.scrollTop }; zView.setPointerCapture(e.pointerId); });
  zView.addEventListener("pointermove", e => { if (!pan) return; zView.scrollLeft = pan.l - (e.clientX - pan.x); zView.scrollTop = pan.t - (e.clientY - pan.y); });
  zView.addEventListener("pointerup", () => { pan = null; });
  zView.addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); setZoom(zi + (e.deltaY < 0 ? 1 : -1)); } }, { passive: false });

  /* ---------- tela cheia ---------- */
  const fsBtn = $('[data-act="fullscreen"]');
  const fsOK = !!(R.requestFullscreen || R.webkitRequestFullscreen);
  if (!fsOK) fsBtn.hidden = true;
  fsBtn.addEventListener("click", () => {
    const on = document.fullscreenElement || document.webkitFullscreenElement;
    if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (R.requestFullscreen || R.webkitRequestFullscreen).call(R);
  });
  ["fullscreenchange", "webkitfullscreenchange"].forEach(ev => document.addEventListener(ev, () => {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    fsBtn.setAttribute("aria-pressed", on ? "true" : "false"); fsBtn.setAttribute("aria-label", on ? "Sair da tela cheia" : "Tela cheia");
  }));

  /* ---------- download (só se autorizado na configuração da edição) ---------- */
  const dl = $("[data-download]");
  if (ED.downloadDisponivel && ED.pdf) { dl.href = ED.pdf; dl.hidden = false; }

  /* ---------- retomar leitura ---------- */
  const resume = $(".rd-resume");
  function hideResume() { if (!resume.hidden) resume.hidden = true; }
  $("[data-resume-close]").addEventListener("click", hideResume);

  /* ---------- início ---------- */
  new ResizeObserver(() => { if (!busy && mode === "flip") layout(); }).observe(stage);
  const hp = /#p=(\d+)/.exec(location.hash);
  const saved = parseInt(store.get("") || "0", 10);
  layout();
  if (hp) { const p = clamp(+hp[1], 1, N); go(p, { instant: true }); }
  if (store.get(":modo") === "scroll") setMode("scroll");
  if (!hp && saved > 1 && saved <= N) {
    resume.querySelector("b").textContent = saved; resume.hidden = false;
    $("[data-resume]").addEventListener("click", () => { hideResume(); jump(saved); });
  }
  preload(page); updateUI();
  if (store.get(":dica")) hint && hint.classList.add("off"); else store.set(":dica", "1");
})();
