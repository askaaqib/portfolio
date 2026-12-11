import { defineAgent, num, pick } from "./agent-sdk.js";
import { accuracy, activations, createNet, DATASETS, epoch, featurize, FEATURES, forward, fromJSON, loss, makeData, predict, rng, split, toJSON } from "./nn.mjs";

const $ = (id) => document.getElementById(id);
const board = $("board").getContext("2d"), graph = $("graph").getContext("2d"), curve = $("curve").getContext("2d");
const S = { kind: "spiral", feats: ["x", "y", "x²", "y²", "sin x", "sin y"], hidden: [8, 6], act: "tanh", noise: 0.04, add: 0, running: false, hover: [0, 0] };
let net, train, test, losses, epochN, random, extra = [];

const settings = () => ({ lr: 10 ** +$("lr").value, l2: +$("l2").value, optimizer: $("opt").value, batch: 16 });
const prep = (rows) => ({ X: rows.map((d) => featurize(S.feats, d.x, d.y)), y: rows.map((d) => d.label) });

function build() {
  random = rng(7);
  const data = [...makeData(S.kind, 240, S.noise, random), ...extra];
  ({ train, test } = split(data, 0.7, random));
  net = createNet([S.feats.length, ...S.hidden, 1], { activation: S.act, seed: 3 });
  losses = [];
  epochN = 0;
  $("shape").textContent = [S.feats.length, ...S.hidden, 1].join(" → ");
  widths();
  paint();
}

function widths() {
  $("widths").replaceChildren(...S.hidden.map((n, i) => {
    const input = Object.assign(document.createElement("input"), { type: "number", min: 1, max: 12, value: n, className: "w" });
    input.setAttribute("aria-label", `Neurons in layer ${i + 1}`);
    input.onchange = () => { S.hidden[i] = Math.max(1, Math.min(12, +input.value || 1)); build(); };
    return input;
  }));
}

function color(p, light = 90) { return `hsl(${215 + p * 135} 90% ${light - Math.abs(p - 0.5) * 38}%)`; }

function paintBoard() {
  const cells = 52, size = 520 / cells, a = prep([]);
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    board.fillStyle = color(predict(net, featurize(S.feats, (i / cells) * 2 - 1, (j / cells) * 2 - 1)));
    board.fillRect(i * size, j * size, size + 1, size + 1);
  }
  for (const [set, ring] of [[train, false], [test, true]]) for (const d of set) {
    board.beginPath();
    board.arc((d.x + 1) * 260, (d.y + 1) * 260, ring ? 5 : 4.5, 0, 7);
    board.fillStyle = ring ? "#fff" : d.label ? "#e0267a" : "#0a6cff";
    board.fill();
    board.lineWidth = ring ? 2.4 : 1.5;
    board.strokeStyle = ring ? (d.label ? "#e0267a" : "#0a6cff") : "#fff";
    board.stroke();
  }
}

function paintGraph() {
  graph.clearRect(0, 0, 980, 300);
  const sizes = net.sizes, act = forward(net, featurize(S.feats, ...S.hover));
  const pos = sizes.map((n, l) => Array.from({ length: n }, (_, i) => [60 + (l * 860) / (sizes.length - 1), 150 + (i - (n - 1) / 2) * Math.min(34, 260 / n)]));
  net.layers.forEach((layer, l) => layer.w.forEach((row, i) => row.forEach((w, j) => {
    graph.beginPath();
    graph.moveTo(...pos[l][j]);
    graph.lineTo(...pos[l + 1][i]);
    graph.strokeStyle = w > 0 ? `rgba(10,108,255,${Math.min(Math.abs(w) * 0.5, 0.85)})` : `rgba(224,38,122,${Math.min(Math.abs(w) * 0.5, 0.85)})`;
    graph.lineWidth = Math.min(Math.abs(w) * 1.6, 5);
    graph.stroke();
  })));
  pos.forEach((col, l) => col.forEach(([x, y], i) => {
    graph.beginPath();
    graph.arc(x, y, 11, 0, 7);
    const v = act[l][i], p = l === 0 ? 0.5 + Math.tanh(v) / 2 : l === sizes.length - 1 ? v : act[l][i] / 2 + 0.5;
    graph.fillStyle = color(Math.min(Math.max(p, 0), 1), 82);
    graph.fill();
    graph.strokeStyle = "#fff";
    graph.lineWidth = 2.5;
    graph.stroke();
    if (l === 0) { graph.fillStyle = "#566079"; graph.font = "12px system-ui"; graph.textAlign = "right"; graph.fillText(S.feats[i], x - 16, y + 4); }
  }));
}

function paintCurve() {
  curve.clearRect(0, 0, 980, 170);
  const max = Math.max(0.8, ...losses.flatMap((l) => [l.t, l.v]));
  for (const [key, c] of [["t", "#6d4aff"], ["v", "#f59e0b"]]) {
    curve.beginPath();
    losses.forEach((l, i) => curve.lineTo((i / Math.max(losses.length - 1, 1)) * 980, 160 - (Math.min(l[key], max) / max) * 150));
    curve.strokeStyle = c;
    curve.lineWidth = 2.5;
    curve.stroke();
  }
}

function stats() {
  const [a, b] = [prep(train), prep(test)];
  const l = { t: loss(net, a.X, a.y), v: loss(net, b.X, b.y) };
  losses.push(l);
  $("epoch").textContent = epochN;
  $("tl").textContent = l.t.toFixed(3);
  $("vl").textContent = l.v.toFixed(3);
  $("ta").textContent = Math.round(accuracy(net, a.X, a.y) * 100) + "%";
  $("va").textContent = Math.round(accuracy(net, b.X, b.y) * 100) + "%";
}

function paint() { paintBoard(); paintGraph(); paintCurve(); }

function step(n = 1) {
  const a = prep(train);
  for (let e = 0; e < n; e++, epochN++) epoch(net, a.X, a.y, settings(), random);
  stats();
  paint();
}

function tick() {
  if (!S.running) return;
  step(2);
  requestAnimationFrame(tick);
}

// controls
for (const name of DATASETS) {
  const b = Object.assign(document.createElement("button"), { textContent: name, className: name === S.kind ? "on" : "" });
  b.onclick = () => { S.kind = name; extra = []; [...$("sets").children].forEach((c) => (c.className = c === b ? "on" : "")); build(); };
  $("sets").append(b);
}
for (const name of Object.keys(FEATURES)) {
  const b = Object.assign(document.createElement("button"), { textContent: name, className: "chip" + (S.feats.includes(name) ? " on" : "") });
  b.onclick = () => {
    const on = S.feats.includes(name);
    if (on && S.feats.length === 1) return;
    S.feats = Object.keys(FEATURES).filter((f) => (f === name ? !on : S.feats.includes(f)));
    b.className = "chip" + (on ? "" : " on");
    build();
  };
  $("feats").append(b);
}
activations.forEach((a) => $("act").append(new Option(a, a, false, a === S.act)));
$("act").onchange = () => { S.act = $("act").value; build(); };
$("opt").onchange = () => build();
$("noise").oninput = () => { S.noise = $("noise").value / 100; $("noiseV").textContent = S.noise.toFixed(2); };
$("noise").onchange = build;
$("lr").oninput = () => ($("lrV").textContent = (10 ** +$("lr").value).toFixed(3));
$("l2").oninput = () => ($("l2V").textContent = (+$("l2").value).toFixed(3));
["noise", "lr", "l2"].forEach((id) => $(id).dispatchEvent(new Event("input")));
$("moreL").onclick = () => { if (S.hidden.length < 5) { S.hidden.push(6); build(); } };
$("lessL").onclick = () => { if (S.hidden.length > 0) { S.hidden.pop(); build(); } };
$("play").onclick = () => { S.running = !S.running; $("play").textContent = S.running ? "Pause" : "Train"; tick(); };
$("one").onclick = () => step(1);
$("reset").onclick = build;
$("clear").onclick = () => { extra = []; build(); };
[0, 1].forEach((k) => ($(`add${k}`).onclick = () => { S.add = k; $("add0").className = k ? "" : "on"; $("add1").className = k ? "on" : ""; }));
$("board").addEventListener("click", (e) => {
  const r = $("board").getBoundingClientRect();
  extra.push({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1, label: S.add });
  const keep = net;
  const point = extra.at(-1);
  (extra.length % 3 === 0 ? test : train).push(point);
  paint();
  void keep;
});
$("board").addEventListener("pointermove", (e) => {
  const r = $("board").getBoundingClientRect();
  S.hover = [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
  paintGraph();
});
$("save").onclick = () => {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([toJSON(net)], { type: "application/json" })), download: "network.json" });
  a.click();
};
$("load").onclick = () => {
  const input = Object.assign(document.createElement("input"), { type: "file", accept: ".json" });
  input.onchange = async () => {
    try {
      net = fromJSON(await input.files[0].text());
      S.hidden = net.sizes.slice(1, -1);
      S.feats = Object.keys(FEATURES).slice(0, net.sizes[0]);
      $("shape").textContent = net.sizes.join(" → ");
      widths();
      stats();
      paint();
    } catch { $("hint").textContent = "That file is not a saved network."; }
  };
  input.click();
};
build();
window.lab = { step, get net() { return net; } };

const frame = () => new Promise(requestAnimationFrame);
const status = () => `After ${epochN} epochs: training accuracy ${$("ta").textContent}, test accuracy ${$("va").textContent}, test loss ${$("vl").textContent}.`;
defineAgent({
  id: "neural-lab", name: "Neural Lab agent",
  description: "Chooses data, designs the network, trains it and reports accuracy on points it has never seen.",
  examples: ["Use the moons data then 2 layers of 8 neurons then train 200 epochs", "Train the spiral for 300 epochs"],
  tools: [
    { name: "set_dataset", description: "Choose a dataset: spiral, circle, xor, moons or blobs", keywords: ["dataset", "data", "spiral", "circle", "xor", "moons", "blobs"], input: { kind: "string" },
      parse: (g) => ({ kind: pick(g, DATASETS) ?? "spiral" }),
      run: async ({ kind }) => { [...$("sets").children].find((b) => b.textContent === kind).click(); return `Dataset is now ${kind}: ${train.length} training and ${test.length} test points.`; } },
    { name: "set_network", description: "Set the number of hidden layers and neurons per layer", keywords: ["layer", "layers", "neurons", "network", "hidden", "architecture"], input: { layers: "number", neurons: "number" },
      parse: (g) => ({ layers: +(g.match(/(\d+)\s*(?:hidden )?layers?/i)?.[1] ?? 2), neurons: +(g.match(/(\d+)\s*neurons?/i)?.[1] ?? g.match(/layers? of (\d+)/i)?.[1] ?? 8) }),
      run: async ({ layers, neurons }) => { S.hidden = Array(Math.max(1, Math.min(5, layers))).fill(Math.max(1, Math.min(12, neurons))); build(); return `Network is now ${$("shape").textContent}.`; } },
    { name: "train", description: "Train the network for a number of epochs", keywords: ["train", "learn", "epochs", "fit"], input: { epochs: "number" },
      parse: (g) => ({ epochs: Math.min(1000, +(g.match(/(\d+)\s*epochs?/i)?.[1] ?? g.match(/for (\d+)/i)?.[1] ?? 150)) }),
      run: async ({ epochs }) => { S.running = false; for (let done = 0; done < epochs; done += 4) { step(4); await frame(); } return status(); } },
    { name: "report", description: "Report current accuracy and loss", keywords: ["report", "accuracy", "result", "status", "how well"], input: {}, run: async () => status() },
  ],
});
