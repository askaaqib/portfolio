import test from "node:test";
import assert from "node:assert";
import { extractSkills, keywordReport, overall, quality, report } from "./ats.mjs";

const names = (t) => extractSkills(t).map((s) => s.name);

test("finds skills by name and alias", () => {
  assert.deepEqual(names("Built APIs with Node.js and Postgres, deployed on k8s").sort(), ["Kubernetes", "Node.js", "PostgreSQL"]);
});
test("symbols in skill names work", () => assert.ok(names("Wrote C# and ASP.NET services, plus CI/CD").includes("C#")));
test("does not match inside longer words", () => {
  assert.deepEqual(names("I am good at javascripting and gold plating, going to the gym"), []);
  assert.ok(!names("Experience with Django").includes("Go"));
  assert.ok(!names("worked on reactive systems").includes("React"));
});
test("everyday words are not skills", () => assert.deepEqual(names("Please rest, then go to the spring fair and express your view"), []));
test("matches 'java' without matching 'javascript'", () => {
  assert.deepEqual(names("javascript only"), ["JavaScript"]);
  assert.deepEqual(names("java only"), ["Java"]);
});
test("keyword coverage counts matched and missing skills", () => {
  const r = keywordReport("PHP Laravel MySQL Docker", "We need PHP, Laravel, Kubernetes and Redis");
  assert.deepEqual(r.matched.map((s) => s.name), ["PHP", "Laravel"]);
  assert.deepEqual(r.missing.map((s) => s.name).sort(), ["Kubernetes", "Redis"]);
  assert.equal(r.coverage, 0.5);
  assert.deepEqual(r.extra.map((s) => s.name).sort(), ["Docker", "MySQL"]);
  assert.equal(r.byCategory.find((c) => c.category === "Backend").required, 2);
});
test("an empty job description gives zero coverage, not a crash", () => assert.equal(keywordReport("PHP", "").coverage, 0));
test("quality checks reward numbers, verbs and contact details", () => {
  const good = "a@b.com\n" + Array.from({ length: 8 }, (_, i) => `- Built ${i + 2} services for 100 users and reduced load time by 30 percent across the platform every quarter`).join("\n") + "\n" + "word ".repeat(120);
  assert.equal(quality(good).checks.filter((c) => !c.ok).length, 0);
  assert.ok(quality("hello").score < 0.5);
});
test("overall score weighs meaning 60 and keywords 40", () => assert.equal(overall(1, 0), 60));
test("the report lists missing keywords", () => assert.match(report({ score: 50, semantic: 0.5, keyword: 0.5, rows: [{ ok: false, need: "Kubernetes" }], missing: [{ name: "Kubernetes" }], checks: [] }), /- Kubernetes/));
