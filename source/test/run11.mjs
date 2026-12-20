import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
const SIM = JSON.parse(fs.readFileSync("site/similar.json", "utf8")); const AZ = JSON.parse(fs.readFileSync("site/adhkar.json", "utf8"));
w.fetch = async (u) => { u = String(u); if (u.includes("hisnmuslim")) throw new TypeError("x");
  return { ok: true, json: async () => (u.includes("similar") ? SIM : u.includes("adhkar") ? AZ : u.includes("quran") ? Q : SU) }; };
const plays = [];
w.Audio = class { constructor(src){ this.src = src; } addEventListener(){} play(){ plays.push(this.src); return Promise.resolve(); } pause(){} };
let sayText = "";
w.webkitSpeechRecognition = class { start(){ setTimeout(()=>{ this.onresult?.({ results: [[{ transcript: sayText }]] }); this.onend?.(); }, 5); } abort(){} stop(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
const fail = (m) => { console.log("FAIL", m); process.exitCode = 1; };
$("tabSimilar").click(); await sleep(30);
console.log("home:", $("simCount").textContent, "|", $("simToday").textContent, "| tab on:", $("tabSimilar").classList.contains("on"));
if ($("similar").classList.contains("hidden")) fail("similar not shown");
// practice: answer 300 questions, always checking the right answer is among the options
$("simPractice").click(); await sleep(5);
const types = {}; let bad = 0;
for (let k = 0; k < 300; k++) {
  const opts = [...$("simOpts").children]; const st = $("simQ").textContent.split(" ").slice(0, 3).join(" "); types[st] = (types[st] || 0) + 1;
  const vals = opts.map(b => b.dataset.v);
  if (vals.length < 2 || new Set(vals).size !== vals.length) { bad++; }
  // answer right on even, wrong on odd
  const wrongBtn = opts.find(b => !b.classList.contains("right"));
  (k % 2 ? opts[opts.length - 1] : opts[0]).click();
  if (![...$("simOpts").children].some(b => b.classList.contains("right"))) fail("no right answer marked");
  $("simNextQ").click(); await sleep(0);
}
console.log("question types:", JSON.stringify(types), "| bad option sets:", bad);
if (bad) fail("bad option sets");
console.log("score line:", $("simScoreLine").textContent);
$("simBack2").click(); await sleep(5);
console.log("done view:", $("simDoneText").textContent, "| missed listed:", $("simMissed").children.length);
$("simDoneBack").click(); await sleep(5);
console.log("after practice:", $("simCount").textContent, "|", $("simToday").textContent, "|", $("simMistakes").textContent, "hidden:", $("simMistakes").classList.contains("hidden"));
// exam of 10, all answered via the right option
$("simExam").click(); await sleep(5);
for (let k = 0; k < 10; k++) {
  const q = $("simQ").textContent;
  // find the right answer by clicking, then read which turned green: use a fresh approach: click first, it's recorded
  [...$("simOpts").children][0].click(); $("simNextQ").click(); await sleep(0);
}
console.log("exam:", $("simDoneTitle").textContent, $("simDoneText").textContent, "| best:", w.localStorage.getItem("subcis.simBest"));
$("simDoneBack").click(); await sleep(5);
console.log("best on home:", $("simBest").textContent);
// say the answer: find a next/prev question and speak the right answer
$("simPractice").click(); await sleep(5);
let said = false;
for (let k = 0; k < 40 && !said; k++) {
  if (!$("simSay").classList.contains("hidden")) {
    // peek the right answer by building from data: simulate a run where we say each option and see which is accepted
    const opts = [...$("simOpts").children].map(b => b.dataset.v).filter(v => !v.startsWith("("));
    sayText = opts[0].replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
    $("simSay").click(); await sleep(30);
    const chosen = [...$("simOpts").children].find(b => b.classList.contains("right") || b.classList.contains("wrong"));
    console.log("said:", sayText, "| feedback:", $("simFeedback").textContent, "| answered:", !$("simAfter").classList.contains("hidden"));
    said = true;
  } else { [...$("simOpts").children][0].click(); $("simNextQ").click(); await sleep(0); }
}
if (!said) fail("no spoken question");
$("simBack2").click(); await sleep(5); $("simDoneBack").click(); await sleep(5);
// scope: juz 30
$("simScope").value = "j30"; $("simScope").dispatchEvent(new w.Event("change")); await sleep(5);
console.log("juz 30:", $("simCount").textContent);
$("simScope").value = "s112"; $("simScope").dispatchEvent(new w.Event("change")); await sleep(5);
console.log("surah 112:", $("simCount").textContent, "| study disabled:", $("simStudy").disabled);
$("simScope").value = "s2"; $("simScope").dispatchEvent(new w.Event("change")); await sleep(5);
$("simStudy").click(); await sleep(5);
console.log("study:", $("simPos").textContent, "| cards:", $("simCards").children.length, "| first:", $("simCards").children[0].querySelector("b").textContent, "| green words:", $("simCards").querySelectorAll(".same").length);
$("simCards").querySelector(".simHead button").click(); console.log("listen:", plays.at(-1));
$("simNext").click(); console.log("next:", $("simPos").textContent);
// language
$("lang").value = "so"; $("lang").dispatchEvent(new w.Event("change")); await sleep(5);
$("simBack1").click(); await sleep(5);
console.log("somali:", $("tabSimilar").textContent, "|", $("simCount").textContent);
// recite it -> Quran practice around that ayah
$("simStudy").click(); await sleep(5);
const btns = $("simCards").children[0].querySelectorAll(".simHead button"); const ref = $("simCards").children[0].querySelector("b").textContent;
btns[1].click(); await sleep(400);
console.log("recite", ref, "-> surah", $("surah").value, "from", $("fromAyah").value, "to", $("toAyah").value, "| practice shown:", !$("practice").classList.contains("hidden") || !$("loading").classList.contains("hidden"));
