// Retrieval helpers: chunking, BM25 keyword scoring, hybrid ranking and a 2D map of embeddings.
const STOP = new Set("a an and are as at be by for from has have how i in is it its of on or that the this to was what when where which who will with you your do does can my me we our".split(" "));
export const tokenize = (text) => (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter((w) => !STOP.has(w));

/** Splits text into overlapping chunks of about `size` words, never cutting a sentence in half. */
export function chunk(text, { size = 55, overlap = 1 } = {}) {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const chunks = [];
  let current = [];
  const words = (list) => list.join(" ").split(" ").length;
  for (const sentence of sentences) {
    if (current.length && words([...current, sentence]) > size) {
      chunks.push(current.join(" "));
      current = current.slice(-overlap);
    }
    current.push(sentence);
  }
  if (current.length) chunks.push(current.join(" "));
  return chunks;
}

/** BM25: rewards rare words that appear often in a chunk, with length normalisation. */
export function bm25(chunks, k1 = 1.4, b = 0.75) {
  const docs = chunks.map(tokenize), avg = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1) || 1;
  const df = new Map();
  docs.forEach((d) => new Set(d).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  return (query) => {
    const terms = [...new Set(tokenize(query))];
    return docs.map((d) => terms.reduce((sum, t) => {
      const tf = d.filter((x) => x === t).length;
      if (!tf) return sum;
      const idf = Math.log(1 + (docs.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      return sum + (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avg));
    }, 0));
  };
}

export const minmax = (values) => {
  const lo = Math.min(...values), hi = Math.max(...values);
  return values.map((v) => (hi === lo ? 0 : (v - lo) / (hi - lo)));
};

/** Blends meaning and keyword scores after putting both on a 0..1 scale. */
export function hybrid(semantic, keyword, weight = 0.7) {
  const [a, b] = [minmax(semantic), minmax(keyword)];
  return a.map((v, i) => weight * v + (1 - weight) * b[i]);
}

export const rank = (scores) => scores.map((score, index) => ({ score, index })).sort((x, y) => y.score - x.score);

/** Projects vectors onto their two strongest directions (PCA by power iteration). */
export function pca2(vectors, iterations = 60) {
  const dim = vectors[0].length, mean = Array(dim).fill(0);
  vectors.forEach((v) => v.forEach((x, i) => (mean[i] += x / vectors.length)));
  const centred = vectors.map((v) => v.map((x, i) => x - mean[i]));
  const axes = [];
  for (let k = 0; k < 2; k++) {
    let axis = Array.from({ length: dim }, (_, i) => Math.sin(i * 12.9898 + k * 78.233));
    for (let it = 0; it < iterations; it++) {
      const next = Array(dim).fill(0);
      centred.forEach((row) => {
        const dot = row.reduce((s, x, i) => s + x * axis[i], 0);
        row.forEach((x, i) => (next[i] += dot * x));
      });
      axes.forEach((prev) => { const d = next.reduce((s, x, i) => s + x * prev[i], 0); next.forEach((_, i) => (next[i] -= d * prev[i])); });
      const norm = Math.hypot(...next) || 1;
      axis = next.map((x) => x / norm);
    }
    axes.push(axis);
  }
  const project = (v) => axes.map((a) => v.reduce((s, x, i) => s + (x - mean[i]) * a[i], 0));
  return { points: vectors.map(project), project };
}
