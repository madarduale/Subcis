// Words light up in time with the reciter.
// Timings: quran-align by Collin Fair (CC BY 4.0, github.com/cpfair/quran-align), one file per surah,
// loaded the first time that surah plays. Husary and Abdul Basit were timed on EveryAyah's 64 kbps
// copies of the same recordings the app plays.
const FOLDER = {
  Alafasy_128kbps: "alafasy", Husary_128kbps: "husary", Husary_Muallim_128kbps: "husary-muallim",
  Minshawy_Murattal_128kbps: "minshawy", Abdul_Basit_Murattal_192kbps: "abdulbasit", "Abdurrahmaan_As-Sudais_192kbps": "sudais",
};
const cache = new Map();
export const hasTimings = (reciter) => !!FOLDER[reciter];
export function timings(reciter, s) {
  const f = FOLDER[reciter]; if (!f) return Promise.resolve(null);
  const key = f + "/" + s;
  if (!cache.has(key)) cache.set(key, fetch(`timings/${f}/${s}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => { cache.delete(key); return null; }));
  return cache.get(key);
}
// The segment playing at ms, or null. segs: [[firstWord, wordAfterLast, startMs, endMs], ...]
export function segmentAt(segs, ms) {
  if (!segs) return null;
  let best = null;
  for (const sg of segs) { if (sg[2] <= ms) best = sg; else break; }
  return best && ms <= best[3] + 400 ? best : null;
}
const raf = (f) => (globalThis.requestAnimationFrame ? requestAnimationFrame(f) : setTimeout(f, 50));
const caf = (id) => (globalThis.cancelAnimationFrame ? cancelAnimationFrame(id) : clearTimeout(id));
// Follow one ayah while `audio` plays it. wordEls(): the ayah's word elements in order. Returns stop().
export function follow(audio, reciter, s, a, wordEls, cls = "say") {
  let id = 0, on = true, segs = null, last = null;
  const clear = () => { for (const el of wordEls()) el?.classList.remove(cls); last = null; };
  const tick = () => {
    if (!on) return;
    const sg = segmentAt(segs, audio.currentTime * 1000);
    if (sg !== last) {
      const els = wordEls(); els.forEach((el, k) => el?.classList.toggle(cls, !!sg && k >= sg[0] && k < sg[1])); last = sg;
    }
    id = raf(tick);
  };
  timings(reciter, s).then((d) => { segs = d?.[a] || null; if (on && segs) tick(); });
  return () => { on = false; caf(id); clear(); };
}
