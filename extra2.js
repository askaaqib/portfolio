import { defineAgent, pick } from "./agent-sdk.js";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, fine = matchMedia("(pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s);

/* scroll progress and section rail */
const bar = $("#progress"), SECTIONS = [["top", "Intro"], ["story", "Story"], ["work", "Work"], ["projects", "Projects"], ["ai", "AI lab"], ["inside", "Inside"], ["play", "Play"], ["skills", "Skills"], ["contact", "Contact"]];
$("#rail").innerHTML = SECTIONS.map(([id, t]) => `<li><a href="#${id}" data-id="${id}" aria-label="${t}"><span>${t}</span></a></li>`).join("");
addEventListener("scroll", () => { bar.style.transform = `scaleX(${scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)})`; }, { passive: true });
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && document.querySelectorAll("#rail a").forEach((a) => a.classList.toggle("on", a.dataset.id === e.target.id))), { rootMargin: "-45% 0px -50% 0px" });
SECTIONS.forEach(([id]) => $("#" + id) && io.observe($("#" + id)));

if (!reduce && fine) {
  /* cursor glow */
  const glow = $("#glow"); let gx = 0, gy = 0, tx = 0, ty = 0;
  addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; glow.style.opacity = 1; }, { passive: true });
  (function loop() { gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12; glow.style.transform = `translate(${gx}px,${gy}px)`; requestAnimationFrame(loop); })();
  /* tilt with glare on cards */
  document.querySelectorAll(".proj, .stat, .contact").forEach((el) => {
    el.classList.add("tilt"); el.style.position ||= "relative";
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.transition = "transform .08s";
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateZ(6px)`;
      el.style.setProperty("--gx", x * 100 + "%"); el.style.setProperty("--gy", y * 100 + "%");
    });
    el.addEventListener("pointerleave", () => { el.style.transition = "transform .7s cubic-bezier(.2,.9,.25,1.15)"; el.style.transform = ""; });
  });
  /* magnetic buttons */
  document.querySelectorAll(".btn.primary, nav .cta").forEach((b) => {
    b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`; });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });
}

/* the portfolio agent: tools over this page */
const go = (id) => { $("#" + id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return id; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SKILLS = { php: "PHP, 10 years", laravel: "Laravel, 8 years", mysql: "MySQL", postgresql: "PostgreSQL", postgres: "PostgreSQL", vue: "Vue.js", react: "React", docker: "Docker", git: "Git", rest: "REST APIs", api: "REST APIs", wordpress: "WordPress and WooCommerce", woocommerce: "WordPress and WooCommerce", lead: "team lead since 2022", mentor: "team lead since 2022", "code review": "code reviews as a team lead", linux: "Linux and Nginx", nginx: "Linux and Nginx", codeigniter: "CodeIgniter", "react native": "React Native (one app)" };
const TOPICS = ["experience", "stack", "availability", "contact"];
const FACTS = {
  experience: "10 years of web development, 8 of them with Laravel. Team lead at a national IT board since 2022: code reviews, task allocation and mentoring. Five Upwork jobs, all rated 5.0.",
  stack: "PHP and Laravel on the back end, React and Vue on the front end, MySQL and PostgreSQL, Docker, Git, Linux and Nginx.",
  availability: "Full time, around 8 hours a day, 5 days a week. Open to remote work and to relocation. Based in Islamabad, Pakistan.",
  contact: "Use the buttons in the Contact section: email, LinkedIn, GitHub or Upwork.",
};
defineAgent({
  id: "portfolio", name: "Portfolio agent", ui: false,
  description: "Answers questions about Aqib's work and drives this page.",
  tools: [
    { name: "go_to", description: "Scroll to a section", keywords: ["show", "go", "open", "take me", "projects", "story", "work", "skills", "contact", "ai", "play", "inside"], input: { section: "string" },
      parse: (g) => ({ section: pick(g, ["ai", "projects", "story", "skills", "contact", "inside", "work", "play"]) ?? "projects" }),
      run: async ({ section }) => { go(section); await wait(500); return `Scrolled to the ${section === "ai" ? "AI lab" : section} section.`; } },
    { name: "set_theme", description: "Switch theme", keywords: ["theme", "dark", "light", "storm", "thunder", "switch"], input: { theme: "light|dark|storm" },
      parse: (g) => ({ theme: /thunder|storm/i.test(g) ? "storm" : /dark/i.test(g) ? "dark" : "light" }),
      run: async ({ theme }) => { $(`#themes [data-set=${theme}]`)?.click(); return `Theme is now ${theme}.`; } },
    { name: "facts", description: "Answer about experience, stack, availability or contact", keywords: ["experience", "stack", "tech", "availability", "available", "years", "who", "about", "hire", "rate", "contact", "email"], input: { topic: "string" },
      parse: (g) => ({ topic: /stack|tech|tools|language/i.test(g) ? "stack" : /avail|hours|remote|relocat|hire|when/i.test(g) ? "availability" : /contact|email|reach/i.test(g) ? "contact" : "experience" }),
      run: async ({ topic }) => FACTS[topic] },
    { name: "play", description: "Jump to the puzzles and illusions", keywords: ["play", "puzzle", "game", "illusion", "fun"], input: {}, run: async () => { go("play"); await wait(500); return "Try the sliding puzzle or the lights-out board."; } },
    { name: "fit_check", description: "Honest check of a role against real experience", keywords: ["fit", "good fit", "match", "role", "suitable", "can you"], input: { role: "string" },
      parse: (g) => ({ role: g.replace(/^.*?(?:for|as)\s+(?:a|an|the)?\s*/i, "") }),
      run: async ({ role }) => {
        const r = role.toLowerCase(), hit = [...new Set(Object.entries(SKILLS).filter(([k]) => r.includes(k)).map(([, v]) => v))];
        return hit.length ? `Real experience that fits: ${hit.join("; ")}. Ask for details in an interview. Nothing here is padded.` : "I could not match that to something I have shipped in production, so I would call it a stretch. I would rather say so than guess.";
      } },
  ],
});
const out = $("#paOut"), input = $("#paIn");
async function ask(goal) {
  if (!goal.trim()) return;
  out.replaceChildren();
  const rows = [];
  await window.agentService.run(goal, (s) => {
    const i = s.status === "running" ? rows.length : rows.length - 1;
    const li = rows[i] ?? (rows[i] = out.appendChild(document.createElement("li")));
    li.className = s.status;
    const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    li.innerHTML = `<b>${esc(s.goal)}</b><span>→ <code>${esc(s.tool)}</code></span>` + (s.status === "running" ? "" : `<p>${esc(s.error ? "Failed: " + s.error : s.observation)}</p>`);
  });
}
$("#paForm").addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
document.querySelectorAll(".ab-tips button").forEach((b) => b.addEventListener("click", () => { input.value = b.textContent; ask(b.textContent); }));
