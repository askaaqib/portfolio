(() => {
  const $ = (id) => document.getElementById(id);
  const all = (s) => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // themes
  const canvas = $("storm"), ctx = canvas.getContext("2d");
  let drops = [], bolt = null, flash = 0, nextStrike = 0, frame = 0;
  function size() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    drops = Array.from({ length: Math.min(260, innerWidth / 5) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, v: 11 + Math.random() * 10, l: 10 + Math.random() * 18 }));
  }
  function branch(x, y, endY) {
    const points = [[x, y]];
    while (y < endY) points.push([(x += (Math.random() - 0.5) * 70), (y += 20 + Math.random() * 30)]);
    return points;
  }
  function rain(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(170,195,255,.34)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.l * 0.22, d.y + d.l);
      d.y += d.v;
      d.x -= d.v * 0.22;
      if (d.y > canvas.height) [d.y, d.x] = [-20, Math.random() * canvas.width * 1.2];
    }
    ctx.stroke();
    // one soft strike every 5 to 10 seconds, well under flash-safety limits
    if (t > nextStrike) {
      if (nextStrike) { bolt = branch(Math.random() * canvas.width, 0, canvas.height * (0.4 + Math.random() * 0.35)); flash = 1; }
      nextStrike = t + 5000 + Math.random() * 5000;
    }
    if (flash > 0.02) {
      ctx.fillStyle = `rgba(190,205,255,${flash * 0.16})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = `rgba(225,232,255,${flash})`;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#8fa8ff";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      bolt.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
      ctx.shadowBlur = 0;
      flash *= 0.9;
    }
    frame = requestAnimationFrame(rain);
  }
  function setTheme(name) {
    root.dataset.theme = name;
    all("#themes button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.set === name));
    document.querySelector('meta[name="theme-color"]').content = name === "light" ? "#f5f6fb" : "#070a16";
    cancelAnimationFrame(frame);
    if (name === "storm" && !calm) { size(); nextStrike = 0; frame = requestAnimationFrame(rain); }
    try { localStorage.theme = name; } catch {}
  }
  all("#themes button").forEach((b) => (b.onclick = () => setTheme(b.dataset.set)));
  addEventListener("resize", size);
  let saved = "light";
  try { saved = localStorage.theme || "light"; } catch {}
  setTheme(saved);

  // story: the avatar narrates whichever chapter is in the middle of the screen
  const say = $("say");
  let typing = 0;
  function speak(text) {
    clearInterval(typing);
    if (calm) return (say.textContent = text);
    let i = 0;
    typing = setInterval(() => { say.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typing); }, 18);
  }
  const chapters = all(".chapter");
  const watch = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    chapters.forEach((c) => c.classList.toggle("on", c === e.target));
    speak(e.target.dataset.say);
  }), { rootMargin: "-45% 0px -45% 0px" });
  chapters.forEach((c) => watch.observe(c));
  speak(chapters[0].dataset.say);

  // illusions
  all(".illu button").forEach((b) => (b.onclick = () => {
    const shown = b.closest(".illu").classList.toggle("show");
    b.textContent = shown ? "Hide the proof" : "Show the proof";
  }));

  // sliding puzzle, shuffled by legal moves so it is always solvable
  const slide = $("slide");
  let tiles = [0, 1, 2, 3, 4, 5, 6, 7, 8], moves = 0;
  const near = (a, b) => Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1;
  const swap = (i) => { const gap = tiles.indexOf(8); if (!near(i, gap)) return false; [tiles[i], tiles[gap]] = [tiles[gap], tiles[i]]; return true; };
  const solved = () => tiles.every((t, i) => t === i);
  function drawSlide() {
    slide.replaceChildren(...tiles.map((t, i) => {
      const b = document.createElement("button");
      b.setAttribute("aria-label", t === 8 ? "Empty space" : `Tile ${t + 1}`);
      if (t === 8 && !solved()) b.className = "gap";
      b.style.backgroundPosition = `${(t % 3) * 50}% ${Math.floor(t / 3) * 50}%`;
      b.onclick = () => { if (swap(i)) { moves++; drawSlide(); $("slidewon").textContent = solved() ? `Solved in ${moves} moves` : `${moves} moves`; } };
      return b;
    }));
  }
  function shuffle() {
    for (let k = 0, last = -1; k < 60 || solved(); k++) {
      const gap = tiles.indexOf(8);
      const options = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => near(i, gap) && i !== last);
      swap(options[Math.floor(Math.random() * options.length)]);
      last = gap;
    }
    moves = 0;
    $("slidewon").textContent = "";
    drawSlide();
  }
  $("shuffle").onclick = shuffle;
  shuffle();

  // lights out: also built from legal presses, so every board can be cleared
  const lamps = $("lamps");
  let lit = Array(9).fill(false), taps = 0;
  const press = (i) => lit.forEach((on, j) => { if (i === j || near(i, j)) lit[j] = !on; });
  const drawLamps = () => lit.forEach((on, i) => lamps.children[i].setAttribute("aria-pressed", on));
  for (let i = 0; i < 9; i++) {
    const b = document.createElement("button");
    b.setAttribute("aria-label", `Light ${i + 1}`);
    b.onclick = () => { press(i); taps++; drawLamps(); $("lampwon").textContent = lit.some(Boolean) ? `${taps} taps` : `Lights out in ${taps} taps`; };
    lamps.append(b);
  }
  function deal() {
    lit.fill(false);
    while (!lit.some(Boolean)) for (let i = 0; i < 9; i++) if (Math.random() < 0.5) press(i);
    taps = 0;
    $("lampwon").textContent = "";
    drawLamps();
  }
  $("deal").onclick = deal;
  deal();
})();
