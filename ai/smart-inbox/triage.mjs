// Support-inbox triage logic. Kept free of browser code so every function can be tested.
export const CATEGORIES = {
  Billing: { examples: ["I was charged twice for the same order.", "Please refund the extra payment on my card.", "My invoice shows the wrong amount."], reply: "Sorry about the billing trouble. I have asked our finance team to check the charge and we will confirm the correction within two working days." },
  "Bug report": { examples: ["The app crashes every time I open the camera.", "The page freezes when I press save.", "Search returns an error message instead of results."], reply: "Thanks for the detailed report. We could reproduce this on our side and have passed it to the engineers. Does it still happen after updating to the latest version?" },
  "Feature request": { examples: ["It would be great to have a dark mode.", "Can you add an export to spreadsheet option?", "Please let us sign in with a fingerprint."], reply: "Thank you for the suggestion. I have added it to our ideas list, and requests with the most votes are reviewed every month." },
  Shipping: { examples: ["My parcel has not arrived yet.", "The tracking page has shown the same status for a week.", "The courier left my package at the wrong address."], reply: "Sorry the delivery has gone wrong. I am contacting the carrier now and will send you an update within one working day." },
  "Account access": { examples: ["I cannot log in to my account.", "The password reset email never arrives.", "My account got locked after too many attempts."], reply: "Let's get you back in. I have sent a secure reset link to the email on file. If it does not arrive in ten minutes, reply here and we will verify you another way." },
};

/** Messages the categories have never seen, with the right answer. Used to measure accuracy honestly. */
export const BENCHMARK = [
  ["There is an unexpected fee on my statement.", "Billing"], ["I need a receipt for my last purchase.", "Billing"], ["You took money from my bank twice this month.", "Billing"], ["Can I get my subscription payment returned?", "Billing"], ["The discount code was not applied at checkout and I paid full price.", "Billing"],
  ["Uploading a photo makes the whole screen go black.", "Bug report"], ["Notifications show up hours late.", "Bug report"], ["The button does nothing when I tap it.", "Bug report"], ["Everything is slow and sometimes the program quits.", "Bug report"], ["I get an error 500 when opening my profile.", "Bug report"],
  ["Would you consider adding support for multiple languages?", "Feature request"], ["I wish there was a way to schedule messages.", "Feature request"], ["A widget for the home screen would be fantastic.", "Feature request"], ["Please add keyboard shortcuts.", "Feature request"], ["It would help if reports could be shared as PDF.", "Feature request"],
  ["The delivery driver never came, even though I was home.", "Shipping"], ["My order shows delivered but there is nothing at my door.", "Shipping"], ["How long will shipping to Canada take?", "Shipping"], ["The box arrived crushed and wet.", "Shipping"], ["I want to change the delivery address before it ships.", "Shipping"],
  ["I forgot my password and the link does not work.", "Account access"], ["Someone else may have accessed my account.", "Account access"], ["I can't sign in after changing my phone number.", "Account access"], ["Please delete my account and my data.", "Account access"], ["The verification code never reaches my phone.", "Account access"],
];

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

/** Scores each category by its closest example. Returns the categories best first, with a margin over the runner-up. */
export function categorize(vector, exampleVectors) {
  const ranked = Object.entries(exampleVectors).map(([name, vs]) => ({ name, score: Math.max(...vs.map((v) => dot(vector, v))) })).sort((a, b) => b.score - a.score);
  return { best: ranked[0], margin: ranked[0].score - (ranked[1]?.score ?? 0), ranked };
}

const URGENT = [[/\b(urgent|asap|immediately|right now|emergency)\b/i, 0.35, "asks for speed"], [/\b(twice|double|unauthori[sz]ed|fraud|hacked|accessed my account)\b/i, 0.35, "possible money or security issue"], [/\b(cannot|can't|unable|locked|never (arrives?|reaches?|came))\b/i, 0.2, "blocked from using the service"], [/\b(crash|crashes|error|freezes|black)\b/i, 0.15, "something is broken"], [/\b(week|days|still|again|third time)\b/i, 0.15, "has been going on a while"]];
/** Urgency from wording and sentiment. The reasons are returned so a person can see why. */
export function urgency(text, sentiment) {
  const reasons = [];
  let score = 0.1;
  for (const [re, weight, why] of URGENT) if (re.test(text)) { score += weight; reasons.push(why); }
  if (sentiment?.label === "NEGATIVE") { score += 0.25 * sentiment.score; reasons.push("negative tone"); }
  return { score: Math.min(score, 1), reasons };
}

/** Groups near-identical messages (union-find over a similarity threshold). */
export function duplicates(vectors, threshold = 0.85) {
  const parent = vectors.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < vectors.length; i++) for (let j = i + 1; j < vectors.length; j++) if (dot(vectors[i], vectors[j]) >= threshold) parent[find(j)] = find(i);
  return vectors.map((_, i) => find(i));
}

export function evaluate(truth, predicted, labels) {
  const matrix = labels.map((t) => labels.map((p) => truth.filter((x, i) => x === t && predicted[i] === p).length));
  const perClass = labels.map((label, k) => {
    const tp = matrix[k][k], fp = labels.reduce((s, _, r) => s + (r === k ? 0 : matrix[r][k]), 0), fn = matrix[k].reduce((s, v, c) => s + (c === k ? 0 : v), 0);
    const precision = tp / (tp + fp || 1), recall = tp / (tp + fn || 1);
    return { label, precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0 };
  });
  return { matrix, perClass, accuracy: truth.filter((t, i) => t === predicted[i]).length / (truth.length || 1) };
}

/** Minimal CSV reader that understands quotes. Returns the first column, or the column named "message". */
export function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const header = rows[0]?.map((h) => h.trim().toLowerCase()), col = header?.indexOf("message") ?? -1;
  return (col >= 0 ? rows.slice(1) : rows).map((r) => (col >= 0 ? r[col] : r[0])?.trim()).filter(Boolean);
}

export const toCSV = (rows) => rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",")).join("\n");
