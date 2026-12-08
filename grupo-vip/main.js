/* ===== Boutique de Aromas · Grupo VIP ===== */

// >>> Troque pelo link de convite do grupo no WhatsApp <<<
const WHATSAPP_GROUP_URL = "https://chat.whatsapp.com/FApgHosUHZuKWNgMAVgNLd";

(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Links de CTA + eventos de conversão
  document.querySelectorAll(".js-cta").forEach((a) => {
    a.href = WHATSAPP_GROUP_URL;
    a.target = "_blank";
    a.rel = "noopener";
    a.addEventListener("click", (e) => {
      burst(e.clientX, e.clientY);
      // Eventos de conversão (só disparam se os pixels estiverem instalados)
      const where = a.dataset.cta;
      if (window.fbq) fbq("track", "Lead", { content_name: "Grupo VIP", cta: where });
      if (window.gtag) gtag("event", "generate_lead", { method: "whatsapp_group", cta: where });
      if (window.dataLayer) dataLayer.push({ event: "grupo_vip_click", cta: where });
    });
  });

  // Revelar ao rolar (com leve atraso em cascata por grupo)
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
      el.style.transitionDelay = `${Math.min(siblings.indexOf(el), 6) * 90}ms`;
      el.classList.add("is-in");
      io.unobserve(el);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Contadores (4,97)
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target, to = parseFloat(el.dataset.to), dec = +el.dataset.dec || 0;
      const t0 = performance.now(), dur = 1400;
      const tick = (t) => {
        const p = Math.min((t - t0) / dur, 1), v = to * (1 - Math.pow(1 - p, 3));
        el.textContent = v.toFixed(dec).replace(".", ",");
        if (p < 1) requestAnimationFrame(tick);
      };
      if (!reduce) requestAnimationFrame(tick);
      countIO.unobserve(el);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll(".js-count").forEach((el) => countIO.observe(el));

  // Inclinação 3D das imagens do hero seguindo o mouse
  const tilt = document.querySelector(".js-tilt");
  if (tilt && !reduce && matchMedia("(hover:hover)").matches) {
    const art = tilt.parentElement;
    art.addEventListener("mousemove", (e) => {
      const r = art.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    });
    art.addEventListener("mouseleave", () => (tilt.style.transform = ""));
  }

  // FAQ: abre um por vez
  const faqs = document.querySelectorAll(".faq-item");
  faqs.forEach((d) => d.addEventListener("toggle", () => {
    if (d.open) faqs.forEach((o) => o !== d && (o.open = false));
  }));

  // CTA fixo no mobile: aparece depois do hero e some no CTA final
  const sticky = document.querySelector(".sticky-cta");
  const hero = document.querySelector(".hero"), final = document.querySelector(".final");
  const state = { hero: true, final: false };
  const upd = () => sticky.classList.toggle("is-on", !state.hero && !state.final);
  new IntersectionObserver(([e]) => { state.hero = e.isIntersecting; upd(); }).observe(hero);
  new IntersectionObserver(([e]) => { state.final = e.isIntersecting; upd(); }).observe(final);

  // Estrelinhas ao clicar no botão
  function burst(x, y) {
    if (reduce) return;
    const icons = ["✨", "⭐", "💛", "✨"];
    for (let i = 0; i < 12; i++) {
      const s = document.createElement("span");
      s.className = "burst";
      s.textContent = icons[i % icons.length];
      const ang = (Math.PI * 2 * i) / 12, dist = 60 + Math.random() * 50;
      s.style.left = x - 8 + "px";
      s.style.top = y - 8 + "px";
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      s.style.setProperty("--r", Math.random() * 360 + "deg");
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }

  document.getElementById("year").textContent = new Date().getFullYear();
})();
