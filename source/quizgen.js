// Questions for the games and live halaqa rounds, made from the Quran text on the phone.
// Kinds: "surah" (which surah is this ayah from?), "next" (which ayah comes next?),
// "finish" (how does this ayah end?), "mix" (all three).
import JUZ from "./juz.json";

export const shuffle = (arr, rand = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const words = (Q, s, a) => Q[s - 1][a - 1].split(" ").filter(Boolean);
const clip = (ws, n = 7) => (ws.length > n ? ws.slice(0, n).join(" ") + " …" : ws.join(" "));

// Every [surah, ayah] in a scope: "all", "j30" (a juz) or "s78" (a surah).
export function scopeAyahs(scope, SU) {
  const out = [];
  if (scope && scope[0] === "s") { const s = +scope.slice(1); for (let a = 1; a <= SU[s - 1].c; a++) out.push([s, a]); return out; }
  let from = [1, 1], to = [114, 6];
  if (scope && scope[0] === "j") {
    const j = +scope.slice(1); from = JUZ[j - 1];
    if (j < 30) { const [ns, na] = JUZ[j]; to = na > 1 ? [ns, na - 1] : [ns - 1, SU[ns - 2].c]; }
  }
  for (let s = from[0]; s <= to[0]; s++) {
    const a1 = s === from[0] ? from[1] : 1, a2 = s === to[0] ? to[1] : SU[s - 1].c;
    for (let a = a1; a <= a2; a++) out.push([s, a]);
  }
  return out;
}

function surahQ(Q, SU, pool, [s, a], rand) {
  const inPool = [...new Set(pool.map((x) => x[0]))].filter((x) => x !== s);
  let others = shuffle(inPool, rand).slice(0, 3);
  for (let d = 1; others.length < 3 && d < 114; d++) for (const x of [s + d, s - d]) if (x >= 1 && x <= 114 && x !== s && !others.includes(x) && others.length < 3) others.push(x);
  const choices = shuffle([s, ...others], rand);
  return { kind: "surah", s, a, prompt: words(Q, s, a).join(" "), choices: choices.map((x) => ({ s: x, ar: SU[x - 1].n })), answer: choices.indexOf(s) };
}
function nextQ(Q, SU, pool, [s, a], rand) {
  const right = clip(words(Q, s, a + 1));
  const seen = new Set([right, clip(words(Q, s, a))]);
  const cands = [];
  const near = shuffle([a + 2, a + 3, a - 1, a - 2, a + 4, a + 5].filter((x) => x >= 1 && x <= SU[s - 1].c), rand);
  for (const x of near) cands.push([s, x]);
  for (const p of shuffle(pool, rand).slice(0, 12)) cands.push(p);
  const wrong = [];
  for (const [cs, ca] of cands) { const tx = clip(words(Q, cs, ca)); if (!seen.has(tx)) { seen.add(tx); wrong.push(tx); } if (wrong.length === 3) break; }
  const opts = shuffle([right, ...wrong], rand);
  return { kind: "next", s, a, prompt: words(Q, s, a).join(" "), choices: opts.map((x) => ({ text: x })), answer: opts.indexOf(right) };
}
function finishQ(Q, SU, pool, [s, a], rand) {
  const ws = words(Q, s, a), cut = Math.ceil(ws.length / 2);
  const right = clip(ws.slice(cut));
  const seen = new Set([right]); const wrong = [];
  for (const [cs, ca] of shuffle(pool, rand).slice(0, 30)) {
    const w2 = words(Q, cs, ca); if (w2.length < 6) continue;
    const tx = clip(w2.slice(Math.ceil(w2.length / 2)));
    if (!seen.has(tx)) { seen.add(tx); wrong.push(tx); } if (wrong.length === 3) break;
  }
  const opts = shuffle([right, ...wrong], rand);
  return { kind: "finish", s, a, prompt: ws.slice(0, cut).join(" ") + " …", choices: opts.map((x) => ({ text: x })), answer: opts.indexOf(right) };
}

// n questions from a scope. Questions that can't be made in this scope (for example "next" on the
// last ayah) are skipped, so a tiny scope may give fewer.
export function makeQuestions(kind, scope, n, Q, SU, rand = Math.random) {
  const pool = scopeAyahs(scope, SU);
  const kinds = kind === "mix" ? ["surah", "next", "finish"] : [kind];
  const out = []; const used = new Set();
  for (const p of shuffle(pool, rand)) {
    if (out.length >= n) break;
    const k = kinds[out.length % kinds.length];
    const [s, a] = p, wc = words(Q, s, a).length;
    if (used.has(s + ":" + a)) continue;
    let q = null;
    if (k === "surah" && wc >= 3) q = surahQ(Q, SU, pool, p, rand);
    else if (k === "next" && a < SU[s - 1].c) q = nextQ(Q, SU, pool, p, rand);
    else if (k === "finish" && wc >= 6) q = finishQ(Q, SU, pool, p, rand);
    if (q && q.choices.length >= 2) { used.add(s + ":" + a); out.push(q); }
  }
  return out;
}

// Six pairs for the memory game: a surah's name with the opening of one of its ayahs,
// or, inside one surah, an ayah number with its opening.
export function memoryPairs(scope, Q, SU, rand = Math.random, n = 6) {
  const pool = scopeAyahs(scope, SU);
  const surahs = [...new Set(pool.map((x) => x[0]))];
  const pairs = [];
  if (surahs.length >= n) {
    for (const s of shuffle(surahs, rand).slice(0, n)) {
      const ayahs = pool.filter((x) => x[0] === s && words(Q, s, x[1]).length >= 2);
      const [, a] = ayahs[Math.floor(rand() * ayahs.length)] || [s, 1];
      pairs.push({ id: pairs.length, a: { ar: SU[s - 1].n, label: s }, b: { text: clip(words(Q, s, a), 4) }, s, ayah: a });
    }
  } else {
    const seen = new Set();
    for (const [s, a] of shuffle(pool, rand)) {
      const tx = clip(words(Q, s, a), 4); if (seen.has(tx)) continue; seen.add(tx);
      pairs.push({ id: pairs.length, a: { num: a, s }, b: { text: tx }, s, ayah: a });
      if (pairs.length === n) break;
    }
  }
  return pairs;
}

// Points for one answer: 100 for right, up to 50 more for speed, and 20 more from the third right answer in a row.
export const pointsFor = (right, msLeft, msTotal, streak) => (right ? 100 + Math.round(Math.max(0, msLeft) / msTotal * 50) + (streak >= 3 ? 20 : 0) : 0);
