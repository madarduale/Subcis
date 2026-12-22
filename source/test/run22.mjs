// Learn: letters, harakat and tajweed lessons, and the lesson under the correction after 3 wrong tries.
import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("quran") ? Q : JSON.parse(SU)), text: async () => "" });
const played = []; w.Audio = class { constructor(){ this.paused = true; } set src(v){this._s=v} get src(){return this._s} play(){ this.paused = false; played.push(this._s); setTimeout(()=>{ this.paused = true; this.onended?.(); }, 5); return Promise.resolve(); } pause(){ this.paused = true; } };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch; globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w); globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w);
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(60); const $=(id)=>w.document.getElementById(id);
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const vis = (id) => !$(id).classList.contains("hidden");
const txt = (el) => el.textContent.replace(/\s+/g, " ").trim();
const btnIn = (root, label) => [...root.querySelectorAll("button")].find((b) => txt(b).includes(label));
const clean = (el, m) => ok(!/\bnull\b|\bundefined\b|NaN|\[object/.test(el.textContent), m + ": no stray null or undefined");

// ---- the Learn section from the practice tab ----
ok(vis("learnBtn") && txt($("learnBtn")).includes("Learn letters"), "Practice tab shows the Learn button");
$("learnBtn").click(); await sleep(30);
ok(vis("learn") && !vis("setup") && $("tabQuran").classList.contains("on"), "Learn opens inside the Practice tab");
const tiles = $("lnBody").querySelectorAll(".lnTile");
ok(tiles.length === 28, "28 letter tiles (" + tiles.length + ")");
ok($("lnBody").querySelectorAll(".lnArea").length === 3 && txt($("lnBody")).includes("The throat") && txt($("lnBody")).includes("The lips"), "letters grouped by throat, tongue and lips");
ok(!!$("lnBody").querySelector("svg.mouth.side .m-tongue[d]"), "the mouth drawing is there");
clean($("learn"), "letters view");
[...tiles].find((t) => t.textContent.includes("ق")).click(); await sleep(30);
ok(txt($("lnTitle")).includes("Qaf") && txt($("lnBody")).includes("soft palate"), "Qaf: where it comes from");
ok(txt($("lnBody")).includes("Heavy (tafkheem)") && txt($("lnBody")).includes("Bounce (qalqalah)"), "Qaf: heavy and qalqalah");
const hks = $("lnBody").querySelectorAll(".lnHk"); ok(hks.length === 4, "fatha, kasra, damma and sukun rows");
ok(!!$("lnBody").querySelector(".lnEx mark"), "the letter is marked inside the example word");
const t0 = $("lnBody").querySelector(".m-tongue").getAttribute("d"); await sleep(700);
ok($("lnBody").querySelector(".m-tongue").getAttribute("d") !== t0, "the tongue moves");
played.length = 0; hks[0].querySelector(".lnPlay").click(); await sleep(20);
ok(played[0]?.startsWith("https://audio.qurancdn.com/wbw/") && played[0].endsWith("_001.mp3"), "a first-word example plays the word from Quran.com: " + played[0]);
ok(!!btnIn($("lnBody"), "Compare with ك"), "Qaf offers Compare with Kaf");
btnIn($("lnBody"), "Compare with ك").click(); await sleep(20);
ok($("lnBody").querySelectorAll("svg.mouth.side").length === 2 && txt($("lnBody")).includes("further back"), "Qaf and Kaf side by side, with the tip");
btnIn($("lnBody"), "ق").click(); await sleep(10);
btnIn($("lnBody"), "Next").click(); await sleep(10); ok(txt($("lnTitle")).includes("Kaf"), "Next goes to Kaf");
// every letter opens without errors and has its examples
let bad = [];
for (const t of [...$("lnBody").ownerDocument.querySelectorAll(".lnTile")]) void t;
$("lnBack").click(); await sleep(10); $("learnBtn").click(); await sleep(10);
for (let i = 0; i < 28; i++) { const tl = $("lnBody").querySelectorAll(".lnTile")[i]; tl.click(); await sleep(2); if ($("lnBody").querySelectorAll(".lnHk").length < 4 || /null|undefined/.test($("lnBody").textContent)) bad.push(txt($("lnTitle")) + ":" + $("lnBody").querySelectorAll(".lnHk").length + ":" + (()=>{const t=$("lnBody").textContent,j=t.search(/null|undefined/);return JSON.stringify(t.slice(Math.max(0,j-40),j+10))})()); $("lnBack").click(); await sleep(2); }
ok(bad.length === 0, "all 28 letters open with 4 example rows" + (bad.length ? " (bad: " + bad + ")" : ""));
// a letter whose example isn't the first word plays the whole ayah slowly
$("learnBtn").click(); await sleep(5);
[...$("lnBody").querySelectorAll(".lnTile")].find((t) => t.textContent.includes("ظ")).click(); await sleep(10);
const sk = $("lnBody").querySelectorAll(".lnHk")[3]; played.length = 0; sk.querySelector(".lnPlay").click(); await sleep(10);
ok(played[0]?.includes("everyayah.com/data/Husary_Muallim_128kbps/") && txt(sk).includes("whole ayah plays"), "a later word plays the whole ayah, with a note");
// harakat
$("lnBack").click(); await sleep(5); btnIn($("lnTabs"), "Harakat").click(); await sleep(10);
ok($("lnBody").querySelectorAll(".lnRuleCard").length === 7 && $("lnBody").querySelectorAll("svg.mouth.front").length === 7, "7 harakat, each with the lips drawing");
ok(txt($("lnBody")).includes("Round the lips") && txt($("lnBody")).includes("Tanween"), "harakat texts");
clean($("learn"), "harakat view");
// tajweed
btnIn($("lnTabs"), "Tajweed").click(); await sleep(10);
const groups = $("lnBody").querySelectorAll("details.lnGroup"); ok(groups.length === 5, "5 tajweed groups");
let rules = 0, exs = 0; for (const g of groups) { g.open = true; g.dispatchEvent(new w.Event("toggle")); await sleep(2); rules += g.querySelectorAll(".lnRuleCard").length; for (const c of g.querySelectorAll(".lnRuleCard")) if (c.querySelector(".lnEx")) exs++; }
ok(rules === 19 && exs === 19, `19 rules, each with an example (${rules}, ${exs})`);
ok(txt($("lnBody")).includes("Iqlab") && txt($("lnBody")).includes("Necessary madd"), "rule names");
const ig = [...$("lnBody").querySelectorAll(".lnRuleCard")].find((c) => txt(c).includes("Idgham with ghunnah"));
ok(ig && ig.querySelectorAll(".lnEx mark").length >= 2, "a rule between two words marks both words in the ayah");
clean($("learn"), "tajweed view");
// languages
$("lang").value = "so"; $("lang").dispatchEvent(new w.Event("change")); await sleep(20);
ok(txt($("lnTabs")).includes("Xarfaha") && txt($("lnTabs")).includes("Tajwiidka"), "Somali");
$("lang").value = "ar"; $("lang").dispatchEvent(new w.Event("change")); await sleep(20);
btnIn($("lnTabs"), "الحروف").click(); await sleep(5);
ok(txt($("lnBody")).includes("الحلق") && txt($("learnBtn")).includes("تعلّم"), "Arabic");
$("lang").value = "en"; $("lang").dispatchEvent(new w.Event("change")); await sleep(20);
$("lnBack").click(); await sleep(5);
ok(vis("setup") && !vis("learn"), "Back returns to the practice setup");

// ---- 3 wrong tries on the same word: the lesson shows under the correction ----
const btn = (t) => [...w.document.querySelectorAll("#actions button")].find((b) => b.textContent === t);
$("surah").value = "1"; $("surah").dispatchEvent(new w.Event("change")); $("fromAyah").value = "5"; $("toAyah").value = "5"; $("modeTajweed").checked = true;
$("startBtn").click();
for (let i = 0; i < 3; i++) { if (i) (btn("Try again") || btn("Recite again")).click(); await sleep(2200); if (i < 2) ok(!vis("fixLesson"), `try ${i + 1}: no lesson yet`); }
ok(vis("focus") && vis("fixLesson"), "after 3 tries: correction words and the lesson card");
const card = $("fixLesson").querySelector(".lnFix");
ok(card && txt(card).includes("Lesson for this mistake") && txt(card).includes("Shadda"), "the lesson is for the mistake heard (shadda)");
ok(!!card.querySelector("svg.mouth") && !!card.querySelector(".lnFixEx mark"), "with the mouth drawing and an example");
clean($("fixLesson"), "lesson card");
played.length = 0; btnIn(card, "Hear an example").click(); await sleep(30);
ok(played.some((p) => p.includes("qurancdn") || p.includes("Muallim")), "Hear an example plays a recording");
btnIn(card, "Open the lesson").click(); await sleep(20);
ok(vis("lnSheet") && txt($("lnSheetBody")).includes("doubled"), "Open the lesson shows the full lesson over the practice");
$("lnSheetClose").click(); await sleep(5); ok(!vis("lnSheet") && vis("practice"), "closing it goes back to the practice");
(btn("Recite again") || btn("Try again")).click(); await sleep(50);
ok(!vis("fixLesson"), "reciting again clears the lesson card");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
