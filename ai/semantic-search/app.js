import { defineAgent, pick, until } from "./agent-sdk.js";
import { $, embed, esc, item, load, run, similarity } from "./lib.js";
import { bm25, chunk, hybrid, pca2, rank, tokenize } from "./ir.mjs";

$("docs").value = `Northwind Outfitters handbook (a made-up example). Returns: items can be returned within 30 days of delivery if they are unused and in the original packaging. Refunds go back to the original payment method within five working days of the warehouse receiving the parcel. Sale items can only be exchanged, not refunded.

Shipping: orders over 50 dollars ship free inside the country. Standard delivery takes three to five working days and express delivery takes one working day. We ship to 24 countries, and international orders may be charged import duties by the carrier.

Accounts: customers can reset a forgotten password from the sign-in page using the email link, which expires after one hour. Two-factor authentication can be switched on in the security tab of the account settings.

Support: the support team answers chat from 8am to 8pm on weekdays and email within one working day. Weekend and public holiday requests are answered on the next working day. Urgent delivery problems can be raised by phone.

Warranty: all tents and backpacks carry a two year warranty against manufacturing defects. Damage from normal wear, misuse or accidents is not covered. To claim, send the order number and two photos of the problem.

Loyalty programme: members earn one point per dollar spent, and 500 points can be exchanged for a 10 dollar voucher. Points expire after 18 months without a purchase.`;

let state = { mode: "hybrid", chunks: [], vectors: [], keyword: null, map: null };
$("modes").onclick = (e) => {
  if (!e.target.dataset.m) return;
  state.mode = e.target.dataset.m;
  [...$("modes").children].forEach((b) => (b.className = b === e.target ? "on" : ""));
  if (state.last) search();
};
$("files").onchange = async (e) => {
  const texts = await Promise.all([...e.target.files].map((f) => f.text()));
  $("docs").value = texts.join("\n\n");
  state.chunks = [];
};

async function index() {
  const chunks = chunk($("docs").value, { size: 50 });
  if (state.chunks.join() === chunks.join()) return;
  $("status").textContent = `Reading ${chunks.length} passages…`;
  state = { ...state, chunks, vectors: await embed(chunks), keyword: bm25(chunks) };
  state.map = pca2(state.vectors);
  $("count").textContent = `${chunks.length} passages indexed`;
}

function highlight(text, query) {
  const terms = new Set(tokenize(query));
  return esc(text).replace(/[A-Za-z0-9']+/g, (w) => (terms.has(w.toLowerCase()) ? `<mark>${w}</mark>` : w));
}

function drawMap(top, query) {
  const ctx = $("map").getContext("2d"), pts = [...state.map.points, query];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const at = ([x, y]) => [30 + ((x - x0) / (x1 - x0 || 1)) * 500, 30 + ((y - y0) / (y1 - y0 || 1)) * 340];
  ctx.clearRect(0, 0, 560, 400);
  const [qx, qy] = at(query);
  state.map.points.forEach((p, i) => {
    const [x, y] = at(p), hit = top.findIndex((t) => t.index === i);
    if (hit >= 0) { ctx.strokeStyle = "rgba(109,74,255,.35)"; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(x, y); ctx.stroke(); }
    ctx.beginPath();
    ctx.arc(x, y, hit >= 0 ? 11 : 7, 0, 7);
    ctx.fillStyle = hit >= 0 ? "#6d4aff" : "#b9c0da";
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "600 11px system-ui";
    ctx.textAlign = "center";
    if (hit >= 0) ctx.fillText(hit + 1, x, y + 4);
  });
  ctx.fillStyle = "#f59e0b";
  ctx.font = "26px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("★", qx, qy + 9);
}

async function search() {
  const question = $("query").value.trim();
  if (!question) return;
  await index();
  const t0 = performance.now();
  const [q] = await embed([question]);
  const semantic = state.vectors.map((v) => similarity(q, v)), keyword = state.keyword(question);
  const scores = state.mode === "semantic" ? semantic : state.mode === "keyword" ? keyword : hybrid(semantic, keyword);
  const top = rank(scores).slice(0, 4);
  const best = Math.max(...scores) || 1;
  state.last = { question, top };
  $("out").replaceChildren(...top.map((t) => item(highlight(state.chunks[t.index], question), state.mode === "semantic" ? t.score : t.score / best, true)));
  drawMap(top, state.map.project(q));
  $("timing").textContent = `${state.mode} · ${Math.round(performance.now() - t0)} ms`;
  $("status").textContent = "Done";
}

$("go").onclick = () => run($("go"), search);
$("query").addEventListener("keydown", (e) => e.key === "Enter" && $("go").click());

$("ask").onclick = () => run($("ask"), async () => {
  await search();
  const qa = await load("question-answering", "Xenova/distilbert-base-cased-distilled-squad");
  $("status").textContent = "Reading the best passages…";
  const { question, top } = state.last;
  // read one sentence at a time, trusting sentences that are close in meaning to the question
  const answers = [], pool = [];
  for (const t of top.slice(0, 3)) for (const sentence of state.chunks[t.index].match(/[^.!?]+[.!?]*/g).map((x) => x.trim())) pool.push({ sentence, index: t.index, rel: (t.score / (top[0].score || 1)) ** 2 });
  const [qv, ...sv] = await embed([question, ...pool.map((p) => p.sentence)]);
  for (const [i, p] of pool.entries()) {
    const closeness = Math.max(similarity(qv, sv[i]), 0) ** 2;
    if (closeness < 0.02) continue;
    const found = await qa(question, p.sentence);
    answers.push({ ...found, index: p.index, score: found.score * p.rel * closeness });
  }
  const best = answers.sort((a, b) => b.score - a.score)[0];
  const source = esc(state.chunks[best.index]).replace(esc(best.answer), (m) => `<mark>${m}</mark>`);
  $("answer").innerHTML = `<p class="tag">Extracted answer · confidence ${Math.round(best.score * 100)}%</p><p class="big">${esc(best.answer)}</p><p class="tag">Found in:</p><p>${source}</p>`;
  $("status").textContent = "The answer is copied from your documents, not generated.";
});
window.rag = { state: () => state };

const setMode = (m) => { state.mode = m; [...$("modes").children].forEach((b) => (b.className = b.dataset.m === m ? "on" : "")); };
const topLines = (n = 2) => [...$("out").children].slice(0, n).map((li) => "• " + li.textContent.replace(/^\d+%/, "").slice(0, 170)).join("\n");
const clean = (g) => g.replace(/^(please\s+)?(search( for)?|find|look up|lookup)\s+/i, "").trim();
defineAgent({
  id: "ask-docs", name: "Ask-my-docs agent", embed,
  description: "Finds passages by meaning, keywords or both, and extracts answers from your documents with their source.",
  examples: ["Search for refund timing then answer how many days I have to return an item", "Compare the three search modes for password reset"],
  tools: [
    { name: "search", description: "Find the most relevant passages for a topic", keywords: ["search", "find", "look up", "passages", "show me"], input: { query: "string", mode: "semantic|keyword|hybrid" },
      examples: ["find passages about shipping"], parse: (g) => ({ query: clean(g), mode: pick(g, ["semantic", "keyword", "hybrid"]) ?? "hybrid" }),
      run: async ({ query, mode }) => { setMode(mode); $("query").value = query; await search(); return `Top passages (${mode}):\n${topLines()}`; } },
    { name: "answer", description: "Answer a question with a short extract from the documents and show the source", keywords: ["answer", "what", "how many", "when", "who", "why", "how long", "?"], input: { question: "string" },
      examples: ["how many days do I have to return an item"], parse: (g) => ({ question: clean(g).replace(/^answer\s+/i, "") }),
      run: async ({ question }) => { $("answer").innerHTML = ""; $("query").value = question; $("ask").click(); await until(() => $("answer").textContent.includes("Found in") || $("status").textContent.startsWith("Could not")); return $("answer").textContent.includes("Found in") ? `${document.querySelector("#answer .big").textContent} (${document.querySelector("#answer .tag").textContent.replace("Extracted answer · ", "")})` : $("status").textContent; } },
    { name: "compare_modes", description: "Run meaning, keyword and hybrid search and say whether they agree", keywords: ["compare", "difference", "modes", "agree"], input: { query: "string" },
      parse: (g) => ({ query: clean(g.replace(/compare( the)?( three)?( search)? modes( for| on)?/i, "")) || $("query").value }),
      run: async ({ query }) => { $("query").value = query; const tops = {}; for (const m of ["semantic", "keyword", "hybrid"]) { setMode(m); await search(); tops[m] = $("out").firstElementChild.textContent.replace(/^\d+%/, "").slice(0, 80); } const same = new Set(Object.values(tops)).size === 1; return (same ? "All three modes agree.\n" : "The modes disagree.\n") + Object.entries(tops).map(([m, t]) => `${m}: ${t}`).join("\n"); } },
  ],
});
