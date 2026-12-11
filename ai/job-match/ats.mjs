// Scoring helpers for the CV analyser. Everything here is plain functions so it can be tested without a browser.
export const SKILLS = {
  Backend: { PHP: ["php"], Laravel: ["laravel"], Symfony: ["symfony"], CodeIgniter: ["codeigniter"], "Node.js": ["node.js", "nodejs", "node"], Express: ["express.js", "expressjs"], Python: ["python"], Django: ["django"], Flask: ["flask"], FastAPI: ["fastapi"], Java: ["java"], Spring: ["spring boot", "spring framework"], "C#": ["c#"], ".NET": [".net", "asp.net"], Go: ["golang", "go language", "go programming"], Ruby: ["ruby", "rails"], "REST APIs": ["restful", "rest api", "rest apis", "rest services"], GraphQL: ["graphql"], Microservices: ["microservices", "microservice"] },
  Frontend: { JavaScript: ["javascript", "es6", "ecmascript"], TypeScript: ["typescript"], React: ["react", "react.js"], "Vue.js": ["vue", "vue.js", "vuejs"], Angular: ["angular"], "Next.js": ["next.js", "nextjs"], HTML: ["html", "html5"], CSS: ["css", "css3"], Tailwind: ["tailwind"], Bootstrap: ["bootstrap"], jQuery: ["jquery"], Redux: ["redux"] },
  Data: { MySQL: ["mysql", "mariadb"], PostgreSQL: ["postgresql", "postgres"], MongoDB: ["mongodb", "mongo"], Redis: ["redis"], SQL: ["sql"], Elasticsearch: ["elasticsearch"] },
  "DevOps and cloud": { Docker: ["docker"], Kubernetes: ["kubernetes", "k8s"], AWS: ["aws", "amazon web services"], Azure: ["azure"], GCP: ["gcp", "google cloud"], "CI/CD": ["ci/cd", "cicd", "github actions", "jenkins", "gitlab ci"], Linux: ["linux", "ubuntu"], Nginx: ["nginx"], Terraform: ["terraform"], Git: ["git", "github", "gitlab"] },
  "AI and ML": { "Machine learning": ["machine learning", "ml"], LLMs: ["llm", "llms", "large language model", "large language models"], NLP: ["nlp", "natural language processing"], PyTorch: ["pytorch"], TensorFlow: ["tensorflow"], Embeddings: ["embedding", "embeddings"], RAG: ["rag", "retrieval augmented generation", "retrieval-augmented generation"], OpenAI: ["openai", "gpt"] },
  "Practices and leadership": { Agile: ["agile", "scrum", "kanban"], TDD: ["tdd", "test-driven", "test driven"], Testing: ["testing", "unit tests", "phpunit", "jest", "pytest", "automated tests"], "Code review": ["code review", "code reviews"], Mentoring: ["mentoring", "mentor", "mentored"], Leadership: ["team lead", "leadership", "led a team", "lead a team", "leading a team"] },
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const ALL = Object.entries(SKILLS).flatMap(([category, group]) => Object.entries(group).map(([name, aliases]) => ({ category, name, aliases })));
// a skill word must stand alone: not part of a longer word, but "c#" and ".net" are allowed
const pattern = (alias) => new RegExp(`(?<![a-z0-9+#])${escape(alias)}(?![a-z0-9+#])`, "i");
const PATTERNS = ALL.map((s) => ({ ...s, tests: s.aliases.map(pattern) }));

/** Skills mentioned in a text, with their category. */
export function extractSkills(text) {
  return PATTERNS.filter((s) => s.tests.some((t) => t.test(text))).map(({ category, name }) => ({ category, name }));
}

export function keywordReport(cv, job) {
  const have = new Set(extractSkills(cv).map((s) => s.name)), need = extractSkills(job);
  const matched = need.filter((s) => have.has(s.name)), missing = need.filter((s) => !have.has(s.name));
  const extra = extractSkills(cv).filter((s) => !need.some((n) => n.name === s.name));
  const byCategory = Object.keys(SKILLS).map((category) => {
    const required = need.filter((s) => s.category === category).length;
    return { category, required, matched: matched.filter((s) => s.category === category).length };
  });
  return { matched, missing, extra, coverage: need.length ? matched.length / need.length : 0, byCategory };
}

const VERBS = /^(led|lead|built|build|developed|designed|delivered|created|implemented|managed|improved|reduced|increased|maintained|integrated|refactored|optimi[sz]ed|mentored|ran|wrote|launched|migrated|automated|architected|owned)\b/i;

/** Formatting signals that applicant-tracking systems and recruiters notice. */
export function quality(cv) {
  const rows = cv.split("\n").map((l) => l.replace(/^[\s•\-*]+/, "").trim()).filter(Boolean);
  const words = cv.split(/\s+/).filter(Boolean).length;
  const withNumbers = rows.filter((r) => /\d/.test(r)).length;
  const withVerbs = rows.filter((r) => VERBS.test(r)).length;
  const checks = [
    { ok: words >= 150, text: `Length: ${words} words`, fix: "A CV of 300 to 700 words usually reads best." },
    { ok: rows.length >= 6, text: `${rows.length} lines of content`, fix: "Break experience into short lines, one fact each." },
    { ok: withNumbers / (rows.length || 1) >= 0.25, text: `${withNumbers} lines include a number`, fix: "Add real figures where you have them: team size, years, users, percentages." },
    { ok: withVerbs / (rows.length || 1) >= 0.3, text: `${withVerbs} lines start with an action verb`, fix: "Start lines with verbs such as built, led or improved." },
    { ok: /@/.test(cv) || /linkedin/i.test(cv), text: "Contact details present", fix: "Add an email address or LinkedIn link." },
  ];
  return { checks, score: checks.filter((c) => c.ok).length / checks.length };
}

/** Overall match: meaning-based coverage counts a little more than exact keywords. */
export const overall = (semantic, keyword) => Math.round((0.6 * semantic + 0.4 * keyword) * 100);

/** Honest prompts for a gap. These are questions to ask yourself, never text to paste in unchecked. */
export const advice = (skill) => `Have you really used ${skill}? If so, add one line with what you built and the result. If not, leave it out and consider it a gap to learn.`;

export function report({ score, semantic, keyword, rows, missing, checks }) {
  return [
    `# CV match report`, ``, `Overall match: **${score}%** (meaning ${Math.round(semantic * 100)}%, keywords ${Math.round(keyword * 100)}%)`, ``,
    `## Requirements`, ...rows.map((r) => `- ${r.ok ? "✅" : "⚠️"} ${r.need}${r.ok ? ` (closest CV line: ${r.cv})` : ""}`), ``,
    `## Missing keywords`, ...(missing.length ? missing.map((s) => `- ${s.name}`) : ["- none"]), ``,
    `## Formatting checks`, ...checks.map((c) => `- ${c.ok ? "✅" : "⚠️"} ${c.text}${c.ok ? "" : `: ${c.fix}`}`),
  ].join("\n");
}
