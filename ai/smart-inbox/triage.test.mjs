import test from "node:test";
import assert from "node:assert";
import { categorize, duplicates, evaluate, parseCSV, toCSV, urgency } from "./triage.mjs";

test("picks the category with the closest example", () => {
  const r = categorize([1, 0], { A: [[0.2, 0.98]], B: [[0.9, 0.43], [0, 1]] });
  assert.equal(r.best.name, "B");
  assert.ok(r.margin > 0);
});
test("urgency explains itself", () => {
  const u = urgency("URGENT: I was charged twice and I cannot log in", { label: "NEGATIVE", score: 0.99 });
  assert.ok(u.score > 0.8);
  assert.ok(u.reasons.includes("possible money or security issue") && u.reasons.includes("negative tone"));
  assert.ok(urgency("Could you add dark mode?", { label: "POSITIVE", score: 0.9 }).score < 0.2);
});
test("duplicates group near-identical vectors only", () => {
  const g = duplicates([[1, 0], [0.99, 0.14], [0, 1]], 0.9);
  assert.equal(g[0], g[1]);
  assert.notEqual(g[0], g[2]);
});
test("evaluation counts a confusion matrix, accuracy and F1", () => {
  const e = evaluate(["a", "a", "b", "b"], ["a", "b", "b", "b"], ["a", "b"]);
  assert.deepEqual(e.matrix, [[1, 1], [0, 2]]);
  assert.equal(e.accuracy, 0.75);
  assert.equal(e.perClass[0].precision, 1);
  assert.equal(e.perClass[0].recall, 0.5);
  assert.ok(Math.abs(e.perClass[1].f1 - 0.8) < 1e-9);
});
test("CSV handles quotes, commas, a header and CRLF", () => {
  assert.deepEqual(parseCSV('id,message\r\n1,"Hello, ""world"""\r\n2,Second\r\n'), ['Hello, "world"', "Second"]);
  assert.deepEqual(parseCSV("one\ntwo"), ["one", "two"]);
});
test("CSV round trip", () => assert.deepEqual(parseCSV(toCSV([["message"], ['a, "b"'], ["c"]])), ['a, "b"', "c"]));
