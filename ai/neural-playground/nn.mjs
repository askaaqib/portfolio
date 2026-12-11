// A small neural-network library: dense layers, tanh/relu/sigmoid, SGD or Adam, L2 regularisation, mini-batches.
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const ACT = {
  tanh: { f: Math.tanh, d: (y) => 1 - y * y },
  relu: { f: (z) => (z > 0 ? z : 0), d: (y) => (y > 0 ? 1 : 0) },
  sigmoid: { f: (z) => 1 / (1 + Math.exp(-z)), d: (y) => y * (1 - y) },
};
export const activations = Object.keys(ACT);

/** sizes = [inputs, ...hidden, 1]. He/Xavier-style initial weights, seeded so runs can be reproduced. */
export function createNet(sizes, { activation = "tanh", seed = 1 } = {}) {
  const random = rng(seed);
  const scale = activation === "relu" ? 2 : 1;
  return {
    sizes: [...sizes],
    activation,
    step: 0,
    layers: sizes.slice(1).map((out, l) => ({
      w: Array.from({ length: out }, () => Array.from({ length: sizes[l] }, () => (random() * 2 - 1) * Math.sqrt((3 * scale) / sizes[l]))),
      b: Array(out).fill(0),
      mw: Array.from({ length: out }, () => Array(sizes[l]).fill(0)),
      vw: Array.from({ length: out }, () => Array(sizes[l]).fill(0)),
      mb: Array(out).fill(0),
      vb: Array(out).fill(0),
    })),
  };
}

/** Returns the activations of every layer; the last value is the probability of class 1. */
export function forward(net, input) {
  const { f } = ACT[net.activation];
  const out = [input];
  net.layers.forEach((layer, l) => {
    const last = l === net.layers.length - 1;
    out.push(layer.w.map((row, i) => {
      let z = layer.b[i];
      for (let j = 0; j < row.length; j++) z += row[j] * out[l][j];
      return last ? 1 / (1 + Math.exp(-z)) : f(z);
    }));
  });
  return out;
}

export const predict = (net, input) => forward(net, input).at(-1)[0];

/** Mean cross-entropy over a data set. */
export function loss(net, X, y) {
  let total = 0;
  X.forEach((x, i) => {
    const p = Math.min(Math.max(predict(net, x), 1e-9), 1 - 1e-9);
    total -= y[i] ? Math.log(p) : Math.log(1 - p);
  });
  return total / X.length;
}

export function accuracy(net, X, y) {
  return X.filter((x, i) => (predict(net, x) > 0.5 ? 1 : 0) === y[i]).length / (X.length || 1);
}

/** Gradients of the mean cross-entropy loss, by backpropagation. Same shape as the layers. */
export function gradients(net, X, y) {
  const { d } = ACT[net.activation];
  const grads = net.layers.map((layer) => ({ w: layer.w.map((r) => r.map(() => 0)), b: layer.b.map(() => 0) }));
  X.forEach((x, n) => {
    const a = forward(net, x);
    let delta = [a.at(-1)[0] - y[n]];
    for (let l = net.layers.length - 1; l >= 0; l--) {
      const { w } = net.layers[l];
      grads[l].w.forEach((row, i) => {
        row.forEach((_, j) => (row[j] += (delta[i] * a[l][j]) / X.length));
        grads[l].b[i] += delta[i] / X.length;
      });
      if (l) delta = a[l].map((v, j) => d(v) * w.reduce((s, row, i) => s + row[j] * delta[i], 0));
    }
  });
  return grads;
}

/** One optimiser step on a mini-batch. */
export function update(net, X, y, { lr = 0.03, l2 = 0, optimizer = "adam" } = {}) {
  const grads = gradients(net, X, y);
  net.step++;
  const [b1, b2, eps] = [0.9, 0.999, 1e-8];
  net.layers.forEach((layer, l) => {
    layer.w.forEach((row, i) => row.forEach((value, j) => {
      const g = grads[l].w[i][j];
      if (optimizer === "sgd") row[j] = value - lr * (g + l2 * value);
      else {
        layer.mw[i][j] = b1 * layer.mw[i][j] + (1 - b1) * (g + l2 * value);
        layer.vw[i][j] = b2 * layer.vw[i][j] + (1 - b2) * (g + l2 * value) ** 2;
        row[j] = value - (lr * (layer.mw[i][j] / (1 - b1 ** net.step))) / (Math.sqrt(layer.vw[i][j] / (1 - b2 ** net.step)) + eps);
      }
    }));
    layer.b.forEach((value, i) => {
      const g = grads[l].b[i];
      if (optimizer === "sgd") layer.b[i] = value - lr * g;
      else {
        layer.mb[i] = b1 * layer.mb[i] + (1 - b1) * g;
        layer.vb[i] = b2 * layer.vb[i] + (1 - b2) * g * g;
        layer.b[i] = value - (lr * (layer.mb[i] / (1 - b1 ** net.step))) / (Math.sqrt(layer.vb[i] / (1 - b2 ** net.step)) + eps);
      }
    });
  });
}

/** One pass over the data in shuffled mini-batches. Returns the mean batch loss. */
export function epoch(net, X, y, options = {}, random = Math.random) {
  const order = X.map((_, i) => i).sort(() => random() - 0.5);
  const size = options.batch ?? 16;
  for (let s = 0; s < order.length; s += size) {
    const part = order.slice(s, s + size);
    update(net, part.map((i) => X[i]), part.map((i) => y[i]), options);
  }
  return loss(net, X, y);
}

export const FEATURES = {
  x: (x) => x,
  y: (_, y) => y,
  "x²": (x) => x * x,
  "y²": (_, y) => y * y,
  xy: (x, y) => x * y,
  "sin x": (x) => Math.sin(3 * x),
  "sin y": (_, y) => Math.sin(3 * y),
};
export const featurize = (names, x, y) => names.map((n) => FEATURES[n](x, y));

export const DATASETS = ["spiral", "circle", "xor", "moons", "blobs"];
export function makeData(kind, n = 240, noise = 0.05, random = Math.random) {
  const g = () => (random() + random() + random() - 1.5) * 0.8;
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2;
    if (kind === "circle") {
      const r = label ? random() * 0.45 : 0.68 + random() * 0.25, t = random() * Math.PI * 2;
      return { x: r * Math.cos(t) + g() * noise, y: r * Math.sin(t) + g() * noise, label };
    }
    if (kind === "xor") {
      const x = random() * 1.8 - 0.9, y = random() * 1.8 - 0.9;
      return { x: x + g() * noise, y: y + g() * noise, label: x * y > 0 ? 1 : 0 };
    }
    if (kind === "moons") {
      const t = random() * Math.PI;
      const [mx, my] = label ? [1 - Math.cos(t), 0.5 - Math.sin(t)] : [Math.cos(t), Math.sin(t)];
      return { x: (mx - 0.5) * 0.8 + g() * noise, y: (my - 0.25) * 1.1 + g() * noise, label };
    }
    if (kind === "blobs") {
      const cx = label ? 0.45 : -0.45, cy = label ? 0.4 : -0.4;
      return { x: cx + g() * 0.55, y: cy + g() * 0.55, label };
    }
    const t = (i / n) * 3.4 * Math.PI, r = 0.08 + (i / n) * 0.85, turn = t + label * Math.PI;
    return { x: r * Math.cos(turn) + g() * noise, y: r * Math.sin(turn) + g() * noise, label };
  });
}

/** Splits into training and test sets so the test accuracy shows real generalisation. */
export function split(data, ratio = 0.7, random = Math.random) {
  const shuffled = [...data].sort(() => random() - 0.5), cut = Math.floor(shuffled.length * ratio);
  return { train: shuffled.slice(0, cut), test: shuffled.slice(cut) };
}

export const toJSON = (net) => JSON.stringify({ sizes: net.sizes, activation: net.activation, w: net.layers.map((l) => l.w), b: net.layers.map((l) => l.b) });
export function fromJSON(text) {
  const { sizes, activation, w, b } = JSON.parse(text);
  const net = createNet(sizes, { activation });
  net.layers.forEach((layer, l) => ((layer.w = w[l]), (layer.b = b[l])));
  return net;
}
