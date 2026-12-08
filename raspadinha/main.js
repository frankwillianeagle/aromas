/* ===== Raspadinha de Natal · Boutique de Aromas Jaraguá do Sul ===== */
(() => {
  const CFG = window.RASPADINHA || {};
  const PREMIO = "Spa das mãos";
  const KEY = "ba_raspadinha_natal_2026";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Estado salvo no aparelho (quem volta à página continua de onde parou)
  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { state = {}; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // UTMs da campanha (vão para a planilha)
  const params = new URLSearchParams(location.search);
  const UTM = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => (UTM[k] = params.get(k) || ""));

  /* ---------- Textos configuráveis ---------- */
  $$(".js-year").forEach((el) => (el.textContent = new Date().getFullYear()));
  if (CFG.VALIDADE) {
    $(".js-validade").textContent = `Válido até ${CFG.VALIDADE}`;
    $(".js-validade-rule").textContent = `Cupom válido até ${CFG.VALIDADE}. Não pode ser trocado por dinheiro.`;
  }
  $(".js-vip").href = CFG.GRUPO_VIP_URL || "#";

  /* ---------- Etapas ---------- */
  function goTo(n) {
    $$(".panel").forEach((p) => (p.hidden = +p.dataset.panel !== n));
    $$(".step").forEach((s) => {
      const k = +s.dataset.step;
      s.classList.toggle("is-active", k === n);
      s.classList.toggle("is-done", k < n);
    });
    const firstName = (state.nome || "você").split(" ")[0];
    $$(".js-first-name").forEach((el) => (el.textContent = firstName));
    if (n === 2) setupScratch();
    if (n === 3) fillCoupon();
    if (n > 1) $(".steps").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  /* ---------- Formulário ---------- */
  const form = $(".js-form");
  const phone = form.whatsapp;
  phone.addEventListener("input", () => {
    const d = phone.value.replace(/\D/g, "").slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    phone.value = v;
    phone.closest(".field").classList.remove("is-err");
    $(".js-dup").hidden = true;
  });
  form.nome.addEventListener("input", () => form.nome.closest(".field").classList.remove("is-err"));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim().replace(/\s+/g, " ");
    const digits = phone.value.replace(/\D/g, "");
    let ok = true;
    if (nome.length < 2) { form.nome.closest(".field").classList.add("is-err"); ok = false; }
    if (!/^\d{2}9?\d{8}$/.test(digits)) { phone.closest(".field").classList.add("is-err"); ok = false; }
    if (!ok) return;

    const btn = $(".js-submit");
    btn.classList.add("is-loading");
    $(".btn__label", btn).textContent = "Preparando sua raspadinha…";

    state = { nome, whatsapp: digits, code: makeCode(), created: new Date().toISOString(), sent: false };
    save();

    // Robô preencheu o campo invisível: segue o fluxo sem gravar nada
    if (form.empresa.value) { btn.classList.remove("is-loading"); goTo(2); return; }

    const res = await sendLead();
    btn.classList.remove("is-loading");
    $(".btn__label", btn).textContent = "Liberar minha raspadinha";
    if (res && res.duplicado) {
      // WhatsApp já cadastrado: não deixa participar de novo
      state = {};
      localStorage.removeItem(KEY);
      $(".js-dup").hidden = false;
      phone.focus();
      return;
    }
    track("Lead", { content_name: "Raspadinha de Natal" });
    goTo(2);
  });

  function makeCode() {
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const r = crypto.getRandomValues(new Uint8Array(5));
    return "NATAL-" + [...r].map((x) => abc[x % abc.length]).join("");
  }

  /* ---------- Envio para a planilha (Google Apps Script) ---------- */
  async function sendLead() {
    if (state.sent) return;
    const payload = {
      nome: state.nome,
      whatsapp: state.whatsapp,
      cupom: state.code,
      premio: PREMIO,
      ...UTM,
      pagina: location.href.split("#")[0],
      dispositivo: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Celular" : "Computador",
    };
    if (!CFG.SCRIPT_URL) {
      console.info("[raspadinha] Modo de teste: SCRIPT_URL vazio, lead não enviado.", payload);
      return;
    }
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 9000);
      // Sem cabeçalho Content-Type: o navegador manda text/plain e não faz pré-checagem CORS
      const res = await fetch(CFG.SCRIPT_URL, { method: "POST", body: JSON.stringify(payload), signal: ctrl.signal });
      clearTimeout(t);
      const data = await res.json();
      if (data.ok && !data.duplicado) {
        state.sent = true;
        save();
      } else if (data.duplicado && state.retry) {
        // Reenvio de quem já foi gravado (a resposta anterior se perdeu): só marca como enviado
        state.sent = true;
        save();
        return { ok: true };
      }
      return data;
    } catch (err) {
      console.warn("[raspadinha] Falha ao enviar, vou tentar de novo depois.", err);
    }
  }

  /* ---------- Raspadinha ---------- */
  let scratchReady = false;
  function setupScratch() {
    if (scratchReady) return;
    scratchReady = true;
    const box = $(".js-scratch"), cv = $(".js-foil"), ctx = cv.getContext("2d", { willReadFrequently: true });
    const meter = $(".js-meter");
    let revealed = false, drawing = false, last = null, moves = 0;

    function paintFoil() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = r.width, h = r.height;
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#b8862f"); g.addColorStop(.3, "#f3d98b"); g.addColorStop(.5, "#c9963a");
      g.addColorStop(.72, "#f1d48a"); g.addColorStop(1, "#b8862f");
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // brilho granulado
      for (let i = 0; i < w * h / 60; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * .18})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
      }
      // padrão "RASPE AQUI"
      ctx.save();
      ctx.translate(w / 2, h / 2); ctx.rotate(-0.35);
      ctx.font = "800 13px Figtree, sans-serif"; ctx.fillStyle = "rgba(59,31,43,.16)"; ctx.textAlign = "center";
      for (let y = -h; y < h; y += 34) for (let x = -w; x < w; x += 120) ctx.fillText("RASPE AQUI ✦", x + (y / 34 % 2) * 60, y);
      ctx.restore();
      // selo central
      ctx.fillStyle = "rgba(255,255,255,.85)";
      roundRect(ctx, w / 2 - 120, h / 2 - 46, 240, 92, 18); ctx.fill();
      ctx.fillStyle = "#3b1f2b"; ctx.textAlign = "center";
      ctx.font = "600 30px 'Cormorant Garamond', serif"; ctx.fillText("Raspe aqui", w / 2, h / 2 + 2);
      ctx.font = "700 12px Figtree, sans-serif"; ctx.fillStyle = "#8a6a3a";
      ctx.fillText("🎁 SEU PRESENTE DE NATAL", w / 2, h / 2 + 26);
    }
    function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function scratchTo(p) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = Math.max(36, cv.getBoundingClientRect().width / 9);
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p;
      if (++moves % 5 === 0) checkProgress();
      if (moves % 3 === 0) sparkleAt(p);
    }
    function checkProgress() {
      const { width, height } = cv, data = ctx.getImageData(0, 0, width, height).data;
      let clear = 0, total = 0;
      for (let i = 3; i < data.length; i += 4 * 24) { total++; if (data[i] < 40) clear++; }
      const pct = clear / total;
      meter.style.width = Math.min(pct / 0.5, 1) * 100 + "%";
      if (pct > 0.5) reveal();
    }
    function reveal() {
      if (revealed) return;
      revealed = true;
      box.classList.add("is-revealed");
      meter.style.width = "100%";
      state.scratched = true; save();
      track("CompleteRegistration", { content_name: "Raspadinha de Natal", status: PREMIO });
      confettiBurst();
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
      setTimeout(() => goTo(3), reduce ? 300 : 1900);
    }

    cv.addEventListener("pointerdown", (e) => { if (revealed) return; drawing = true; box.classList.add("is-touched"); last = pos(e); cv.setPointerCapture(e.pointerId); scratchTo({ x: last.x + .1, y: last.y }); });
    cv.addEventListener("pointermove", (e) => { if (drawing && !revealed) scratchTo(pos(e)); });
    ["pointerup", "pointercancel"].forEach((ev) => cv.addEventListener(ev, () => { drawing = false; if (!revealed) checkProgress(); }));
    $(".js-reveal-all").addEventListener("click", reveal);

    // Espera a fonte para o texto da camada dourada sair bonito
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(paintFoil);
    addEventListener("resize", () => { if (!revealed && moves === 0) paintFoil(); });
  }

  /* ---------- Cupom ---------- */
  function fillCoupon() {
    $(".js-code").textContent = state.code;
    $(".js-coupon-name").textContent = state.nome;
    if (!reduce) setTimeout(() => confettiBurst(0.5), 300);
  }
  $(".js-vip").addEventListener("click", () => track("Contact", { content_name: "Grupo VIP via raspadinha" }));

  // Salvar o cupom como imagem
  $(".js-save").addEventListener("click", async () => {
    const W = 1080, H = 1350, c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = W; c.height = H;
    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    const [logo, prod] = await Promise.all([load("../assets/logo.png"), load("assets/serum-maos.png")]);
    x.fillStyle = "#faf6f1"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#3b1f2b"; x.fillRect(0, 0, W, 300);
    if (logo) { x.save(); x.beginPath(); x.arc(W / 2, 150, 90, 0, 7); x.fillStyle = "#fff"; x.fill(); x.clip(); x.drawImage(logo, W / 2 - 80, 70, 160, 160); x.restore(); }
    x.textAlign = "center";
    x.fillStyle = "#b8925a"; x.font = "800 30px Figtree, sans-serif"; x.fillText("CUPOM DE NATAL", W / 2, 380);
    x.fillStyle = "#3b1f2b"; x.font = "600 96px 'Cormorant Garamond', serif"; x.fillText("Spa das mãos", W / 2, 480);
    x.fillStyle = "#6d5a60"; x.font = "500 38px Figtree, sans-serif"; x.fillText(state.nome, W / 2, 540);
    if (prod) { x.globalCompositeOperation = "multiply"; x.drawImage(prod, W / 2 - 180, 580, 360, 360); x.globalCompositeOperation = "source-over"; }
    x.setLineDash([22, 14]); x.strokeStyle = "#b8925a"; x.lineWidth = 4;
    x.strokeRect(190, 975, W - 380, 130);
    x.setLineDash([]);
    x.fillStyle = "#3b1f2b"; x.font = "700 64px Consolas, monospace"; x.fillText(state.code, W / 2, 1062);
    x.fillStyle = "#6d5a60"; x.font = "500 30px Figtree, sans-serif";
    x.fillText("Boutique de Aromas Jaraguá do Sul", W / 2, 1180);
    x.fillText("Av. Mal. Deodoro da Fonseca, 51 · Centro", W / 2, 1225);
    x.fillText(`Válido até ${CFG.VALIDADE || ""}`, W / 2, 1270);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `cupom-${state.code}.png`;
    a.click();
    toast("Cupom salvo ✨");
  });

  /* ---------- Neve ---------- */
  (function snow() {
    if (reduce) return;
    const cv = $(".snow"), c = cv.getContext("2d");
    let flakes = [];
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; flakes = Array.from({ length: Math.min(70, innerWidth / 14) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 2.6, s: .3 + Math.random() * .8, d: Math.random() * 6 })); };
    size(); addEventListener("resize", size);
    (function frame(t) {
      c.clearRect(0, 0, cv.width, cv.height);
      for (const f of flakes) {
        f.y += f.s; f.x += Math.sin(t / 1600 + f.d) * .4;
        if (f.y > cv.height + 5) { f.y = -5; f.x = Math.random() * cv.width; }
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fillStyle = "rgba(201,160,110,.45)"; c.fill();
      }
      requestAnimationFrame(frame);
    })(0);
  })();

  /* ---------- Confete e brilhos ---------- */
  const fx = $(".confetti"), fc = fx.getContext("2d");
  let parts = [], running = false;
  const fit = () => { fx.width = innerWidth; fx.height = innerHeight; };
  fit(); addEventListener("resize", fit);
  const COLORS = ["#d9bf7f", "#b8925a", "#3b1f2b", "#f3e4dc", "#22a54f", "#c0392b", "#fff"];
  function loop() {
    fc.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.vy += p.g; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      fc.save(); fc.globalAlpha = Math.min(1, p.life / 30); fc.translate(p.x, p.y); fc.rotate(p.rot); fc.fillStyle = p.c;
      if (p.star) { fc.font = `${p.w * 2}px serif`; fc.fillText("✦", 0, 0); } else fc.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      fc.restore();
    }
    if (parts.length) requestAnimationFrame(loop); else running = false;
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
  function confettiBurst(scale = 1) {
    if (reduce) return;
    const n = Math.round(160 * scale);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      parts.push({ x: side > 0 ? 0 : fx.width, y: fx.height * .7, vx: -side * (6 + Math.random() * 10) * (fx.width < 600 ? .6 : 1), vy: -(10 + Math.random() * 12),
        g: .32, w: 6 + Math.random() * 6, h: 8 + Math.random() * 10, rot: Math.random() * 6, vr: (Math.random() - .5) * .3,
        c: COLORS[i % COLORS.length], life: 160 + Math.random() * 60, star: i % 9 === 0 });
    }
    kick();
  }
  function sparkleAt(p) {
    if (reduce) return;
    const r = $(".js-foil").getBoundingClientRect();
    for (let i = 0; i < 2; i++) parts.push({ x: r.left + p.x, y: r.top + p.y, vx: (Math.random() - .5) * 4, vy: -Math.random() * 3, g: .12, w: 4 + Math.random() * 4, h: 4, rot: 0, vr: .1, c: i ? "#f3d98b" : "#fff", life: 40, star: true });
    kick();
  }

  /* ---------- Utilidades ---------- */
  function track(name, data) {
    if (window.fbq) fbq("track", name, data);
    if (window.dataLayer) dataLayer.push({ event: "raspadinha_" + name.toLowerCase(), ...data });
  }
  let toastT;
  function toast(msg) {
    const t = $(".toast");
    t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 2000);
  }

  /* ---------- Início ---------- */
  if (state.code && !state.sent) { state.retry = true; sendLead(); } // reenvia se a internet falhou da última vez
  goTo(state.code ? (state.scratched ? 3 : 2) : 1);
})();
