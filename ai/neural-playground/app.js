import { createNet, features, forward, makeData, train } from "./nn.mjs";

const $ = (id) => document.getElementById(id);
const board = $("board").getContext("2d"), curve = $("curve").getContext("2d");
let kind = "spiral", net, data, epoch, history, running = false;

function reset() {
  net = createNet([7, 10, 10, 1]);
  data = makeData(kind);
  epoch = 0;
  history = [];
  $("loss").textContent = $("acc").textContent = "-";
  draw();
}

function draw() {
  const cells = 55, size = 440 / cells;
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      const p = forward(net, features((i / cells) * 2 - 1, (j / cells) * 2 - 1)).at(-1)[0];
      board.fillStyle = `hsl(${215 + p * 120} 90% ${92 - Math.abs(p - 0.5) * 36}%)`;
      board.fillRect(i * size, j * size, size + 1, size + 1);
    }
  for (const d of data) {
    board.beginPath();
    board.arc((d.x + 1) * 220, (d.y + 1) * 220, 4.5, 0, 7);
    board.fillStyle = d.label ? "#e0267a" : "#0a6cff";
    board.fill();
    board.strokeStyle = "#fff";
    board.stroke();
  }
  $("epoch").textContent = epoch;
  curve.clearRect(0, 0, 420, 120);
  curve.beginPath();
  history.forEach((v, i) => curve.lineTo((i / Math.max(history.length - 1, 1)) * 420, 115 - Math.min(v, 1) * 110));
  curve.strokeStyle = "#6d4aff";
  curve.lineWidth = 2.5;
  curve.stroke();
}

function tick() {
  if (!running) return;
  let loss = 0;
  for (let e = 0; e < 10; e++, epoch++) for (const d of data) loss += train(net, features(d.x, d.y), d.label);
  loss /= data.length * 10;
  history.push(loss);
  const right = data.filter((d) => (forward(net, features(d.x, d.y)).at(-1)[0] > 0.5 ? 1 : 0) === d.label).length;
  $("loss").textContent = loss.toFixed(3);
  $("acc").textContent = Math.round((right / data.length) * 100) + "%";
  draw();
  requestAnimationFrame(tick);
}

for (const name of ["spiral", "circle", "xor"]) {
  const b = document.createElement("button");
  b.textContent = name;
  b.className = name === kind ? "on" : "";
  b.onclick = () => {
    kind = name;
    [...$("sets").children].forEach((c) => (c.className = c === b ? "on" : ""));
    reset();
  };
  $("sets").append(b);
}
$("play").onclick = () => {
  running = !running;
  $("play").textContent = running ? "Pause" : "Train";
  tick();
};
$("reset").onclick = reset;
reset();
