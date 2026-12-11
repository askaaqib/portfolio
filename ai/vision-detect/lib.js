import { pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5";

export const $ = (id) => document.getElementById(id);
export const lines = (id) => $(id).value.split("\n").map((s) => s.trim()).filter(Boolean);
export const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const models = new Map();
/** Loads each model once and reports download progress. A failed load can be retried. */
export function load(task, name, options = {}) {
  const key = task + name;
  if (!models.has(key)) {
    const p = pipeline(task, name, {
      dtype: "q8",
      ...options,
      progress_callback: (e) => e.status === "progress" && $("status") && ($("status").textContent = `Downloading ${name.split("/")[1]}… ${Math.round(e.progress)}%`),
    }).catch((e) => { models.delete(key); throw e; });
    models.set(key, p);
  }
  return models.get(key);
}

/** Runs an action with the button disabled and shows errors to the visitor instead of failing silently. */
export async function run(button, action) {
  button.disabled = true;
  $("status").textContent = "Working…";
  try { await action(); } catch (e) { console.error(e); $("status").textContent = "Could not run the model: " + e.message; }
  button.disabled = false;
}

export function item(text, score, html = false) {
  const li = document.createElement("li");
  const value = Object.assign(document.createElement("span"), { className: "score", textContent: Math.round(score * 100) + "%" });
  const body = document.createElement("span");
  body[html ? "innerHTML" : "textContent"] = text;
  li.append(value, body);
  const meter = document.createElement("div");
  meter.className = "meter";
  meter.innerHTML = "<i style='width:0'></i>";
  li.append(meter);
  requestAnimationFrame(() => requestAnimationFrame(() => (meter.firstChild.style.width = Math.min(Math.max(score, 0), 1) * 100 + "%")));
  return li;
}

export async function embed(texts) {
  const extract = await load("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  return (await extract(texts, { pooling: "mean", normalize: true })).tolist();
}
export const similarity = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
