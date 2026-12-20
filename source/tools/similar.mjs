// Builds site/similar.json: groups of similar (mutashabih) ayahs found in the Quran text itself.
// A group is a phrase of 4 or more words that appears in ayahs of at least two surahs (2 to 10 ayahs).
import fs from "node:fs";
import { findJuz, getJuzMeta } from "quran-meta/hafs";
const Q = JSON.parse(fs.readFileSync(new URL("../site/quran.json", import.meta.url)));
export const norm = (w) => w.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
  .replace(/ٱ|أ|إ|آ/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
const T = Q.map((s) => s.map((a) => a.split(" ").map(norm)));
const N = 4, MAXM = 10;
const grams = new Map();
T.forEach((s, si) => s.forEach((a, ai) => { for (let i = 0; i + N <= a.length; i++) { const k = a.slice(i, i + N).join(" "); (grams.get(k) || grams.set(k, []).get(k)).push([si, ai, i]); } }));
const phrases = new Set();
for (const occ of grams.values()) {
  if (occ.length < 2 || occ.length > 80) continue;
  for (let x = 0; x < occ.length; x++) for (let y = x + 1; y < occ.length; y++) {
    const [s1, a1, i1] = occ[x], [s2, a2, i2] = occ[y];
    if (s1 === s2 && a1 === a2) continue;
    const A = T[s1][a1], B = T[s2][a2];
    let l = 0; while (i1 - l - 1 >= 0 && i2 - l - 1 >= 0 && A[i1 - l - 1] === B[i2 - l - 1]) l++;
    let r = N; while (i1 + r < A.length && i2 + r < B.length && A[i1 + r] === B[i2 + r]) r++;
    phrases.add(A.slice(i1 - l, i1 + r).join(" "));
  }
}
const groups = new Map();
for (const p of phrases) {
  const pw = p.split(" "), occ = grams.get(pw.slice(0, N).join(" ")), mem = [], seen = new Set();
  for (const [s, a, i] of occ) {
    const k = s + ":" + a; if (seen.has(k)) continue;
    if (pw.every((w, j) => T[s][a][i + j] === w)) { seen.add(k); mem.push([s + 1, a + 1, i, pw.length]); }
  }
  if (mem.length < 2 || mem.length > MAXM || new Set(mem.map((m) => m[0])).size < 2) continue;
  const key = mem.map((m) => m[0] + ":" + m[1]).sort().join(",");
  const old = groups.get(key);
  if (!old || old[0][3] < pw.length) groups.set(key, mem);
}
const out = [...groups.values()].sort((g, h) => g[0][0] - h[0][0] || g[0][1] - h[0][1]);
const juz = []; for (let j = 1; j <= 30; j++) { const m = getJuzMeta(j); juz.push(m.first); }
fs.writeFileSync(new URL("../site/similar.json", import.meta.url), JSON.stringify({ g: out, juz }));
console.log("groups", out.length, "bytes", JSON.stringify(out).length, JSON.stringify(getJuzMeta(2)));
