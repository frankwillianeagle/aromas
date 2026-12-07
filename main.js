/* ===== Boutique de Aromas Jaraguá do Sul · Página da unidade ===== */

// WhatsApp da unidade (só números, com DDI 55)
const WHATSAPP = "5547997482053";

// Horário de funcionamento (0 = domingo ... 6 = sábado), em horas decimais
const HORARIO = {
  1: [9, 19], 2: [9, 19], 3: [9, 19], 4: [9, 19], 5: [9, 19],
  6: [9, 12.5],
};

// Catálogo de Natal (sem preço e sem link externo: o toque abre o WhatsApp da loja)
const CATALOGO = [
  { name: "Kit Amor Perfeito Intense", img: "kit-amor-perfeito.jpg", cats: ["casa", "corpo"] },
  { name: "Kit Bonjour Paris", img: "kit-bonjour-paris.jpg", cats: ["corpo"] },
  { name: "Kit Pele Perfumada", img: "kit-pele-perfumada.jpg", cats: ["corpo"] },
  { name: "Kit Novità Chá Branco com Romã", img: "kit-novita.jpg", cats: ["casa"] },
  { name: "Kit Jasmim e Amêndoas Doces", img: "kit-jasmim.jpg", cats: ["corpo"] },
  { name: "Kit Dubai Dreams", img: "kit-dubai-dreams.jpg", cats: ["corpo"] },
  { name: "Kit New York Vibes", img: "kit-new-york.jpg", cats: ["corpo"] },
  { name: "Kit Bamboo Relax", img: "kit-bamboo-relax.jpg", cats: ["casa"] },
  { name: "Kit Ritual de Banho", img: "kit-ritual-de-banho.jpg", cats: ["corpo"] },
  { name: "Kit Natal Desejos", img: "kit-desejos.png", cats: ["casa"] },
];

// Abas "Nossa essência"
const ESSENCIA = [
  ["leve", "Invisível aos olhos, mas presente em cada aroma que nos faz revisitar memórias vivas e, ao mesmo tempo, criar novas memórias para um dia lembrar."],
  ["inspiradora", "Perfumamos vidas de forma singular. Traduzimos personalidades e criamos identidades através da maravilhosa diversidade dos aromas."],
  ["elegante", "Cada detalhe importa e faz a diferença. Acreditamos que ser chique é ser autêntico e fazer escolhas que criem nosso próprio estilo."],
  ["acolhedora", "Somos uma casa sempre pronta para receber e abraçar pessoas queridas. Perfumada e arrumada com carinho para despertar e compartilhar emoções."],
  ["surpreendente", "Somos intensos, entusiasmados e contemporâneos. Por isso estamos sempre criando algo novo que torne cada momento muito especial."],
];

(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const waLink = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

  /* ---------- Catálogo de Natal (precisa existir antes de ligar o WhatsApp) ---------- */
  const rail = $(".js-rail");
  rail.innerHTML = CATALOGO.map((p) => `
    <button class="product js-wa" type="button" data-cats="${p.cats.join(" ")}"
      data-msg="Olá! Vi o ${p.name} na página da loja e gostaria de saber mais.">
      <div class="product__img"><img src="assets/${p.img}" alt="${p.name}" loading="lazy" draggable="false"></div>
      <h3>${p.name}</h3>
      <span>Coleção de Natal</span>
      <em class="product__see">Quero este →</em>
    </button>`).join("");

  /* ---------- WhatsApp: único destino de contato da página ---------- */
  $$(".js-wa").forEach((el) => el.addEventListener("click", (e) => {
    e.preventDefault();
    if (el.closest(".js-rail") && dragMoved) return; // foi arraste, não toque
    if (window.fbq) fbq("track", "Contact", { content_name: el.dataset.msg });
    if (window.dataLayer) dataLayer.push({ event: "whatsapp_click", mensagem: el.dataset.msg });
    burst(e.clientX, e.clientY);
    window.open(waLink(el.dataset.msg), "_blank", "noopener");
  }));

  /* ---------- Navegação ---------- */
  const nav = $(".nav");
  const onScroll = () => {
    nav.classList.toggle("is-scrolled", scrollY > 10);
    $(".wa-float").classList.toggle("is-on", scrollY > 500);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const links = $$(".nav__links a");
  const secIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => { const s = $(a.getAttribute("href")); if (s) secIO.observe(s); });

  $$(".js-scroll, .nav__links a").forEach((a) => a.addEventListener("click", (e) => {
    const t = $(a.getAttribute("href"));
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }));

  /* ---------- Aberto agora? (horário de Brasília) ---------- */
  function agoraSP() {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "numeric", minute: "numeric", hour12: false })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return { dia: dias[p.weekday], hora: (+p.hour % 24) + +p.minute / 60 };
  }
  const fmt = (h) => `${Math.floor(h)}h${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, "0") : ""}`;
  function status() {
    const { dia, hora } = agoraSP();
    const hoje = HORARIO[dia];
    const aberto = hoje && hora >= hoje[0] && hora < hoje[1];
    let txt;
    if (aberto) txt = `Aberto agora · fecha às ${fmt(hoje[1])}`;
    else {
      let d = dia, abre = null;
      if (hoje && hora < hoje[0]) abre = `abre hoje às ${fmt(hoje[0])}`;
      for (let i = 1; !abre && i <= 7; i++) {
        d = (dia + i) % 7;
        if (HORARIO[d]) abre = `abre ${i === 1 ? "amanhã" : ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][d]} às ${fmt(HORARIO[d][0])}`;
      }
      txt = `Fechado · ${abre}`;
    }
    $(".js-open-text").textContent = aberto ? `Aberto agora · Centro de Jaraguá do Sul` : `Centro de Jaraguá do Sul · ${abre_curto(txt)}`;
    $(".js-open-dot").classList.toggle("is-closed", !aberto);
    const st = $(".js-status");
    st.textContent = txt;
    st.classList.toggle("is-closed", !aberto);
    $$(".js-hours li").forEach((li) => {
      const d = +li.dataset.d;
      li.classList.toggle("is-today", d === 1 ? dia >= 1 && dia <= 5 : d === dia);
    });
  }
  const abre_curto = (t) => t.split(" · ")[1];
  status();
  setInterval(status, 60000);

  /* ---------- Copiar endereço / número ---------- */
  $$(".js-copy").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch { /* sem permissão */ }
    const old = b.textContent;
    b.textContent = "Copiado!";
    b.classList.add("is-done");
    toast("Copiado ✨");
    setTimeout(() => { b.textContent = old; b.classList.remove("is-done"); }, 2000);
  }));

  /* ---------- Essência ---------- */
  const ess = $(".ess");
  let essI = 0, essTimer;
  function showEss(i) {
    essI = i;
    $$(".ess__tab").forEach((t, k) => t.classList.toggle("is-active", k === i));
    $$(".ess__dots i").forEach((d, k) => d.classList.toggle("is-on", k === i));
    ess.classList.add("is-swap");
    setTimeout(() => {
      $(".js-ess-word").textContent = ESSENCIA[i][0];
      $(".js-ess-text").textContent = ESSENCIA[i][1];
      ess.classList.remove("is-swap");
    }, reduce ? 0 : 300);
  }
  const autoEss = () => { clearInterval(essTimer); if (!reduce) essTimer = setInterval(() => showEss((essI + 1) % ESSENCIA.length), 5500); };
  $$(".ess__tab").forEach((t) => t.addEventListener("click", () => { showEss(+t.dataset.i); autoEss(); }));
  autoEss();

  /* ---------- Trilho do catálogo ---------- */
  const prev = $(".rail__btn--prev"), next = $(".rail__btn--next"), bar = $(".js-rail-bar");
  const step = () => { const c = rail.querySelector(".product:not(.is-hidden)"); return c ? c.offsetWidth + 18 : 300; };
  function railUI() {
    const max = rail.scrollWidth - rail.clientWidth;
    prev.disabled = rail.scrollLeft <= 4;
    next.disabled = rail.scrollLeft >= max - 4;
    const vis = rail.clientWidth / rail.scrollWidth;
    bar.style.width = Math.min(vis, 1) * 100 + "%";
    bar.style.marginLeft = (max > 0 ? (rail.scrollLeft / max) * (1 - vis) : 0) * 100 + "%";
  }
  prev.addEventListener("click", () => rail.scrollBy({ left: -step() }));
  next.addEventListener("click", () => rail.scrollBy({ left: step() }));
  rail.addEventListener("scroll", railUI, { passive: true });
  addEventListener("resize", railUI);
  railUI();

  let down = false, sx = 0, sl = 0, dragMoved = false;
  rail.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = true; dragMoved = false; sx = e.clientX; sl = rail.scrollLeft; });
  addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 5) { dragMoved = true; rail.classList.add("is-drag"); }
    rail.scrollLeft = sl - dx;
  });
  addEventListener("pointerup", () => { down = false; rail.classList.remove("is-drag"); setTimeout(() => (dragMoved = false), 0); });

  $$(".tab").forEach((tab) => tab.addEventListener("click", () => {
    $$(".tab").forEach((t) => t.classList.toggle("is-active", t === tab));
    const f = tab.dataset.filter;
    $$(".product", rail).forEach((c) => c.classList.toggle("is-hidden", f !== "all" && !c.dataset.cats.split(" ").includes(f)));
    rail.scrollLeft = 0;
    railUI();
  }));

  /* ---------- Revelar ao rolar ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const sib = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
      el.style.transitionDelay = `${Math.min(sib.indexOf(el), 6) * 80}ms`;
      el.classList.add("is-in");
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal").forEach((el) => io.observe(el));

  /* ---------- Contadores ---------- */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target, to = parseFloat(el.dataset.to), dec = +el.dataset.dec || 0, t0 = performance.now();
      const tick = (t) => {
        const p = Math.min((t - t0) / 1400, 1);
        el.textContent = (to * (1 - Math.pow(1 - p, 3))).toFixed(dec).replace(".", ",");
        if (p < 1) requestAnimationFrame(tick);
      };
      if (!reduce) requestAnimationFrame(tick);
      countIO.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$(".js-count").forEach((el) => countIO.observe(el));

  /* ---------- Inclinação 3D do hero ---------- */
  const tilt = $(".js-tilt");
  if (tilt && !reduce && matchMedia("(hover:hover)").matches) {
    const art = tilt.parentElement;
    art.addEventListener("mousemove", (e) => {
      const r = art.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    });
    art.addEventListener("mouseleave", () => (tilt.style.transform = ""));
  }

  /* ---------- Utilidades ---------- */
  let toastT;
  function toast(msg) {
    const t = $(".toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("is-on"), 2000);
  }
  function burst(x, y) {
    if (reduce || !x) return;
    const icons = ["✨", "⭐", "💛", "✨"];
    for (let i = 0; i < 10; i++) {
      const s = document.createElement("span");
      s.className = "burst";
      s.textContent = icons[i % icons.length];
      const ang = (Math.PI * 2 * i) / 10, dist = 50 + Math.random() * 40;
      s.style.left = x - 8 + "px";
      s.style.top = y - 8 + "px";
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      s.style.setProperty("--r", Math.random() * 360 + "deg");
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }

  $("#year").textContent = new Date().getFullYear();
})();
