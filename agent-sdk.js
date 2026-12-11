// Agent-as-a-Service runtime. Every project describes itself as a set of tools. An agent plans a goal into steps,
// calls the tools, and returns a trace. The same contract is available to other pages through postMessage (JSON-RPC 2.0).
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const num = (text, fallback) => { const m = text.match(/(\d+(?:\.\d+)?)/); return m ? +m[1] : fallback; };
export const pick = (text, options) => options.find((o) => text.toLowerCase().includes(o.toLowerCase()));
export const until = async (test, ms = 240000) => {
  const t0 = performance.now();
  while (!test()) { if (performance.now() - t0 > ms) throw new Error("timed out waiting for the app"); await new Promise((r) => setTimeout(r, 120)); }
};

export function defineAgent({ id, name, description, tools, embed, examples = [], ui = true }) {
  const manifest = {
    id, name, description, version: "1.0", protocol: "jsonrpc-2.0 over window.postMessage (same origin)",
    methods: ["agent.describe", "agent.run", "agent.call"],
    tools: tools.map((t) => ({ name: t.name, description: t.description, input: t.input ?? {}, examples: t.examples ?? [] })),
  };
  let vectors;

  async function rank(goal) {
    const g = goal.toLowerCase();
    const scores = tools.map((tool) => ({ tool, score: (tool.keywords ?? []).reduce((n, k) => n + (g.includes(k) ? 1 : 0), 0) }));
    if (embed) {
      vectors ??= await embed(tools.map((t) => `${t.description} ${(t.examples ?? []).join(" ")}`));
      const [q] = await embed([goal]);
      scores.forEach((s, i) => (s.score += 3 * dot(q, vectors[i])));
    }
    return scores.sort((a, b) => b.score - a.score);
  }

  /** A goal like "load the moons data, then train 200 epochs" becomes one step per clause. */
  async function run(goal, onStep = () => {}) {
    const clauses = goal.split(/\b(?:and then|then|after that|afterwards)\b|;/i).map((c) => c.trim()).filter(Boolean);
    const steps = [];
    for (const clause of clauses) {
      const [best, second] = await rank(clause);
      const step = { goal: clause, tool: best.tool.name, confidence: +(best.score - (second?.score ?? 0)).toFixed(2), args: {}, observation: "" };
      onStep({ ...step, status: "running" });
      try {
        step.args = best.tool.parse?.(clause) ?? {};
        step.observation = await best.tool.run(step.args, clause);
      } catch (e) {
        step.error = e.message;
      }
      steps.push(step);
      onStep({ ...step, status: step.error ? "failed" : "done" });
      if (step.error) break;
    }
    return { steps, answer: steps.filter((s) => !s.error).map((s) => s.observation).join(" ") };
  }

  async function call(tool, args = {}) {
    const t = tools.find((x) => x.name === tool);
    if (!t) throw new Error(`Unknown tool: ${tool}`);
    return t.run(args, "");
  }

  addEventListener("message", async (e) => {
    const m = e.data;
    if (e.origin !== location.origin || m?.jsonrpc !== "2.0" || typeof m.method !== "string" || !m.method.startsWith("agent.")) return;
    const reply = (body) => e.source.postMessage({ jsonrpc: "2.0", id: m.id, ...body }, e.origin);
    try {
      if (m.method === "agent.describe") reply({ result: manifest });
      else if (m.method === "agent.run") reply({ result: await run(String(m.params?.goal ?? "")) });
      else if (m.method === "agent.call") reply({ result: await call(m.params?.tool, m.params?.args) });
      else reply({ error: { code: -32601, message: "Method not found" } });
    } catch (err) {
      reply({ error: { code: -32000, message: err.message } });
    }
  });

  /** The visible console: type a goal, watch the plan and the tool calls. */
  function mount() {
    const card = document.createElement("section");
    card.className = "card agent";
    card.innerHTML = `<h2>Agent service <small>${esc(name)}</small></h2><p>${esc(description)}</p>
      <div class="row"><input type="text" id="agentGoal" aria-label="Goal for the agent" placeholder="Tell the agent what to do…"><button class="primary" id="agentRun">Run agent</button></div>
      <div class="row" id="agentTips">${examples.map((x) => `<button class="tip">${esc(x)}</button>`).join("")}</div>
      <ol id="agentTrace" class="trace"></ol>
      <details><summary>Service contract</summary><p>Other pages on this site can call this agent with <code>postMessage</code>:</p>
      <pre>${esc(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "agent.run", params: { goal: examples[0] ?? "…" } }, null, 2))}</pre>
      <p>Tools it exposes:</p><pre>${esc(JSON.stringify(manifest.tools.map((t) => ({ name: t.name, description: t.description })), null, 2))}</pre></details>`;
    (document.querySelector("footer") ?? document.body).before(card);
    const input = card.querySelector("#agentGoal"), trace = card.querySelector("#agentTrace");
    card.querySelectorAll(".tip").forEach((b) => (b.onclick = () => { input.value = b.textContent; go(); }));
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    card.querySelector("#agentRun").onclick = go;
    async function go() {
      const goal = input.value.trim();
      if (!goal) return;
      trace.replaceChildren();
      const rows = [];
      const result = await run(goal, (s) => {
        const index = s.status === "running" ? rows.length : rows.length - 1;
        const li = rows[index] ?? (rows[index] = trace.appendChild(document.createElement("li")));
        li.className = s.status;
        li.innerHTML = `<b>${esc(s.goal)}</b><span>→ <code>${esc(s.tool)}</code>${Object.keys(s.args).length ? ` <code>${esc(JSON.stringify(s.args))}</code>` : ""}</span>` + (s.status === "running" ? "<em>working…</em>" : `<p>${esc(s.error ? "Failed: " + s.error : String(s.observation).slice(0, 600))}</p>`);
      });
      card.dataset.last = JSON.stringify(result);
    }
  }
  if (ui) mount();
  window.agentService = { manifest, run, call };
  return { manifest, run, call };
}
