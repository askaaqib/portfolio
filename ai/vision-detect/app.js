import { $, load, run } from "./lib.js";

const view = $("view"), ctx = view.getContext("2d");
const SAMPLE = "https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/cats.jpg";

const detect = (src) => run($("sample"), async () => {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  const scale = Math.min(1, 900 / image.naturalWidth);
  view.width = image.naturalWidth * scale;
  view.height = image.naturalHeight * scale;
  ctx.drawImage(image, 0, 0, view.width, view.height);
  $("out").replaceChildren();

  const model = await load("object-detection", "Xenova/yolos-tiny");
  $("status").textContent = "Looking at the photo…";
  const found = await model(view.toDataURL("image/jpeg"), { threshold: 0.6, percentage: true });
  for (const [i, { label, score, box }] of found.entries()) {
    const color = `hsl(${(i * 67 + 250) % 360} 85% 55%)`;
    const x = box.xmin * view.width, y = box.ymin * view.height;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, (box.xmax - box.xmin) * view.width, (box.ymax - box.ymin) * view.height);
    const text = `${label} ${Math.round(score * 100)}%`;
    ctx.font = "600 15px system-ui";
    ctx.fillRect(x, y, ctx.measureText(text).width + 12, 22);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x + 6, y + 16);
    const li = document.createElement("li");
    li.textContent = text;
    $("out").append(li);
  }
  $("status").textContent = `${found.length} object${found.length === 1 ? "" : "s"} found`;
});

$("sample").onclick = () => detect(SAMPLE);
$("file").onchange = (e) => e.target.files[0] && detect(URL.createObjectURL(e.target.files[0]));
