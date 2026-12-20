// Finds which ayahs each Quran passage in the adhkar is (by its words), so the app can play it
// from EveryAyah. Writes src/quran-refs.json: { [item id]: [[surah, firstAyah, lastAyah]] }.
import fs from "node:fs";
const Q = JSON.parse(fs.readFileSync("site/quran.json")), AZ = JSON.parse(fs.readFileSync("site/adhkar.json"));
const norm = (s) => s.replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "").replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي")
  .replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^\u0621-\u064A\s]/g, " ").replace(/\s+/g, " ").trim();
const W = (s) => norm(s).split(" ").filter(Boolean);
const A = Q.map((s) => s.map(W));
const lcs = (a, b) => { const dp = new Array(b.length + 1).fill(0); for (let i = 1; i <= a.length; i++) { let p = 0; for (let j = 1; j <= b.length; j++) { const t = dp[j]; dp[j] = a[i - 1] === b[j - 1] ? p + 1 : Math.max(dp[j], dp[j - 1]); p = t; } } return dp[b.length]; };
const out = {};
for (const c of AZ.cats) for (const it of c.items) {
  const iw = W(it.t), set = new Set(iw);
  if (iw.length < 4) continue;
  let best = null;
  for (let s = 0; s < 114; s++) for (let a = 0; a < A[s].length; a++) {
    const aw = A[s][a]; if (aw.length < 1) continue;
    if (aw.filter((w) => set.has(w)).length / aw.length < 0.6) continue;
    // extend over the following ayahs while they are in the item too
    let e = a, words = [...aw];
    while (e + 1 < A[s].length) { const nx = A[s][e + 1]; if (nx.filter((w) => set.has(w)).length / nx.length < 0.6) break; e++; words = words.concat(nx); }
    const cov = lcs(iw, words) / iw.length, fit = lcs(iw, words) / Math.max(iw.length, words.length);
    if (!best || fit > best.fit) best = { s: s + 1, a: a + 1, e: e + 1, fit, cov };
  }
  // An ayah written a little differently can be missed at the start: take it in when that fits better.
  while (best && best.a > 1) {
    const ws = A[best.s - 1].slice(best.a - 2, best.e).flat(), f = lcs(iw, ws) / Math.max(iw.length, ws.length);
    if (f <= best.fit) break; best.a--; best.fit = f;
  }
  // The text numbers its ayahs, like ﴿1﴾ … ﴿6﴾: trust those numbers for the range's ends.
  const nums = [...it.t.matchAll(/﴿\s*([0-9٠-٩]+)\s*﴾/g)].map((m) => +m[1].replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (best && nums.length && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1) && nums.at(-1) <= A[best.s - 1].length
      && nums[0] <= best.e && nums.at(-1) >= best.a) { best.a = nums[0]; best.e = nums.at(-1);
    const ws = A[best.s - 1].slice(best.a - 1, best.e).flat(); best.fit = lcs(iw, ws) / Math.max(iw.length, ws.length); }
  if (best && best.fit >= 0.75) out[it.id] = [[best.s, best.a, best.e]];
  if (best && best.fit >= 0.5) console.log(it.id, c.name.slice(0, 22), best ? `${best.s}:${best.a}-${best.e} fit ${best.fit.toFixed(2)}` : "none", "|", norm(it.t).slice(0, 40));
}
fs.writeFileSync("src/quran-refs.json", JSON.stringify(out));
console.log(Object.keys(out).length, "items mapped");
