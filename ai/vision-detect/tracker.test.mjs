import test from "node:test";
import assert from "node:assert";
import { iou, Tracker } from "./tracker.mjs";

const box = (x, y, w = 100, h = 100) => ({ xmin: x, ymin: y, xmax: x + w, ymax: y + h });
const det = (label, b) => ({ label, score: 0.9, box: b });

test("overlap is 1 for identical boxes and 0 for distant ones", () => {
  assert.equal(iou(box(0, 0), box(0, 0)), 1);
  assert.equal(iou(box(0, 0), box(500, 500)), 0);
  assert.ok(Math.abs(iou(box(0, 0), box(50, 0)) - 1 / 3) < 1e-9);
});
test("an object keeps its id while it moves", () => {
  const t = new Tracker();
  const ids = [0, 10, 20, 30].map((x) => t.update([det("cat", box(x, 0))])[0].id);
  assert.deepEqual(ids, [1, 1, 1, 1]);
  assert.equal(t.totals.cat, 1);
});
test("two objects keep separate ids and a new one gets a new id", () => {
  const t = new Tracker();
  t.update([det("cat", box(0, 0)), det("cat", box(400, 0))]);
  const out = t.update([det("cat", box(404, 0)), det("cat", box(4, 0)), det("cat", box(800, 0))]);
  assert.deepEqual(out.map((d) => d.id), [2, 1, 3]);
  assert.equal(t.totals.cat, 3);
});
test("different labels never share a track", () => {
  const t = new Tracker();
  t.update([det("cat", box(0, 0))]);
  assert.equal(t.update([det("dog", box(0, 0))])[0].id, 2);
});
test("a track survives a short gap but expires after a long one", () => {
  const t = new Tracker({ maxMissed: 2 });
  t.update([det("cup", box(0, 0))]);
  t.update([]); t.update([]);
  assert.equal(t.update([det("cup", box(2, 0))])[0].id, 1);
  t.update([]); t.update([]); t.update([]);
  assert.equal(t.update([det("cup", box(2, 0))])[0].id, 2);
});
