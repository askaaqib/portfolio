import test from "node:test";
import assert from "node:assert";
import { accuracy, createNet, DATASETS, epoch, featurize, forward, fromJSON, gradients, loss, makeData, predict, rng, split, toJSON } from "./nn.mjs";

const FEATS = ["x", "y", "x²", "y²", "xy", "sin x", "sin y"];
const prep = (rows) => ({ X: rows.map((d) => featurize(FEATS, d.x, d.y)), y: rows.map((d) => d.label) });

test("backpropagation matches numerical gradients", () => {
  for (const activation of ["tanh", "sigmoid", "relu"]) {
    const net = createNet([3, 4, 3, 1], { activation, seed: 5 });
    const X = [[0.3, -0.7, 0.2], [0.9, 0.1, -0.4], [-0.5, 0.6, 0.8]], y = [1, 0, 1];
    const analytic = gradients(net, X, y);
    for (const [l, i, j] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
      const h = 1e-5, w = net.layers[l].w[i];
      w[j] += h; const up = loss(net, X, y);
      w[j] -= 2 * h; const down = loss(net, X, y);
      w[j] += h;
      assert.ok(Math.abs((up - down) / (2 * h) - analytic[l].w[i][j]) < 1e-5, `${activation} layer ${l}`);
    }
  }
});

test("same seed gives the same network, different seed does not", () => {
  const a = createNet([2, 3, 1], { seed: 9 }), b = createNet([2, 3, 1], { seed: 9 }), c = createNet([2, 3, 1], { seed: 10 });
  assert.deepEqual(a.layers[0].w, b.layers[0].w);
  assert.notDeepEqual(a.layers[0].w, c.layers[0].w);
});

test("a saved network predicts the same after loading", () => {
  const net = createNet([7, 6, 1], { seed: 3 });
  const copy = fromJSON(toJSON(net));
  assert.equal(predict(net, [1, 2, 3, 4, 5, 6, 7]), predict(copy, [1, 2, 3, 4, 5, 6, 7]));
});

for (const kind of DATASETS) {
  test(`Adam learns "${kind}" and generalises to unseen points`, () => {
    const random = rng(11);
    const { train, test: held } = split(makeData(kind, 320, 0.04, random), 0.7, random);
    const [a, b] = [prep(train), prep(held)];
    const net = createNet([7, 10, 8, 1], { seed: 4 });
    for (let e = 0; e < 220; e++) epoch(net, a.X, a.y, { lr: 0.02, optimizer: "adam", batch: 16 }, random);
    assert.ok(accuracy(net, a.X, a.y) > 0.9, `train ${accuracy(net, a.X, a.y)}`);
    assert.ok(accuracy(net, b.X, b.y) > 0.85, `test ${accuracy(net, b.X, b.y)}`);
  });
}
