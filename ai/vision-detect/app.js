import { defineAgent, num } from "./agent-sdk.js";
import { $, load, run } from "./lib.js";
import { Tracker } from "./tracker.mjs";

const view = $("view"), ctx = view.getContext("2d"), video = $("video");
const SAMPLE = "https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/cats.jpg";
let tracker = new Tracker(), hidden = new Set(), live = false, last = [], source = null;

const hue = (id) => `hsl(${(id * 67 + 250) % 360} 85% 52%)`;
const threshold = () => $("conf").value / 100;

function frameFrom(el, w, h) {
  const scale = Math.min(1, 900 / w);
  view.width = Math.round(w * scale);
  view.height = Math.round(h * scale);
  ctx.drawImage(el, 0, 0, view.width, view.height);
}

function paint(dets) {
  const blur = $("blur").checked;
  if (blur) for (const d of dets.filter((d) => d.label === "person")) {
    const { x, y, w, h } = rect(d.box);
    const keep = ctx.getImageData(0, 0, 1, 1);
    void keep;
    ctx.save();
    ctx.filter = "blur(18px)";
    ctx.drawImage(view, x, y, w, h, x, y, w, h);
    ctx.restore();
  }
  for (const d of dets) {
    const { x, y, w, h } = rect(d.box), color = hue(d.id);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    if (d.trail?.length > 1) { ctx.beginPath(); d.trail.forEach(([tx, ty]) => ctx.lineTo(tx * view.width, ty * view.height)); ctx.lineWidth = 2; ctx.stroke(); }
    const text = `#${d.id} ${d.label} ${Math.round(d.score * 100)}%`;
    ctx.font = "600 14px system-ui";
    ctx.fillRect(x, Math.max(y - 22, 0), ctx.measureText(text).width + 12, 22);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x + 6, Math.max(y - 6, 16));
  }
}
const rect = (b) => ({ x: b.xmin * view.width, y: b.ymin * view.height, w: (b.xmax - b.xmin) * view.width, h: (b.ymax - b.ymin) * view.height });

function summary(dets) {
  const counts = {};
  dets.forEach((d) => (counts[d.label] = (counts[d.label] ?? 0) + 1));
  $("totals").innerHTML = Object.entries(tracker.totals).map(([k, v]) => `<div class="tot"><span>${k}</span><b>${v} seen · ${counts[k] ?? 0} now</b></div>`).join("") || "<p>Nothing found yet.</p>";
  $("classes").replaceChildren(...Object.keys(tracker.totals).map((k) => Object.assign(document.createElement("span"), { className: "c" + (hidden.has(k) ? " off" : ""), textContent: k, onclick: () => { hidden.has(k) ? hidden.delete(k) : hidden.add(k); summary(dets); } })));
}

async function detectOnce(model) {
  const t0 = performance.now();
  const raw = await model(view.toDataURL("image/jpeg", 0.8), { threshold: threshold(), percentage: true });
  const found = raw.filter((d) => !hidden.has(d.label));
  last = tracker.update(found);
  $("fps").textContent = `${Math.round(performance.now() - t0)} ms per frame`;
  return last;
}

const model = () => load("object-detection", "Xenova/yolos-tiny");

async function photo(src) {
  stopCam();
  tracker = new Tracker();
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  frameFrom(img, img.naturalWidth, img.naturalHeight);
  $("status").textContent = "Looking at the photo…";
  const dets = await detectOnce(await model());
  paint(dets);
  summary(dets);
  $("status").textContent = `${dets.length} object${dets.length === 1 ? "" : "s"} found`;
  $("snap").disabled = false;
}

function stopCam() {
  live = false;
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  $("cam").textContent = "Start webcam";
}

async function webcam() {
  if (live) return stopCam();
  const m = await model();
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640 } });
  await video.play();
  tracker = new Tracker();
  live = true;
  $("cam").textContent = "Stop webcam";
  $("snap").disabled = false;
  while (live) {
    frameFrom(video, video.videoWidth, video.videoHeight);
    const dets = await detectOnce(m);
    if (!live) break;
    paint(dets);
    summary(dets);
    $("status").textContent = "Live. Move around and watch the ids follow you.";
    await new Promise(requestAnimationFrame);
  }
}

$("sample").onclick = () => run($("sample"), () => photo(SAMPLE));
$("file").onchange = (e) => e.target.files[0] && run($("sample"), () => photo(URL.createObjectURL(e.target.files[0])));
$("cam").onclick = () => run($("cam"), webcam).catch(() => {});
$("snap").onclick = () => Object.assign(document.createElement("a"), { href: view.toDataURL("image/png"), download: "detections.png" }).click();
$("conf").oninput = () => ($("confV").textContent = $("conf").value + "%");
$("conf").dispatchEvent(new Event("input"));
window.vision = { get live() { return live; }, get tracker() { return tracker; } };

const seen = () => Object.entries(tracker.totals).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing";
defineAgent({
  id: "vision-studio", name: "Vision agent",
  description: "Detects and counts objects in a photo or live camera, tracks them across frames and can blur people.",
  examples: ["Set confidence to 70 then detect the sample photo", "Blur people then count the cats"],
  tools: [
    { name: "detect_sample", description: "Run detection on the sample photo", keywords: ["detect", "sample", "photo", "find objects", "look at"], input: {}, run: async () => { await photo(SAMPLE); return `Found ${seen()}.`; } },
    { name: "set_confidence", description: "Set the minimum confidence in percent", keywords: ["confidence", "threshold", "sure", "certain"], input: { percent: "number" }, parse: (g) => ({ percent: Math.max(30, Math.min(95, num(g, 60))) }), run: async ({ percent }) => { $("conf").value = percent; $("conf").dispatchEvent(new Event("input")); return `Confidence is now ${percent}%.`; } },
    { name: "privacy", description: "Turn the blur on people on or off", keywords: ["blur", "privacy", "hide people", "anonym"], input: { on: "boolean" }, parse: (g) => ({ on: !/\b(off|disable|stop|show)\b/i.test(g) }), run: async ({ on }) => { $("blur").checked = on; return `Blur on people is ${on ? "on" : "off"}.`; } },
    { name: "count", description: "Say how many objects of each kind have been seen", keywords: ["count", "how many", "total"], input: { label: "string" }, parse: (g) => ({ label: Object.keys(tracker.totals).find((k) => g.toLowerCase().includes(k)) }), run: async ({ label }) => (label ? `${tracker.totals[label]} ${label} seen.` : `Seen so far: ${seen()}.`) },
  ],
});
