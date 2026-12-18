/* MXN Science · home: tipografia revelada, entrada dos artigos e parallax leve.
   Sem dependências. Nada aqui atrasa o acesso ao conteúdo; com movimento reduzido, tudo fica estático. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* divide títulos em palavras para a revelação por máscara (preserva <em>) */
  function splitWords(el) {
    let n = 0;
    const walk = node => {
      [...node.childNodes].forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach(w => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(" ")); return; }
            const o = document.createElement("span"), i = document.createElement("span");
            o.className = "w"; i.textContent = w; i.style.setProperty("--i", n++);
            o.appendChild(i); frag.appendChild(o);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) walk(ch);
      });
    };
    walk(el);
  }

  const splits = document.querySelectorAll("[data-split]");
  if (!reduce) splits.forEach(splitWords);

  /* título da capa entra logo após o logo */
  const h1 = document.querySelector(".cover h1[data-split]");
  if (h1) { h1.style.setProperty("--d", "420ms"); requestAnimationFrame(() => requestAnimationFrame(() => h1.classList.add("in"))); }

  /* revelações ao rolar */
  const targets = [...splits].filter(el => el !== h1).concat([...document.querySelectorAll(".issue-item")]);
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { threshold: .15, rootMargin: "0px 0px -6% 0px" });
    targets.forEach(el => io.observe(el));
  } else targets.forEach(el => el.classList.add("in"));

  /* parallax leve: só imagens visíveis, só com rolagem */
  if (reduce) return;
  const items = [...document.querySelectorAll("[data-parallax]")].map(el => ({ el, k: parseFloat(el.dataset.parallax) || .05, on: false }));
  if (!items.length) return;
  const vis = new IntersectionObserver(es => es.forEach(en => { const it = items.find(x => x.el === en.target); if (it) it.on = en.isIntersecting; }), { rootMargin: "80px 0px" });
  items.forEach(it => vis.observe(it.el));
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    for (const it of items) {
      if (!it.on) continue;
      const r = it.el.parentElement.getBoundingClientRect();
      it.el.style.setProperty("--py", ((r.top + r.height / 2 - vh / 2) * it.k).toFixed(1) + "px");
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  update();
})();
