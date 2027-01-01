// Tests for the voice coach's measuring, on computer-made voices with known answers.
import { features, compare, maqamOf, RATE, resample, MAQAMAT, firstDifference } from "../src/coach-core.js";
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL", m); } else console.log("ok  ", m); };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// vowel-like sounds: formant pairs (Hz)
const VOW = [[700, 1200], [300, 2300], [350, 800], [500, 1700], [600, 1000], [400, 2000], [280, 700], [650, 1500]];
// words: [{v: vowel, st: semitones from base, gl: glide, d: seconds}]
function synth(words, base, snr = 30, gap = 0.06) {
  const out = [], segs = []; let ph = 0;
  out.push(...new Array(Math.round(RATE * 0.3)).fill(0));
  words.forEach((w, k) => {
    const n = Math.round(w.d * RATE), s0 = out.length, [f1, f2] = VOW[w.v];
    for (let i = 0; i < n; i++) {
      const t = i / n, f = base * 2 ** ((w.st + w.gl * t + 0.2 * Math.sin((2 * Math.PI * 5 * i) / RATE)) / 12);
      ph += (2 * Math.PI * f) / RATE; let v = 0;
      for (let h = 1; h * f < 5000; h++) { const hf = h * f, a = 1 / (1 + ((hf - f1) / 120) ** 2) + 0.6 / (1 + ((hf - f2) / 160) ** 2) + 0.02; v += a * Math.sin(h * ph); }
      const env = Math.min(1, i / 400, (n - i) / 400); out.push(v * env * 0.15);
    }
    segs.push([k, k + 1, Math.round((s0 / RATE) * 1000), Math.round((out.length / RATE) * 1000)]);
    for (let i = 0; i < RATE * gap; i++) out.push(0);
  });
  out.push(...new Array(Math.round(RATE * 0.3)).fill(0));
  let p = 0; for (const v of out) p += v * v; p /= out.length; const sd = Math.sqrt(p / 10 ** (snr / 10));
  return { x: Float32Array.from(out, (v) => v + sd * Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd())), segs };
}
const t0 = Date.now();
let hits = { low: 0, short: 0, madd: 0 }, runs = 0, falseN = 0, words = 0, msPerSec = 0;
for (let r = 0; r < 12; r++) {
  const ref = Array.from({ length: 7 }, (_, k) => ({ v: (k * 3 + r) % 8, st: Math.round(rnd() * 6) - 2, gl: (rnd() - 0.5) * 2, d: 0.35 + rnd() * 0.5 }));
  const pace = 0.85 + rnd() * 0.4;
  const me = ref.map((w) => ({ ...w, st: w.st + (rnd() - 0.5) * 0.6, d: w.d * pace * (0.93 + rnd() * 0.14) }));
  me[2].st -= 4.5; me[4].d *= 0.42; me[5].d *= 0.42;
  const R = synth(ref, 120, 35), L = synth(me, 120 * 2 ** ((rnd() * 8 - 4) / 12), 20, 0.04 + rnd() * 0.05);
  const a = Date.now(); const FR = features(R.x), FL = features(L.x); msPerSec += (Date.now() - a) / ((R.x.length + L.x.length) / RATE);
  const res = compare(FR, R.segs, FL, { nWords: 7, madd: { 6: "A" } });
  runs++;
  if (!res.ok) { console.log("run", r, "not ok", res.reason); continue; }
  const n = res.notes;
  if (n.some((x) => x.k === 2 && x.kind === "higher")) hits.low++;
  if (n.some((x) => x.k === 4 && x.kind === "longer" && x.group === "style")) hits.short++;
  if (n.some((x) => x.k === 5 && x.kind === "madd" && x.group === "tajweed")) hits.madd++;
  for (const x of n) if (![2, 4, 5].includes(x.k) && x.kind !== "fall" && x.kind !== "steadier") falseN++;
  words += 4;
}
msPerSec /= runs;
console.log(`planted low word found ${hits.low}/${runs}, short word ${hits.short}/${runs}, short madd ${hits.madd}/${runs}, false notes ${falseN} on ${words} clean words, ${msPerSec.toFixed(0)} ms per second of audio`);
ok(hits.low >= 10, "finds a word recited too low");
ok(hits.short >= 10, "finds a word recited too short");
ok(hits.madd >= 10, "a short madd goes in the tajweed group");
ok(falseN <= 6, "few notes on words recited like the reciter");

// same voice, same pace: nothing to say
{
  const ref = Array.from({ length: 6 }, (_, k) => ({ v: k, st: [0, 2, 3, 2, 0, -2][k], gl: 0, d: 0.5 }));
  const R = synth(ref, 110, 35), L = synth(ref, 140, 30);
  const res = compare(features(R.x), R.segs, features(L.x), { nWords: 6 });
  ok(res.ok && res.notes.filter((x) => x.kind !== "steadier").length === 0, "no notes when the learner matches (in a higher voice)");
  ok(res.ok && Math.abs(res.overall.tempo - 1) < 0.15, "same pace is measured as the same pace");
}
// slow, whole recitation
{
  const ref = Array.from({ length: 6 }, (_, k) => ({ v: k, st: k % 3, gl: 0, d: 0.4 }));
  const R = synth(ref, 110, 35), L = synth(ref.map((w) => ({ ...w, d: w.d * 2 })), 110, 30);
  const res = compare(features(R.x), R.segs, features(L.x), { nWords: 6 });
  ok(res.ok && res.overall.slow && res.notes.filter((x) => x.kind === "longer" || x.kind === "shorter").length === 0, "twice as slow overall: says so once, no word notes");
}
// flat voice
{
  const ref = Array.from({ length: 8 }, (_, k) => ({ v: k, st: [0, 3, 5, 7, 5, 3, 2, 0][k], gl: 0, d: 0.45 }));
  const R = synth(ref, 110, 35), L = synth(ref.map((w) => ({ ...w, st: 0 })), 110, 30);
  const res = compare(features(R.x), R.segs, features(L.x), { nWords: 8 });
  ok(res.ok && res.overall.flat, "a voice that stays on one note is found flat");
}
// silence from the learner
{
  const R = synth([{ v: 0, st: 0, gl: 0, d: 0.6 }, { v: 1, st: 2, gl: 0, d: 0.6 }], 110);
  const res = compare(features(R.x), R.segs, features(new Float32Array(RATE * 2)), { nWords: 2 });
  ok(!res.ok, "silence gives no advice");
}
ok(resample(new Float32Array(48000), 48000).length === 16000, "resample 48k to 16k");

// maqam: melodies on each scale, tonic at random, ending on the tonic
const names = Object.keys(MAQAMAT); let right = 0, total = 0; const conf = {};
for (const name of names) for (let r = 0; r < 6; r++) {
  const T = MAQAMAT[name], base = 100 * 2 ** (rnd() * 0.5);
  const walk = []; let i = 0;
  for (let k = 0; k < 40; k++) { i = Math.max(0, Math.min(6, i + Math.round((rnd() - 0.5) * 3))); walk.push(i); }
  walk.push(3, 2, 1, 0, 0);
  const notes = walk.map((q, k) => ({ v: k % 8, st: T[q] / 2, gl: 0, d: 0.18 + rnd() * 0.2 }));
  const s = synth(notes, base, 25, 0.02);
  const m = maqamOf(features(s.x));
  total++; if (m && m.name === name) right++; else (conf[name] ||= []).push(m?.name);
}
console.log(`maqam on computer-made melodies: ${right}/${total} right`, JSON.stringify(conf));
ok(right / total >= 0.7, "maqam estimate is right on most clean melodies");
ok(firstDifference("rast", "bayat")?.step === 2, "rast and bayat differ first at the 2nd note");
console.log(`${Date.now() - t0} ms`);
if (fails) { console.log(fails, "FAIL"); process.exit(1); }
