/* MXN Science · interações do site */

/* ==========================================================
   CONFIGURAÇÃO DOS FORMULÁRIOS
   Cole aqui o endereço (URL) que recebe os dados de cada
   formulário: RD Station, HubSpot, Mailchimp, Google Apps
   Script, Formspree, etc. Os dados são enviados por POST
   (FormData).
   - cadastro: "Receba as próximas edições"
   - duvida:   "Tem uma dúvida? Manda pra gente"
   Enquanto "duvida" estiver vazio, o formulário abre o
   e-mail do leitor endereçado ao SAC. Enquanto "cadastro"
   estiver vazio, o formulário avisa que ainda não está ativo.
   ========================================================== */
const FORM_ENDPOINTS = {
  cadastro: "",
  duvida: ""
};
const SAC_EMAIL = "sac@maxinutri.com.br";

document.documentElement.classList.remove("no-js");

/* header: borda ao rolar + barra de leitura nas matérias */
const header = document.querySelector(".site-header");
const progress = document.querySelector(".progress");
const article = document.querySelector(".article");
function onScroll() {
  if (header) header.classList.toggle("scrolled", window.scrollY > 10);
  if (progress && article) {
    const r = article.getBoundingClientRect();
    const total = r.height - window.innerHeight * 0.6;
    const pct = Math.min(1, Math.max(0, -r.top / (total || 1)));
    progress.style.width = (pct * 100).toFixed(1) + "%";
  }
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* menu mobile */
const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    closeMega();
  }));
}

/* menu "Matérias" (painel no desktop, acordeão no celular) */
const megaBtn = document.querySelector(".mega-toggle");
const mega = document.getElementById("mega");
function closeMega() {
  if (!megaBtn) return;
  mega.classList.remove("open");
  megaBtn.setAttribute("aria-expanded", "false");
}
if (megaBtn && mega) {
  megaBtn.addEventListener("click", e => {
    e.stopPropagation();
    const open = mega.classList.toggle("open");
    megaBtn.setAttribute("aria-expanded", open);
  });
  document.addEventListener("click", e => {
    if (mega.classList.contains("open") && !mega.contains(e.target) && window.innerWidth > 960) closeMega();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && mega.classList.contains("open")) { closeMega(); megaBtn.focus(); }
  });
}

/* home: filtro de matérias por tema */
const libChips = document.querySelectorAll("[data-lib]");
if (libChips.length) {
  const groups = document.querySelectorAll("[data-group]");
  const lib = document.getElementById("materias");
  const setLib = (id, scroll) => {
    libChips.forEach(c => c.setAttribute("aria-pressed", c.dataset.lib === id));
    groups.forEach(g => { g.hidden = !(id === "all" || g.dataset.group === id); });
    const chip = document.querySelector(`[data-lib="${id}"]`);
    if (chip) { const row = chip.parentElement; row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" }); }
    // leva o leitor até o primeiro grupo visível, logo abaixo do filtro fixo
    const first = lib.querySelector("[data-group]:not([hidden])");
    if (first) {
      first.classList.remove("flash"); void first.offsetWidth; first.classList.add("flash");
      const filter = lib.querySelector(".lib-filter");
      const offset = (header ? header.offsetHeight : 0) + (filter ? filter.offsetHeight : 0) - 30;
      const y = first.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, y), behavior: scroll ? "smooth" : "auto" });
    }
  };
  libChips.forEach(c => c.addEventListener("click", () => {
    setLib(c.dataset.lib, true);
    history.replaceState(null, "", c.dataset.lib === "all" ? "#materias" : "#tema-" + c.dataset.lib);
  }));
  // links como index.html#tema-clinica abrem direto o tema
  const fromHash = () => {
    const m = location.hash.match(/^#tema-(.+)$/);
    if (m && document.querySelector(`[data-lib="${CSS.escape(m[1])}"]`)) setLib(m[1], false);
  };
  fromHash();
  window.addEventListener("hashchange", fromHash);
}

/* matéria: sumário aberto no desktop + destaque da seção atual */
const toc = document.querySelector(".toc details");
if (toc) {
  const mq = window.matchMedia("(min-width: 1101px)");
  const sync = () => { if (mq.matches) toc.open = true; };
  sync(); mq.addEventListener("change", sync);
  const links = [...toc.querySelectorAll("a")];
  links.forEach(a => a.addEventListener("click", () => { if (!mq.matches) toc.open = false; }));
  const heads = links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
  const mark = () => {
    let cur = heads[0];
    heads.forEach(h => { if (h.getBoundingClientRect().top < window.innerHeight * 0.3) cur = h; });
    links.forEach(a => a.classList.toggle("active", a.hash === "#" + cur.id));
  };
  window.addEventListener("scroll", mark, { passive: true });
  mark();
}

/* animação de entrada */
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));
} else {
  document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
}

/* filtro do Radar de Evidências */
const filterChips = document.querySelectorAll("[data-filter]");
if (filterChips.length) {
  const blocks = document.querySelectorAll("[data-theme]");
  filterChips.forEach(chip => chip.addEventListener("click", () => {
    const t = chip.dataset.filter;
    filterChips.forEach(c => c.setAttribute("aria-pressed", c === chip));
    const row = chip.parentElement;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
    blocks.forEach(b => { b.hidden = !(t === "all" || b.dataset.theme === t); });
    const first = document.querySelector("[data-theme]:not([hidden])");
    if (first && t !== "all") {
      const y = first.getBoundingClientRect().top + window.scrollY - 160;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }));
  // abre direto num tema: radar-de-evidencias.html#glp1
  const fromHash = () => {
    const hash = location.hash.replace("#", "");
    const target = hash && document.querySelector(`[data-filter="${CSS.escape(hash)}"]`);
    if (target) target.click();
  };
  fromHash();
  window.addEventListener("hashchange", fromHash);
}

/* compartilhar */
document.querySelectorAll("[data-copy]").forEach(btn => {
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      const msg = btn.parentElement.querySelector(".copied");
      if (msg) { msg.classList.add("show"); setTimeout(() => msg.classList.remove("show"), 2200); }
    } catch (e) { prompt("Copie o link:", location.href); }
  });
});
document.querySelectorAll("[data-share]").forEach(a => {
  const url = encodeURIComponent(location.href);
  const title = encodeURIComponent(document.title);
  const map = {
    whatsapp: `https://wa.me/?text=${title}%20${url}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    email: `mailto:?subject=${title}&body=${url}`
  };
  a.href = map[a.dataset.share] || "#";
});

/* formulários */
document.querySelectorAll("form[data-form]").forEach(form => {
  form.addEventListener("submit", async e => {
    e.preventDefault();
    form.classList.remove("error");
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const kind = form.dataset.form;
    const endpoint = FORM_ENDPOINTS[kind];
    const data = new FormData(form);
    data.append("origem", location.pathname);
    data.append("enviado_em", new Date().toISOString());

    if (!endpoint) {
      if (kind === "duvida") {
        const body = `Nome: ${data.get("nome") || ""}\nÁrea de atuação: ${data.get("area") || ""}\n\nPergunta:\n${data.get("pergunta") || ""}`;
        location.href = `mailto:${SAC_EMAIL}?subject=${encodeURIComponent("Pergunta para o Thermo Coffee com a Farmacêutica")}&body=${encodeURIComponent(body)}`;
        form.classList.add("sent");
        return;
      }
      console.warn("MXN Science: defina FORM_ENDPOINTS." + kind + " em assets/js/main.js para receber os cadastros.");
      const err = form.querySelector(".form-error");
      if (err) err.textContent = "O cadastro ainda não está ativo. Tente novamente em breve ou escreva para " + SAC_EMAIL + ".";
      form.classList.add("error");
      return;
    }

    const btn = form.querySelector("button[type=submit]");
    if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Enviando…"; }
    try {
      const res = await fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(res.status);
      form.classList.add("sent");
    } catch (err) {
      const box = form.querySelector(".form-error");
      if (box) box.textContent = "Não foi possível enviar agora. Tente novamente em instantes.";
      form.classList.add("error");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
    }
  });
});
