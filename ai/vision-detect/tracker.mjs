// A small multi-object tracker: matches each frame's detections to existing tracks by overlap (IoU).
export function iou(a, b) {
  const w = Math.max(0, Math.min(a.xmax, b.xmax) - Math.max(a.xmin, b.xmin)), h = Math.max(0, Math.min(a.ymax, b.ymax) - Math.max(a.ymin, b.ymin));
  const inter = w * h, union = (a.xmax - a.xmin) * (a.ymax - a.ymin) + (b.xmax - b.xmin) * (b.ymax - b.ymin) - inter;
  return union > 0 ? inter / union : 0;
}

export class Tracker {
  constructor({ threshold = 0.3, maxMissed = 8 } = {}) {
    Object.assign(this, { threshold, maxMissed, tracks: [], nextId: 1, seen: new Map() });
  }

  /** Takes {label, score, box} detections and returns them with a stable `id`. */
  update(detections) {
    const pairs = [];
    this.tracks.forEach((t, ti) => detections.forEach((d, di) => d.label === t.label && pairs.push({ ti, di, v: iou(t.box, d.box) })));
    pairs.sort((a, b) => b.v - a.v);
    const usedT = new Set(), usedD = new Set(), out = [], touched = new Set();
    for (const { ti, di, v } of pairs) {
      if (v < this.threshold || usedT.has(ti) || usedD.has(di)) continue;
      usedT.add(ti); usedD.add(di);
      touched.add(this.tracks[ti]);
      Object.assign(this.tracks[ti], { box: detections[di].box, missed: 0, trail: [...this.tracks[ti].trail.slice(-24), center(detections[di].box)] });
      out[di] = { ...detections[di], id: this.tracks[ti].id, trail: this.tracks[ti].trail };
    }
    detections.forEach((d, di) => {
      if (usedD.has(di)) return;
      const track = { id: this.nextId++, label: d.label, box: d.box, missed: 0, trail: [center(d.box)] };
      this.tracks.push(track);
      touched.add(track);
      this.seen.set(d.label, (this.seen.get(d.label) ?? 0) + 1);
      out[di] = { ...d, id: track.id, trail: track.trail };
    });
    this.tracks.forEach((t) => { if (!touched.has(t)) t.missed++; });
    this.tracks = this.tracks.filter((t) => t.missed <= this.maxMissed);
    return out;
  }

  /** How many different objects of each kind have appeared so far. */
  get totals() { return Object.fromEntries(this.seen); }
}
const center = (b) => [(b.xmin + b.xmax) / 2, (b.ymin + b.ymax) / 2];
