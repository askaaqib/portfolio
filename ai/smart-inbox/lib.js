import { pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5";

export const $ = (id) => document.getElementById(id);
export const lines = (id) => $(id).value.split("\n").map((s) => s.trim()).filter(Boolean);

let model;
/** Loads the model once, reporting download progress. */
export function load(task, name) {
  model ??= pipeline(task, name, {
    dtype: "q8",
    progress_callback: (p) => p.status === "progress" && ($("status").textContent = `Downloading model… ${Math.round(p.progress)}%`),
  }).catch((e) => { model = undefined; throw e; });
  return model;
}

/** Runs an action with the button disabled and errors shown to the visitor. */
export async function run(button, action) {
  button.disabled = true;
  $("status").textContent = "Working…";
  try {
    await action();
  } catch (e) {
    console.error(e);
    $("status").textContent = "Could not run the model: " + e.message;
  }
  button.disabled = false;
}

export function item(text, score) {
  const li = document.createElement("li");
  const value = document.createElement("span");
  value.className = "score";
  value.textContent = Math.round(score * 100) + "%";
  li.append(value, text);
  const meter = document.createElement("div");
  meter.className = "meter";
  meter.innerHTML = "<i style='width:0'></i>";
  li.append(meter);
  requestAnimationFrame(() => requestAnimationFrame(() => (meter.firstChild.style.width = Math.max(score, 0) * 100 + "%")));
  return li;
}

export async function embed(texts) {
  const extract = await load("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  return (await extract(texts, { pooling: "mean", normalize: true })).tolist();
}
export const similarity = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
