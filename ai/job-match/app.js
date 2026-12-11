import { defineAgent, num, until } from "./agent-sdk.js";
import { $, embed, esc, item, run, similarity } from "./lib.js";
import { advice, keywordReport, overall, quality, report, SKILLS } from "./ats.mjs";

$("cv").value = `Hafiz Aqib Akhtar | askaaqib@gmail.com | linkedin.com/in/askaaqib
Senior Software Engineer and Team Lead, National IT Board (2022 to present)
- Lead a development team: task allocation, code reviews and mentoring of junior engineers
- Developed RESTful APIs in Laravel that serve multiple front-end applications
- Built internal systems for order management, revenue reporting and production tracking
- Ran sprint planning with stakeholders to keep delivery on schedule
Full Stack Developer, MediaPark (2020 to 2021)
- Built PHP SDKs for several blockchain platforms with PSR-4 and strict typing
- Maintained backend systems using Composer, Docker, Nginx and Linux
Full Stack Developer, ClientSoftech (2018 to 2019)
- Delivered web applications with Laravel, CodeIgniter, Vue.js and React
- Designed MySQL databases and built a React Native mobile app
Skills: PHP, Laravel, MySQL, PostgreSQL, Vue.js, React, Docker, Git`;
$("job").value = `Senior Backend Engineer
We are looking for an engineer to design and build REST APIs in PHP or Python.
Strong experience with Laravel or Symfony is required.
You will lead code reviews and mentor other developers.
Experience with PostgreSQL and query optimisation.
Hands-on Kubernetes and AWS experience is expected.
Familiarity with CI/CD pipelines and automated testing.
Knowledge of GraphQL is a plus.`;

let last;
const ring = (n) => { $("arc").style.strokeDashoffset = 528 * (1 - n / 100); const t0 = performance.now(); (function tick(t) { const k = Math.min((t - t0) / 1300, 1); $("num").textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); })(t0); };

function radar(data) {
  const cx = 160, cy = 130, R = 88, n = data.length, at = (i, r) => [cx + r * Math.sin((i / n) * 2 * Math.PI), cy - r * Math.cos((i / n) * 2 * Math.PI)];
  const poly = (r) => data.map((_, i) => at(i, r).join(",")).join(" ");
  const shape = data.map((d, i) => at(i, R * (d.required ? d.matched / d.required : 0)).join(",")).join(" ");
  $("radar").innerHTML = [0.33, 0.66, 1].map((k) => `<polygon points="${poly(R * k)}" fill="none" stroke="#dfe2ee"/>`).join("") + data.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${at(i, R)[0]}" y2="${at(i, R)[1]}" stroke="#dfe2ee"/>`).join("") +
    `<polygon points="${shape}" fill="rgba(109,74,255,.25)" stroke="#6d4aff" stroke-width="2.5"/>` +
    data.map((d, i) => { const [x, y] = at(i, R + 22); return `<text x="${x}" y="${y}" text-anchor="middle" font-size="10.5" fill="#566079">${esc(d.category.replace(" and ", " & "))} ${d.matched}/${d.required}</text>`; }).join("");
}

$("go").onclick = () => run($("go"), async () => {
  const cv = $("cv").value.trim(), job = $("job").value.trim();
  if (!cv || !job) return ($("status").textContent = "Fill in both boxes.");
  const needs = job.split("\n").map((l) => l.replace(/^[\s•\-*]+/, "").trim()).filter((l) => l.length > 18);
  const cvLines = cv.split("\n").map((l) => l.replace(/^[\s•\-*]+/, "").trim()).filter((l) => l.length > 12);
  const vectors = await embed([...cvLines, ...needs]);
  const kw = keywordReport(cv, job), q = quality(cv);
  const rows = needs.map((need, i) => {
    const scores = cvLines.map((_, j) => similarity(vectors[cvLines.length + i], vectors[j])), best = Math.max(...scores);
    return { need, best, cv: cvLines[scores.indexOf(best)] };
  });
  last = { rows, kw, q, cv, job };
  $("result").hidden = false;
  draw();
  $("status").textContent = "Done";
  $("export").disabled = false;
});

function draw() {
  const thr = $("thr").value / 100;
  $("thrV").textContent = Math.round(thr * 100) + "%";
  const rows = last.rows.map((r) => ({ ...r, ok: r.best >= thr })), sem = rows.filter((r) => r.ok).length / (rows.length || 1);
  const score = overall(sem, last.kw.coverage);
  ring(score);
  $("split").textContent = `Meaning ${Math.round(sem * 100)}% · Keywords ${Math.round(last.kw.coverage * 100)}%`;
  radar(last.kw.byCategory.filter((c) => c.required));
  $("chips").replaceChildren(...[...last.kw.matched.map((s) => ["y", "✓ " + s.name]), ...last.kw.missing.map((s) => ["n", "✗ " + s.name]), ...last.kw.extra.slice(0, 8).map((s) => ["x", s.name])].map(([k, t], i) => Object.assign(document.createElement("span"), { className: "chip " + k, textContent: t, style: `animation-delay:${i * 40}ms` })));
  $("checks").replaceChildren(...last.q.checks.map((c) => { const li = document.createElement("li"); li.textContent = (c.ok ? "✅ " : "⚠️ ") + c.text + (c.ok ? "" : ". " + c.fix); return li; }));
  $("out").replaceChildren(...rows.map((r) => { const li = item(`${r.ok ? "✅" : "⚠️"} ${r.need}`, r.best); const p = document.createElement("p"); p.textContent = r.ok ? `Closest CV line: ${r.cv}` : "No close match in the CV"; li.append(p); return li; }));
  $("gaps").replaceChildren(...(last.kw.missing.length ? last.kw.missing : [{ name: "" }]).map((s) => { const li = document.createElement("li"); li.textContent = s.name ? `${s.name}: ${advice(s.name)}` : "No missing keywords. Check the requirement list for softer gaps."; return li; }));
  last.report = report({ score, semantic: sem, keyword: last.kw.coverage, rows, missing: last.kw.missing, checks: last.q.checks });
}
$("thr").oninput = () => last && draw();
$("export").onclick = () => Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([last.report], { type: "text/markdown" })), download: "cv-match-report.md" }).click();
window.ats = { SKILLS };

const analyse = async () => { $("status").textContent = ""; $("go").click(); await until(() => $("status").textContent === "Done" || $("status").textContent.startsWith("Could") || $("status").textContent.startsWith("Fill")); if (!last) throw new Error($("status").textContent); };
defineAgent({
  id: "ats-lab", name: "CV analyst agent", embed,
  description: "Scores a CV against a job description, finds the gaps and drafts a report. Never invents experience.",
  examples: ["Analyse my CV then list the top gaps", "Set the threshold to 45 then analyse"],
  tools: [
    { name: "analyze", description: "Score the CV against the job description", keywords: ["analy", "match", "score", "check", "compare", "fit"], input: {}, run: async () => { await analyse(); return `Match ${$("split").textContent}. ${last.kw.matched.length} of ${last.kw.matched.length + last.kw.missing.length} keywords covered.`; } },
    { name: "top_gaps", description: "List the missing skills and what to ask yourself about each", keywords: ["gap", "gaps", "missing", "improve", "weak", "lacking", "should i"], input: {}, run: async () => { if (!last) await analyse(); return last.kw.missing.length ? last.kw.missing.slice(0, 6).map((s) => `• ${s.name}: ${advice(s.name)}`).join("\n") : "No missing keywords."; } },
    { name: "set_threshold", description: "Change how strict the meaning match is (percent)", keywords: ["threshold", "strict", "lenient", "sensitivity"], input: { percent: "number" }, parse: (g) => ({ percent: Math.max(20, Math.min(70, num(g, 35))) }), run: async ({ percent }) => { $("thr").value = percent; $("thr").dispatchEvent(new Event("input")); return `Threshold set to ${percent}%.`; } },
    { name: "report", description: "Produce the Markdown report", keywords: ["report", "export", "summary", "write up"], input: {}, run: async () => { if (!last) await analyse(); return last.report; } },
  ],
});
