// Quran Lab additions: tap-a-word tajweed rules, and the soft ghunna check.
import { JSDOM } from "jsdom"; import fs from "fs";
import { judge } from "../src/tf.js";
import { rulesInText, rulesFromReference, rulesForWord } from "../src/wordrules.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const Q = JSON.parse(fs.readFileSync("site/quran.json"));
const ids = (s, a, k) => { const ws = Q[s - 1][a - 1].split(" "); return rulesInText(ws, k, ws[k - 2] || "").map((r) => r.id + (r.note ? ":" + r.note : "")); };
// ---- the app's own reading of the text ----
ok(ids(1, 7, 3).includes("izhar"), "أَنْعَمْتَ: izhar");
ok(ids(80, 27, 1).includes("iqlab"), "فَأَنۢبَتْنَا: iqlab");
ok(ids(2, 2, 6).includes("idgham"), "هُدًى لِّلْمُتَّقِينَ: idgham without ghunnah");
ok(ids(104, 8, 2).includes("idgham_shafawi"), "عَلَيْهِم مُّؤْصَدَةٌ: merged mim");
ok(ids(79, 14, 2).includes("ikhfa_shafawi"), "هُم بِٱلسَّاهِرَةِ: hidden mim");
ok(ids(108, 1, 1).includes("ghunnah") && ids(108, 1, 1).includes("madd_munfasil"), "إِنَّآ أَعْطَيْنَـٰكَ: ghunnah and separated madd");
ok(ids(69, 1, 1).includes("madd_lazim"), "ٱلْحَآقَّةُ: necessary madd");
ok(ids(112, 2, 2).includes("qalqalah_kubra"), "ٱلصَّمَدُ: strong qalqalah at the stop");
ok(ids(96, 1, 1).includes("qalqalah"), "ٱقْرَأْ: qalqalah");
ok(ids(112, 2, 1).includes("allah:heavy") && ids(1, 1, 2).includes("allah:light"), "Allah: heavy in ٱللَّهُ ٱلصَّمَدُ, light after بِسْمِ");
ok(ids(24, 37, 1).includes("ra:light") && ids(98, 2, 1).includes("ra:heavy"), "ra: light with kasra, heavy with fatha");
ok(ids(1, 7, 1).includes("tafkheem"), "صِرَٰطَ: heavy letters");
// ---- Quran Lab's data, when TajweedFormer is on ----
const rw = { index: 0, offset: 0, units: [1, 2, 3], flags: [{ ghunna: 2 }, { qalqalah: 1 }, { tafkheem: 1 }], madd: [{ unit: 1, maddClass: "free", allowed: [2, 4, 5] }] };
const fr = rulesFromReference(rw).map((r) => r.id + (r.note ? ":" + r.note : ""));
ok(fr.includes("ghunnah") && fr.includes("qalqalah") && fr.includes("tafkheem") && fr.includes("madd_munfasil:2/4/5"), "reference flags become rules, with madd counts: " + fr);
ok(rulesFromReference({ flags: [{ ghunna: 3 }, { ghunna: 4 }], madd: [{ maddClass: "free", allowed: [2, 4, 6] }] }, { last: true }).map((r) => r.id).join() === "ikhfa,idgham_g,madd_arid", "ikhfa, idgham and the madd at a stop");
const both = rulesForWord(["إِنَّآ", "أَعْطَيْنَـٰكَ"], 1, "", { flags: [{}, { ghunna: 2 }], madd: [{ maddClass: "free", allowed: [4, 5] }] });
ok(both.filter((r) => r.id === "madd_munfasil").length === 1 && both.find((r) => r.id === "madd_munfasil").note === "4/5", "data and text together: one entry, with Quran Lab's counts");

// ---- Quran Lab's MFA rule index ----
import { rulesFromIndex } from "../src/wordrules.js";
const IX = JSON.parse(fs.readFileSync("site/ruleidx.json", "utf8")).ayahs;
const ixr = (s, a, k) => { const ws = Q[s - 1][a - 1].split(" "); return rulesForWord(ws, k, ws[k - 2] || "", null, IX[`${s}:${a}`]).map((r) => r.id + (r.note ? ":" + r.note : "")); };
ok(Object.keys(IX).length === 6231, "rule index covers 6,231 ayahs");
ok(ixr(1, 1, 4).includes("madd_arid:2/4/6") && !ixr(1, 1, 4).includes("madd_tabii"), "ٱلرَّحِيمِ: madd at the stop, 2, 4 or 6 counts");
ok(ixr(1, 7, 9).includes("madd_lazim:6"), "ٱلضَّآلِّينَ: necessary madd, 6 counts");
ok(ixr(108, 1, 1).includes("madd_munfasil:4/5") && ixr(108, 1, 1).includes("ghunnah"), "إِنَّآ: separated madd 4 or 5, and the text's ghunnah");
ok(ixr(112, 2, 2).includes("qalqalah_kubra"), "ٱلصَّمَدُ: strong qalqalah from the index");
ok(rulesFromIndex(null, 1, ["x"]) === null, "an ayah missing from the index falls back to the text");

// ---- ghunna check (TajweedFormer) ----
const units = [5, 31, 7, 1, 8, 32], wordsOf = [0, 0, 0, 0, 1, 1];
const C = 40, BL = 0, plan = [BL, 5, 5, 31, 31, 7, 7, 7, 7, BL, BL, 8, 8, 32, 32, BL, BL, BL];
const F = plan.length, vals = new Float32Array(F * C).fill(-10); plan.forEach((id, f) => { vals[f * C + id] = -0.05; });
const timing = { frameMs: 20, frames: F, classes: C, values: vals };
const ghH = (none) => ({ frameMs: 20, frames: F, classes: 5, values: new Float32Array(F * 5).map((_, i) => (i % 5 === 0 ? none : (1 - none) / 4)) });
const words = [{ index: 0, offset: 0, units: [5, 31, 7], flags: [{}, {}, { ghunna: 2 }], madd: [] }, { index: 1, offset: 4, units: [8, 32], flags: [{}, {}], madd: [] }];
const run = (none, strict) => judge({ heads: { get: (n) => ({ timing_log_probs: timing, attr_ghunna: ghH(none) })[n] || null }, ref: { units, words: wordsOf }, words, cal: { context: () => ({}), json: {} }, context: "d", tokens: { blank: BL, wordBar: 1 }, strict });
ok(JSON.stringify(run(0.95)) === JSON.stringify([{ word: 1, cls: "ghunna", exp: true }]), "no ghunna heard where shadda nun expects one: a 'maybe' on word 1");
ok(run(0.3).length === 0, "ghunna heard: nothing flagged");
ok(run(0.8).length === 0 && run(0.8, true).length === 1, "in between: only strict mode says maybe");
ok(judge({ heads: { get: (n) => ({ timing_log_probs: timing })[n] || null }, ref: { units, words: wordsOf }, words, cal: null, context: "d", tokens: { blank: BL, wordBar: 1 } }).length === 0, "an older model with no ghunna head: no ghunna check");

// ---- tap a word in practice ----
const html = fs.readFileSync("site/index.html", "utf8");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const SU = fs.readFileSync("site/surahs.json", "utf8");
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
const RIDX = JSON.parse(fs.readFileSync("site/ruleidx.json", "utf8"));
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("ruleidx") ? RIDX : String(u).includes("quran") ? Q : JSON.parse(SU)), text: async () => "" });
w.Audio = class { constructor() { this.paused = true; } play() { this.paused = false; setTimeout(() => { this.paused = true; this.onended?.(); }, 5); return Promise.resolve(); } pause() { this.paused = true; } };
w.scrollTo = () => {}; for (const k of ["window", "document", "localStorage", "HTMLElement", "Node", "Event"]) globalThis[k] = k === "window" ? w : w[k]; Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
globalThis.Audio = w.Audio; globalThis.fetch = w.fetch;
new Function(fs.readFileSync("test/app.test.js", "utf8").replace(/^export .*$/m, ""))();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); await sleep(60); const $ = (id) => w.document.getElementById(id);
const vis = (id) => !$(id).classList.contains("hidden"); const txt = (el) => el.textContent.replace(/\s+/g, " ").trim();
$("surah").value = "108"; $("surah").dispatchEvent(new w.Event("change")); $("fromAyah").value = "1"; $("toAyah").value = "1"; $("modeTajweed").checked = true;
$("startBtn").click(); await sleep(200);
ok(vis("practice") && txt($("card")).includes("Tap any word"), "practice shows the tap hint");
$("ayahText").querySelector('[data-k="1"]').click(); await sleep(30);
ok(vis("lnSheet") && txt($("lnSheetTitle")).includes("Tajweed in this word"), "tapping a word opens its tajweed");
ok(txt($("lnSheetBody")).includes("Ghunnah") && txt($("lnSheetBody")).includes("Separated madd"), "إِنَّآ: ghunnah and separated madd");
ok(txt($("lnSheetBody")).includes("rule index (mfa-quran-hafs)") && txt($("lnSheetBody")).includes("not a ruling"), "says where the rules came from, and that it's automatic help");
ok(txt($("lnSheetBody")).includes("Hold for 4 or 5 counts"), "shows the madd counts from the index");
[...$("lnSheetBody").querySelectorAll("button")].find((b) => txt(b).includes("Open the lesson")).click(); await sleep(10);
ok(!!$("lnSheetBody").querySelector(".lnRuleCard"), "Open the lesson shows the full lesson in the sheet");
ok(!/\bnull\b|\bundefined\b/.test($("lnSheetBody").textContent), "no stray null or undefined");
$("lnSheetClose").click(); await sleep(5);
$("lang").value = "so"; $("lang").dispatchEvent(new w.Event("change")); await sleep(10);
$("ayahText").querySelector('[data-k="1"]').click(); await sleep(30);
ok(txt($("lnSheetTitle")).includes("Tajwiidka eraygan"), "Somali title");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
