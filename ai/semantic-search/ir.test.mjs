import test from "node:test";
import assert from "node:assert";
import { bm25, chunk, hybrid, pca2, rank, tokenize } from "./ir.mjs";

test("chunks keep whole sentences and stay near the size limit", () => {
  const text = Array.from({ length: 12 }, (_, i) => `Sentence number ${i} has exactly seven words here.`).join(" ");
  const out = chunk(text, { size: 20, overlap: 1 });
  assert.ok(out.length > 3);
  out.forEach((c) => { assert.ok(c.endsWith(".")); assert.ok(c.split(" ").length <= 20); });
  assert.ok(out[1].startsWith(out[0].split(". ").at(-1)), "overlap repeats the last sentence");
});

test("stop words are dropped when tokenising", () => assert.deepEqual(tokenize("How do I reset the password?"), ["reset", "password"]));

test("BM25 puts the chunk with the rare keyword first", () => {
  const chunks = ["Our office hours are nine to five.", "Refunds are issued within five days.", "Parking is free for staff."];
  assert.equal(rank(bm25(chunks)("refunds"))[0].index, 1);
});

test("a rare word outweighs a common one", () => {
  const score = bm25(["alpha beta", "alpha gamma", "alpha delta zeta"])("alpha zeta");
  assert.ok(score[2] > score[0]);
});

test("hybrid ranking can rescue a chunk that only one method found", () => {
  const out = hybrid([0.9, 0.2, 0.1], [0, 0, 5]);
  assert.equal(rank(out)[0].index, 0);
  assert.ok(out[2] > out[1]);
});

test("PCA separates two clusters along the first axis", () => {
  const A = Array.from({ length: 10 }, (_, i) => [5 + i * 0.01, 0, 0.1 * i, 1]), B = Array.from({ length: 10 }, (_, i) => [-5 - i * 0.01, 0.1, 0.1 * i, 1]);
  const { points } = pca2([...A, ...B]);
  const sign = Math.sign(points[0][0]);
  assert.ok(points.slice(0, 10).every((p) => Math.sign(p[0]) === sign));
  assert.ok(points.slice(10).every((p) => Math.sign(p[0]) === -sign));
});
