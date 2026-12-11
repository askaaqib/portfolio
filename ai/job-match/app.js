import { $, embed, item, lines, run, similarity } from "./lib.js";

$("cv").value = `Team lead for a Laravel development team
Built REST APIs for order management and revenue reporting
10 years of web development with PHP and JavaScript
Front end work with React and Vue
Integrated payment APIs for clients`;
$("job").value = `Experience leading developers
Design and build REST APIs
Strong React skills
Kubernetes cluster administration
Payment gateway integration`;

// Similarity above this counts as covered. A rough threshold: read the matched line before trusting it.
const COVERED = 0.35;

$("go").onclick = () => run($("go"), async () => {
  const cv = lines("cv"), job = lines("job");
  if (!cv.length || !job.length) return ($("status").textContent = "Fill in both boxes.");
  const vectors = await embed([...cv, ...job]);
  let covered = 0;
  const rows = job.map((need, i) => {
    const scores = cv.map((_, j) => similarity(vectors[cv.length + i], vectors[j]));
    const best = Math.max(...scores), yes = best >= COVERED;
    covered += yes;
    const li = item(`${yes ? "✅" : "⚠️"} ${need}`, best);
    const why = document.createElement("p");
    why.textContent = yes ? `Closest CV line: ${cv[scores.indexOf(best)]}` : "No clear match in the CV";
    li.append(why);
    li.style.width = "100%";
    return li;
  });
  $("out").replaceChildren(...rows);
  $("status").textContent = `${covered} of ${job.length} requirements covered`;
});
