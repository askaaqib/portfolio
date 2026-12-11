// A small fully connected network: tanh hidden layers, sigmoid output, trained one example at a time.
export function createNet(sizes, random = Math.random) {
  return sizes.slice(1).map((out, l) => ({
    w: Array.from({ length: out }, () => Array.from({ length: sizes[l] }, () => (random() * 2 - 1) / Math.sqrt(sizes[l]))),
    b: Array(out).fill(0),
  }));
}

export function forward(net, input) {
  const layers = [input];
  net.forEach((layer, l) => {
    const last = l === net.length - 1;
    layers.push(layer.w.map((row, i) => {
      const z = row.reduce((sum, w, j) => sum + w * layers[l][j], layer.b[i]);
      return last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z);
    }));
  });
  return layers;
}

/** Backpropagation with cross-entropy loss. Returns the loss before the update. */
export function train(net, input, target, rate = 0.03) {
  const a = forward(net, input);
  const out = a[a.length - 1][0];
  let delta = [out - target];
  for (let l = net.length - 1; l >= 0; l--) {
    const { w, b } = net[l];
    const next = a[l].map((v, j) => (l ? (1 - v * v) * w.reduce((s, row, i) => s + row[j] * delta[i], 0) : 0));
    w.forEach((row, i) => {
      row.forEach((_, j) => (row[j] -= rate * delta[i] * a[l][j]));
      b[i] -= rate * delta[i];
    });
    delta = next;
  }
  return -Math.log(Math.max(target ? out : 1 - out, 1e-9));
}

export const features = (x, y) => [x, y, x * x, y * y, x * y, Math.sin(3 * x), Math.sin(3 * y)];

export function makeData(kind, n = 220, random = Math.random) {
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2;
    let x, y;
    if (kind === "circle") {
      const r = label ? random() * 0.45 : 0.65 + random() * 0.3, t = random() * Math.PI * 2;
      [x, y] = [r * Math.cos(t), r * Math.sin(t)];
    } else if (kind === "xor") {
      [x, y] = [random() * 1.8 - 0.9, random() * 1.8 - 0.9];
      return { x, y, label: x * y > 0 ? 1 : 0 };
    } else {
      const t = (i / n) * 3.4 * Math.PI, r = 0.08 + (i / n) * 0.85;
      const turn = t + label * Math.PI;
      [x, y] = [r * Math.cos(turn) + (random() - 0.5) * 0.05, r * Math.sin(turn) + (random() - 0.5) * 0.05];
    }
    return { x, y, label };
  });
}
