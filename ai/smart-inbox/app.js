import { $, embed, item, lines, run, similarity } from "./lib.js";

$("msgs").value = `I was charged twice this month.
The app crashes when I upload a photo.
Could you add a dark mode?
My parcel has not arrived yet.`;

$("go").onclick = () => run($("go"), async () => {
  const messages = lines("msgs");
  const labels = $("labels").value.split(",").map((s) => s.trim()).filter(Boolean);
  if (!messages.length || labels.length < 2) return ($("status").textContent = "Add a message and at least two categories.");
  const vectors = await embed([...labels, ...messages]);
  $("out").replaceChildren(...messages.map((message, i) => {
    const scores = labels.map((_, j) => similarity(vectors[labels.length + i], vectors[j]));
    const best = Math.max(...scores);
    return item(`${labels[scores.indexOf(best)].toUpperCase()}: ${message}`, best);
  }));
  $("status").textContent = `Sorted ${messages.length} messages`;
});
