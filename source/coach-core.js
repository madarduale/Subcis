// Voice coach: the measuring. Pure functions, no screen, so they can be tested.
// 1. Features every 20 ms: loudness, a short spectrum summary (for lining two recitations up), and pitch
//    (pitchy, McLeod pitch method, MIT).
// 2. Dynamic time warping lines the learner's recitation up with the reciter's, so the reciter's word
//    times (quran-align) give the learner's word times too.
// 3. Each word is compared: length (after allowing for the learner's own pace), pitch (relative to each
//    voice's own middle, so a low or high voice is fine), steadiness, and the ayah's ending.
// 4. Maqam: a pitch histogram in quarter tones, matched to the scales of eight maqamat. An estimate.
import { PitchDetector } from "pitchy";

export const RATE = 16000, HOP = 320, WIN = 512, FRAME_MS = 20;

export function resample(x, from, to = RATE) {
  if (from === to) return x instanceof Float32Array ? x : Float32Array.from(x);
  const n = Math.floor((x.length * to) / from), out = new Float32Array(n), r = from / to;
  for (let i = 0; i < n; i++) { const p = i * r, j = Math.floor(p), f = p - j; out[i] = (x[j] || 0) * (1 - f) + (x[j + 1] || 0) * f; }
  return out;
}

// ---- spectrum ----
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const NMEL = 24, NCEP = 13;
let MEL = null, HANN = null;
function melBank() {
  if (MEL) return MEL;
  const mel = (f) => 2595 * Math.log10(1 + f / 700), inv = (m) => 700 * (10 ** (m / 2595) - 1);
  const lo = mel(80), hi = mel(5000), pts = Array.from({ length: NMEL + 2 }, (_, i) => inv(lo + ((hi - lo) * i) / (NMEL + 1)));
  const bins = pts.map((f) => Math.floor(((WIN + 1) * f) / RATE));
  MEL = Array.from({ length: NMEL }, (_, m) => { const w = new Float32Array(WIN / 2 + 1); for (let k = bins[m]; k < bins[m + 1]; k++) w[k] = (k - bins[m]) / (bins[m + 1] - bins[m] || 1); for (let k = bins[m + 1]; k < bins[m + 2]; k++) w[k] = (bins[m + 2] - k) / (bins[m + 2] - bins[m + 1] || 1); return w; });
  HANN = Float32Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1)));
  return MEL;
}

// Features of a whole recording (16 kHz). Returns { n, db, cep (Float32Array[]), pitch (semitones re 440 Hz, NaN when unvoiced) }.
export function features(x) {
  melBank();
  const n = Math.max(0, Math.floor((x.length - WIN) / HOP) + 1);
  const db = new Float32Array(n), cep = [], pitch = new Float32Array(n).fill(NaN);
  const re = new Float64Array(WIN), im = new Float64Array(WIN), lm = new Float64Array(NMEL);
  const PW = 1024, det = PitchDetector.forFloat32Array(PW), pbuf = new Float32Array(PW);
  for (let f = 0; f < n; f++) {
    const o = f * HOP; let e = 0;
    for (let i = 0; i < WIN; i++) { const v = x[o + i] || 0; e += v * v; re[i] = v * HANN[i]; im[i] = 0; }
    db[f] = 10 * Math.log10(e / WIN + 1e-10);
    fft(re, im);
    for (let m = 0; m < NMEL; m++) { let s = 0; const w = MEL[m]; for (let k = 0; k <= WIN / 2; k++) if (w[k]) s += w[k] * (re[k] * re[k] + im[k] * im[k]); lm[m] = Math.log(s + 1e-8); }
    const c = new Float32Array(NCEP);
    for (let q = 1; q <= NCEP; q++) { let s = 0; for (let m = 0; m < NMEL; m++) s += lm[m] * Math.cos((Math.PI * q * (m + 0.5)) / NMEL); c[q - 1] = s; }
    cep.push(c);
    const po = o + WIN / 2 - PW / 2;
    if (po >= 0 && po + PW <= x.length) {
      pbuf.set(x.subarray(po, po + PW));
      const [hz, clarity] = det.findPitch(pbuf, RATE);
      if (clarity > 0.8 && hz > 65 && hz < 650) pitch[f] = 12 * Math.log2(hz / 440);
    }
  }
  // loudness gate: no pitch in near-silence
  const top = Math.max(...db, -100), floor = pct([...db], 0.1), gate = Math.max(top - 35, floor + 6);
  for (let f = 0; f < n; f++) if (db[f] < gate) pitch[f] = NaN;
  cleanPitch(pitch);
  // cepstral mean normalisation over the voiced part
  const mean = new Float32Array(NCEP); let cnt = 0;
  for (let f = 0; f < n; f++) if (db[f] > top - 40) { for (let q = 0; q < NCEP; q++) mean[q] += cep[f][q]; cnt++; }
  if (cnt) for (let q = 0; q < NCEP; q++) mean[q] /= cnt;
  for (const c of cep) for (let q = 0; q < NCEP; q++) c[q] -= mean[q];
  return { n, db, cep, pitch, top };
}
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, p) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
export { median };
// Pitch clean-up: fix octave jumps against the local median, then a 5-frame median filter.
function cleanPitch(p) {
  const n = p.length, v = [];
  for (let f = 0; f < n; f++) if (!Number.isNaN(p[f])) v.push(p[f]);
  const mid = median(v);
  for (let f = 0; f < n; f++) if (!Number.isNaN(p[f])) { while (p[f] - mid > 14) p[f] -= 12; while (mid - p[f] > 14) p[f] += 12; }
  // a single frame an octave away from its neighbours is a tracking slip
  for (let f = 1; f < n - 1; f++) { if (Number.isNaN(p[f])) continue; const nb = [p[f - 1], p[f + 1]].filter((v) => !Number.isNaN(v)); if (!nb.length) continue; const m = median(nb); if (Math.abs(p[f] - 12 - m) < 1.5) p[f] -= 12; else if (Math.abs(p[f] + 12 - m) < 1.5) p[f] += 12; }
  const out = Float32Array.from(p);
  for (let f = 0; f < n; f++) {
    if (Number.isNaN(p[f])) continue;
    const w = []; for (let k = f - 2; k <= f + 2; k++) if (k >= 0 && k < n && !Number.isNaN(p[k])) w.push(p[k]);
    out[f] = median(w);
  }
  p.set(out);
}

// Where the voice is (first and last loud frame).
export function speechSpan(F) {
  const floor = pct([...F.db], 0.1), th = Math.max(F.top - 30, floor + 10);
  let a = 0, b = F.n - 1;
  while (a < F.n && F.db[a] < th) a++;
  while (b > a && F.db[b] < th) b--;
  return [a, Math.max(a, b)];
}

// ---- dynamic time warping ----
// A: reciter frames [a0, a1], B: learner frames [b0, b1]. Returns map[reciterFrame - a0] = learnerFrame.
export function align(FA, a0, a1, FB, b0, b1) {
  const step = Math.max(1, Math.ceil(Math.max(a1 - a0 + 1, b1 - b0 + 1) / 1200));
  const N = Math.floor((a1 - a0) / step) + 1, M = Math.floor((b1 - b0) / step) + 1;
  const dist = (i, j) => { const x = FA.cep[a0 + i * step], y = FB.cep[b0 + j * step]; let s = 0; for (let q = 0; q < NCEP; q++) { const d = x[q] - y[q]; s += d * d; } return Math.sqrt(s); };
  const R = Math.max(25, Math.ceil(0.3 * Math.max(N, M)));
  const W = 2 * R + 1, INF = 1e30, D = new Float32Array(N * W).fill(INF), B = new Uint8Array(N * W);
  const c0 = (i) => Math.round((i * (M - 1)) / Math.max(1, N - 1)) - R; // band start for row i
  const at = (i, j) => { if (i < 0) return INF; const k = j - c0(i); return k < 0 || k >= W ? INF : D[i * W + k]; };
  for (let i = 0; i < N; i++) {
    const s = c0(i);
    for (let k = 0; k < W; k++) {
      const j = s + k; if (j < 0 || j >= M) continue;
      const d = dist(i, j);
      if (i === 0 && j === 0) { D[k] = d; continue; }
      const diag = at(i - 1, j - 1), up = at(i - 1, j), left = k > 0 ? D[i * W + k - 1] : INF;
      let best = diag, b = 0; if (up < best) { best = up; b = 1; } if (left < best) { best = left; b = 2; }
      if (best >= INF) continue;
      D[i * W + k] = best + d * (b === 0 ? 1 : 1.2); B[i * W + k] = b;
    }
  }
  if (at(N - 1, M - 1) >= INF) return null;
  const map = new Int32Array(a1 - a0 + 1).fill(-1), hi = new Int32Array(a1 - a0 + 1).fill(-1);
  let i = N - 1, j = M - 1;
  while (i >= 0 && j >= 0) {
    for (let r = i * step; r < Math.min((i + 1) * step, a1 - a0 + 1); r++) { const jj = b0 + j * step; if (map[r] < 0 || jj < map[r]) map[r] = jj; if (jj + step - 1 > hi[r]) hi[r] = Math.min(b1, jj + step - 1); }
    if (i === 0 && j === 0) break;
    const b = B[i * W + (j - c0(i))]; if (b === 0) { i--; j--; } else if (b === 1) i--; else j--;
  }
  for (let r = 1; r < map.length; r++) { if (map[r] < 0) map[r] = map[r - 1]; if (hi[r] < 0) hi[r] = hi[r - 1]; }
  map.hi = hi;
  return map;
}

// ---- words ----
function wordStats(F, s, e, mid) {
  const v = []; for (let f = Math.max(0, s); f <= Math.min(F.n - 1, e); f++) if (!Number.isNaN(F.pitch[f])) v.push(F.pitch[f] - mid);
  const m = median(v);
  let sd = NaN; if (v.length > 3) { const a = v.reduce((x, y) => x + y, 0) / v.length; sd = Math.sqrt(v.reduce((x, y) => x + (y - a) ** 2, 0) / v.length); }
  return { s, e, dur: (e - s + 1) * FRAME_MS, voiced: v.length, rel: m, sd, last: v.length ? median(v.slice(-Math.max(3, v.length >> 2))) : NaN };
}
const allPitch = (F, a, b) => { const v = []; for (let f = a; f <= b; f++) if (!Number.isNaN(F.pitch[f])) v.push(F.pitch[f]); return v; };

// segs: the reciter's word segments [[firstWord, wordAfterLast, startMs, endMs], ...]; nWords: the ayah's words.
// madd: words (from 1) that carry a madd, with their class letter from ruleidx ("N", "A", ...).
// Returns { ok, words: [...], notes: [...], overall: {...}, map } or { ok: false, reason }.
export function compare(FR, segs, FL, { nWords, madd = {} } = {}) {
  if (!segs?.length) return { ok: false, reason: "no_timings" };
  const [l0, l1] = speechSpan(FL);
  if (l1 - l0 < 20) return { ok: false, reason: "too_short" };
  const r0 = Math.max(0, Math.floor(segs[0][2] / FRAME_MS)), r1 = Math.min(FR.n - 1, Math.ceil(segs[segs.length - 1][3] / FRAME_MS));
  const map = align(FR, r0, r1, FL, l0, l1);
  if (!map) return { ok: false, reason: "no_match" };
  const at = (rf) => Math.max(0, Math.min(map.length - 1, rf - r0)), toL = (rf) => map[at(rf)], toLEnd = (rf) => map.hi[at(rf)];
  const rp = allPitch(FR, r0, r1), lp = allPitch(FL, l0, l1);
  if (lp.length < 15) return { ok: false, reason: "no_voice" };
  const rMid = median(rp), lMid = median(lp);
  const rRange = pct(rp, 0.9) - pct(rp, 0.1), lRange = pct(lp, 0.9) - pct(lp, 0.1);
  const words = [];
  for (const sg of segs) {
    const rs = Math.floor(sg[2] / FRAME_MS), re = Math.max(rs, Math.ceil(sg[3] / FRAME_MS) - 1);
    const ls = toL(rs), le = Math.max(ls, toLEnd(re));
    words.push({ k: sg[0], k2: sg[1], r: wordStats(FR, rs, re, rMid), l: wordStats(FL, ls, le, lMid) });
  }
  const rTot = words.reduce((a, w) => a + w.r.dur, 0), lTot = words.reduce((a, w) => a + w.l.dur, 0);
  const tempo = lTot / rTot; // above 1: slower than the reciter
  const notes = [];
  const add = (w, kind, amount, group = "style") => notes.push({ k: w.k, k2: w.k2, kind, amount: Math.round(amount * 10) / 10, group, sure: Math.abs(amount) > 0 && w.l.voiced >= 8 && w.r.voiced >= 8 });
  for (const w of words) {
    const ratio = w.l.dur / w.r.dur / tempo;
    let maddCls = null; for (let q = w.k; q < w.k2; q++) if (madd[q + 1] && madd[q + 1] !== "N") maddCls = madd[q + 1];
    if (w.r.dur >= 240 && ratio < 0.62) {
      if (maddCls) add(w, "madd", ratio, "tajweed"); else add(w, "longer", ratio);
    } else if (w.r.dur >= 240 && ratio > 1.7) add(w, "shorter", ratio);
    if (w.l.voiced >= 5 && w.r.voiced >= 5) {
      const d = w.l.rel - w.r.rel;
      if (d < -2.5) add(w, "higher", d); else if (d > 2.5) add(w, "lower", d);
      if (w.l.sd > Math.max(2.5, (w.r.sd || 0) + 1.8)) add(w, "steadier", w.l.sd);
    }
  }
  const lastW = words[words.length - 1];
  if (lastW && lastW.r.last < -1 && lastW.l.last > 0.5) add(lastW, "fall", lastW.l.last - lastW.r.last);
  // mark less certain notes, and keep the clearest ones first
  for (const n of notes) { const w = words.find((x) => x.k === n.k); if (!w || w.l.voiced < 8 || w.r.voiced < 8) n.sure = false;
    if (n.kind === "longer" || n.kind === "madd") n.sure = n.sure && n.amount < 0.5; else if (n.kind === "shorter") n.sure = n.sure && n.amount > 2.1; else if (n.kind === "higher" || n.kind === "lower") n.sure = n.sure && Math.abs(n.amount) > 3.5; }
  const weight = (n) => (n.group === "tajweed" ? 10 : 0) + (n.sure ? 5 : 0) + (n.kind === "longer" || n.kind === "madd" ? 1 / Math.max(0.2, n.amount) : n.kind === "shorter" ? n.amount : Math.abs(n.amount) / 2);
  notes.sort((a, b) => weight(b) - weight(a));
  const overall = { tempo: Math.round(tempo * 100) / 100, rRange: Math.round(rRange * 10) / 10, lRange: Math.round(lRange * 10) / 10, flat: lRange < Math.min(3, rRange * 0.55), fast: tempo < 0.75, slow: tempo > 1.6, lMid, rMid };
  return { ok: true, words, notes, overall, map, spans: { r0, r1, l0, l1 } };
}

// ---- maqam ----
// Scales in quarter tones from the tonic (24 to the octave), lower and upper jins.
export const MAQAMAT = {
  bayat: [0, 3, 6, 10, 14, 16, 20], rast: [0, 4, 7, 10, 14, 18, 21], hijaz: [0, 2, 8, 10, 14, 16, 20], saba: [0, 3, 6, 8, 14, 16, 20],
  nahawand: [0, 4, 6, 10, 14, 16, 20], kurd: [0, 2, 6, 10, 14, 16, 20], ajam: [0, 4, 8, 10, 14, 18, 22], sikah: [0, 3, 7, 11, 14, 17, 21],
};
// The last held note: walk back from the end while the pitch stays within about a semitone.
export function finalNote(v) {
  const run = []; let miss = 0;
  for (let i = v.length - 1; i >= 0 && miss < 4; i--) {
    if (!run.length || Math.abs(v[i] - median(run)) < 0.8) { run.push(v[i]); miss = 0; } else { miss++; if (run.length >= 6) break; }
    if (run.length > 60) break;
  }
  return median(run.length >= 4 ? run : v.slice(-8));
}
export function maqamOf(F, a = 0, b = F.n - 1) {
  const v = allPitch(F, a, b);
  if (v.length < 40) return null;
  // the note the recitation settles on at the end is usually the tonic (qarar)
  const tEnd = finalNote(v);
  // other candidates: the strongest notes, in 1/8 tones
  const h = new Float64Array(96);
  for (const s of v) h[(((Math.round((s - tEnd) * 8)) % 96) + 96) % 96]++;
  const peaks = [...h.keys()].sort((x, y) => h[y] - h[x]).slice(0, 6).map((k) => tEnd + k / 8);
  const fit = (t, T) => { let sum = 0; for (const s of v) { const q = ((((s - t) * 2) % 24) + 24) % 24; let d = 24; for (const p of T) d = Math.min(d, Math.abs(q - p), 24 - Math.abs(q - p)); sum += Math.exp(-((d / 0.45) ** 2)) - 0.35; } return sum / v.length; };
  const scores = [];
  for (const [name, T] of Object.entries(MAQAMAT)) {
    let best = fit(tEnd, T), bt = tEnd;
    for (const t of peaks) { const sc = fit(t, T) - 0.15; if (sc > best) { best = sc; bt = t; } }
    scores.push({ name, score: Math.round(best * 1000) / 1000, tonic: bt });
  }
  scores.sort((x, y) => y.score - x.score);
  const [b1, b2] = scores, margin = b1.score - b2.score;
  return { name: b1.name, second: b2.name, tonic: b1.tonic, level: margin > 0.08 ? "medium" : "low", margin: Math.round(margin * 100) / 100, scores };
}
// The first scale step (2nd, 3rd or 4th note) where two maqamat differ, for a short hint.
export function firstDifference(a, b) {
  const A = MAQAMAT[a], B = MAQAMAT[b]; if (!A || !B) return null;
  for (let i = 1; i < 7; i++) if (A[i] !== B[i]) return { step: i + 1, higher: A[i] > B[i] };
  return null;
}
