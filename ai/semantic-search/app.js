import { $, embed, item, lines, run, similarity } from "./lib.js";

$("docs").value = `Refunds are issued to the original card within five days.
Our office is closed on public holidays.
You can reset your password from the sign-in page.
Orders over 50 dollars ship for free.
To cancel a subscription, open Billing and choose Cancel plan.
The mobile app works offline and syncs later.`;

const search = () => run($("go"), async () => {
  const docs = lines("docs"), query = $("query").value.trim();
  if (!docs.length || !query) return ($("status").textContent = "Add some notes and a question.");
  const [q, ...vectors] = await embed([query, ...docs]);
  const ranked = docs.map((text, i) => ({ text, score: similarity(q, vectors[i]) })).sort((a, b) => b.score - a.score);
  $("out").replaceChildren(...ranked.slice(0, 4).map((r) => item(r.text, r.score)));
  $("status").textContent = "Closest matches by meaning";
});
$("go").onclick = search;
$("query").addEventListener("keydown", (e) => e.key === "Enter" && search());
