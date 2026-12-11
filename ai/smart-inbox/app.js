import { defineAgent, pick, until } from "./agent-sdk.js";
import { $, embed, esc, lines, load, run } from "./lib.js";
import { BENCHMARK, CATEGORIES, categorize, duplicates, evaluate, parseCSV, toCSV, urgency } from "./triage.mjs";

$("msgs").value = `I was charged twice this month and I need this fixed urgently.
I was charged two times this month, please fix it.
The app crashes when I upload a photo.
Could you add a dark mode?
My parcel has not arrived and the tracking has not changed in a week.
I can't log in and the reset email never arrives.
Do you have an export to Excel option planned?
Thanks, the new update works great!`;

const COLOR = { Billing: "#0a7aff", "Bug report": "#e0267a", "Feature request": "#6d4aff", Shipping: "#f59e0b", "Account access": "#0ea869" };
const names = Object.keys(CATEGORIES);
let rows = [], view = "table", exampleVectors;

async function setup() {
  if (exampleVectors) return;
  const flat = names.flatMap((n) => CATEGORIES[n].examples.map((text) => ({ n, text })));
  const vectors = await embed(flat.map((f) => f.text));
  exampleVectors = Object.fromEntries(names.map((n) => [n, vectors.filter((_, i) => flat[i].n === n)]));
}
const sentimentModel = () => load("sentiment-analysis", "Xenova/distilbert-base-uncased-finetuned-sst-2-english");

async function analyse(messages) {
  await setup();
  $("status").textContent = "Reading messages…";
  const vectors = await embed(messages), senti = await sentimentModel();
  const group = duplicates(vectors, 0.8);
  const out = [];
  for (const [i, text] of messages.entries()) {
    const [sentiment] = await senti(text);
    const c = categorize(vectors[i], exampleVectors), u = urgency(text, sentiment);
    out.push({ text, category: c.best.name, confidence: c.best.score, margin: c.margin, sentiment, urgency: u, group: group[i], reply: CATEGORIES[c.best.name].reply });
  }
  return out;
}

function render() {
  $("board").hidden = false;
  const counts = names.map((n) => [n, rows.filter((r) => r.category === n).length]);
  const dups = rows.filter((r, i) => rows.findIndex((o) => o.group === r.group) !== i).length;
  $("stats").innerHTML = `<div><b>${rows.length}</b>messages</div>` + counts.filter(([, n]) => n).map(([n, c]) => `<div><b style="color:${COLOR[n]}">${c}</b>${n}</div>`).join("") + `<div><b>${rows.filter((r) => r.urgency.score >= 0.6).length}</b>urgent</div><div><b>${dups}</b>possible duplicates</div>`;
  const pill = (r) => `<span class="pill" style="background:${COLOR[r.category]}">${r.category}</span>`;
  if (view === "table") {
    $("view").innerHTML = `<div style="overflow:auto"><table><tr><th>Message</th><th>Category</th><th>Tone</th><th>Urgency</th><th>Suggested reply</th></tr>` + [...rows].sort((a, b) => b.urgency.score - a.urgency.score).map((r) => `<tr><td>${esc(r.text)}${rows.findIndex((o) => o.group === r.group) !== rows.indexOf(r) ? '<div class="dup">looks like a duplicate</div>' : ""}</td><td>${pill(r)}<div class="bar" title="confidence"><i style="width:${Math.round(r.confidence * 100)}%"></i></div></td><td>${r.sentiment.label === "NEGATIVE" ? "😟" : "🙂"} ${Math.round(r.sentiment.score * 100)}%</td><td>${Math.round(r.urgency.score * 100)}%<div class="bar"><i style="width:${r.urgency.score * 100}%"></i></div><small>${esc(r.urgency.reasons.join(", ") || "no urgent signals")}</small></td><td><textarea class="rep">${esc(r.reply)}</textarea></td></tr>`).join("") + "</table></div>";
  } else {
    $("view").innerHTML = `<div class="kan">` + names.map((n) => `<section><h3 style="color:${COLOR[n]}">${n}</h3>${rows.filter((r) => r.category === n).map((r) => `<article>${esc(r.text)}<div class="bar"><i style="width:${r.urgency.score * 100}%"></i></div></article>`).join("")}</section>`).join("") + "</div>";
  }
}

$("go").onclick = () => run($("go"), async () => {
  const messages = lines("msgs");
  if (!messages.length) return ($("status").textContent = "Add at least one message.");
  rows = await analyse(messages);
  render();
  $("exp").disabled = false;
  $("status").textContent = `Triaged ${rows.length} messages`;
});
$("views").onclick = (e) => { if (!e.target.dataset.v) return; view = e.target.dataset.v; [...$("views").children].forEach((b) => (b.className = b === e.target ? "on" : "")); render(); };
$("csv").onchange = async (e) => { $("msgs").value = parseCSV(await e.target.files[0].text()).join("\n"); };
$("exp").onclick = () => Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([toCSV([["message", "category", "confidence", "sentiment", "urgency", "reasons", "reply"], ...rows.map((r) => [r.text, r.category, r.confidence.toFixed(2), r.sentiment.label, r.urgency.score.toFixed(2), r.urgency.reasons.join("; "), r.reply])])], { type: "text/csv" })), download: "triaged-inbox.csv" }).click();

$("bench").onclick = () => run($("bench"), async () => {
  await setup();
  const vectors = await embed(BENCHMARK.map((b) => b[0]));
  const truth = BENCHMARK.map((b) => b[1]), predicted = vectors.map((v) => categorize(v, exampleVectors).best.name);
  const e = evaluate(truth, predicted, names);
  $("benchcard").hidden = false;
  $("benchsum").innerHTML = `<b>${Math.round(e.accuracy * 100)}% accuracy</b> on ${truth.length} unseen messages (${truth.filter((t, i) => t === predicted[i]).length} right). Each category was defined by only 3 example sentences, with no training.`;
  $("matrix").innerHTML = `<table class="mx"><tr><th>true ↓ / predicted →</th>${names.map((n) => `<th>${n}</th>`).join("")}<th>F1</th></tr>` + e.matrix.map((r, i) => `<tr><th>${names[i]}</th>${r.map((v, j) => `<td class="${i === j ? "d" : v ? "o" : ""}">${v}</td>`).join("")}<td>${e.perClass[i].f1.toFixed(2)}</td></tr>`).join("") + "</table>";
  $("status").textContent = "Benchmark done";
  window.benchResult = e;
});

const ensure = async () => { if (!rows.length) { $("status").textContent = ""; $("go").click(); await until(() => $("status").textContent.startsWith("Triaged") || $("status").textContent.startsWith("Could")); } if (!rows.length) throw new Error($("status").textContent); };
const category = (g) => names.find((n) => g.toLowerCase().includes(n.toLowerCase().split(" ")[0]));
defineAgent({
  id: "triage-studio", name: "Inbox triage agent", embed,
  description: "Sorts support messages, ranks them by urgency, finds duplicates, drafts replies and measures its own accuracy.",
  examples: ["Triage the inbox then show urgent billing messages", "Run the benchmark then draft a reply for account access"],
  tools: [
    { name: "triage", description: "Sort every message by category, tone and urgency", keywords: ["triage", "sort", "process", "analy", "classify"], input: {}, run: async () => { rows = []; await ensure(); return $("stats").textContent.replace(/\s+/g, " ").trim(); } },
    { name: "filter", description: "List messages by category and urgency", keywords: ["show", "filter", "list", "urgent", "which", "find"], input: { category: "string", urgentOnly: "boolean" }, parse: (g) => ({ category: category(g), urgentOnly: /urgent|critical|asap/i.test(g) }),
      run: async ({ category: c, urgentOnly }) => { await ensure(); const m = rows.filter((r) => (!c || r.category === c) && (!urgentOnly || r.urgency.score >= 0.5)).sort((a, b) => b.urgency.score - a.urgency.score); return m.length ? m.map((r) => `• [${r.category}, ${Math.round(r.urgency.score * 100)}%] ${r.text}`).join("\n") : "No messages match."; } },
    { name: "benchmark", description: "Measure accuracy on 25 unseen messages", keywords: ["benchmark", "accuracy", "evaluate", "test", "measure"], input: {}, run: async () => { window.benchResult = null; $("bench").click(); await until(() => window.benchResult); const r = window.benchResult; return `Accuracy ${Math.round(r.accuracy * 100)}% on 25 unseen messages. Weakest category: ${r.perClass.sort((a, b) => a.f1 - b.f1)[0].label}.`; } },
    { name: "draft_reply", description: "Draft a reply for the most urgent message in a category", keywords: ["reply", "draft", "respond", "answer"], input: { category: "string" }, parse: (g) => ({ category: category(g) }),
      run: async ({ category: c }) => { await ensure(); const r = rows.filter((x) => !c || x.category === c).sort((a, b) => b.urgency.score - a.urgency.score)[0]; return r ? `Re: "${r.text}"\n${r.reply}` : "No message in that category."; } },
  ],
});
