import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("quran") ? Q : SU) });
const played = [];
w.Audio = class { constructor(){ this.l = {}; } addEventListener(k, f){ (this.l[k] ||= []).push(f); } set src(v){ this._s = v; } get src(){ return this._s; }
  play(){ played.push(this._s); setTimeout(() => { this.onended?.(); (this.l.ended || []).forEach((f) => f()); }, 3); return Promise.resolve(); } pause(){} };
w.webkitSpeechRecognition = class { start(){} stop(){} }; w.confirm = () => true;
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event","DOMParser"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true}); globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
const realST = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...r) => realST(f, Math.min(ms, 20), ...r);
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>realST(r,ms)); await sleep(60); const $=(id)=>w.document.getElementById(id);
const vis = (id) => !$(id).classList.contains("hidden"); let fails = 0;
const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const tabs = [...$("tabQuran").parentElement.children].map(b => b.textContent.trim());
ok(tabs.join("|") === "Practice|Hifz|Halaqa|Similar|Adhkar|Reasons", "tabs: " + tabs.join(" | "));
$("tabHifz").click(); await sleep(10);
ok(vis("hifz") && vis("hzHome") && $("tabHifz").classList.contains("on") && !$("tabQuran").classList.contains("on"), "hifz home shows, tab on");
ok($("hzSummary").textContent.startsWith("Nothing marked"), "empty summary: " + $("hzSummary").textContent);
// plan
$("hzOpenPlan").click(); await sleep(5); ok(vis("hzPlanView"), "plan setup opens");
$("hzPlanSurah").value = "78"; $("hzPlanSurah").dispatchEvent(new w.Event("change")); $("hzPlanAyah").value = "1"; $("hzPlanDaily").value = "5"; $("hzDirFwd").checked = true;
$("hzPlanSave").click(); await sleep(5);
const parts = [...$("hzToday").querySelectorAll(".hzPart")].map(p => p.className.split(" ")[1] + ":" + [...p.querySelectorAll(".hzRangeTxt")].map(x => x.textContent).join(","));
ok(vis("hzHome") && parts[0].includes("An-Naba 1–5"), "today: " + parts.join(" / "));
$("hzToday").querySelector(".hzPart.sabaq .hzCheck").click(); await sleep(5);
ok($("hzSummary").textContent.startsWith("5 ayahs memorized"), "after mark: " + $("hzSummary").textContent);
ok($("hzToday").querySelector(".hzPart.sabaq").classList.contains("done"), "sabaq card done");
// loop
$("hzOpenLoop").click(); await sleep(5); ok(vis("hzLoopView"), "loop opens on " + $("hzLoopRef").textContent);
$("hzLoopSurah").value = "1"; $("hzLoopSurah").dispatchEvent(new w.Event("change"));
$("hzLoopFrom").value = "1"; $("hzLoopTo").value = "2"; $("hzLoopTo").dispatchEvent(new w.Event("change"));
$("hzLoopN").value = "2"; $("hzLoopJoin").checked = true; $("hzLoopJ").value = "1";
played.length = 0; $("hzLoopGo").click(); await sleep(400);
const seq = played.map(u => u.slice(-10, -4)).join(",");
ok(seq === "001001,001001,001002,001002,001001,001002", "loop order: " + seq);
ok($("hzLoopStep").textContent.includes("finished"), "loop end: " + $("hzLoopStep").textContent);
ok(played[0].startsWith("https://everyayah.com/data/"), "audio from EveryAyah");
// hints
$("hzBack2").click(); $("hzOpenHints").click(); await sleep(5); ok(vis("hzHintsView"), "hints open");
$("hzHintSurah").value = "1"; $("hzHintSurah").dispatchEvent(new w.Event("change")); await sleep(5);
$("hzLvl0").click(); const full = $("hzHintText").textContent;
$("hzLvl3").click(); const l3 = $("hzHintText").textContent; $("hzLvl4").click(); const l4 = $("hzHintText").textContent;
ok(full.includes("بِسْمِ") && !l3.includes("بِسْمِ") && l4 !== full, "levels: [" + full.slice(0, 20) + "] [" + l3.slice(0, 20) + "] [" + l4.slice(0, 15) + "]");
const hid = $("hzHintText").querySelector("span"); hid.click(); ok(hid.textContent === "بِسْمِ", "tap reveals: " + hid.textContent);
$("hzHintNext").click(); ok($("hzHintRef").textContent.includes("2"), "next ayah: " + $("hzHintRef").textContent);
// mistake notebook through real practice
globalThis.__mistake = true; $("hzHintPrev").click(); $("hzHintRecite").click(); await sleep(1500);
ok(vis("done") || vis("practice"), "recite opened practice: " + ["setup","practice","done"].filter(vis));
await sleep(800);
$("tabHifz").click(); await sleep(10);
ok($("hzNotesBadge").textContent === "2", "badge: " + $("hzNotesBadge").textContent);
$("hzOpenNotes").click(); await sleep(5);
ok($("hzNotesList").querySelectorAll(".hzNote").length === 1 && [...$("hzNotesList").querySelectorAll(".miss")].map(x=>x.textContent).join(" ") === Q[0][0].split(" ").slice(1,3).join(" "), "notebook: " + $("hzNotesList").textContent.replace(/\s+/g, " ").slice(0, 120));
globalThis.__mistake = false; $("hzNotesList").querySelector(".hzNote .primary").click(); await sleep(2300);
$("tabHifz").click(); $("hzOpenNotes").click(); await sleep(5);
ok($("hzNf_fixed").textContent === "Fixed (1)" && $("hzNf_open").textContent === "To fix (1)", "fixed after right recital: " + $("hzNf_open").textContent + " / " + $("hzNf_fixed").textContent);
// map
$("hzBack4").click(); $("hzOpenMap").click(); await sleep(5);
const tiles = $("hzMapGrid").children; ok(tiles.length === 114, "114 tiles");
ok(tiles[77].classList.contains("part") && tiles[0].classList.contains("none"), "statuses 78=" + tiles[77].className + " 1=" + tiles[0].className);
tiles[0].click(); await sleep(5); ok(vis("hzSheet"), "sheet: " + $("hzMapDetail").textContent.replace(/\s+/g, " ").slice(0, 90));
[...$("hzMapDetail").querySelectorAll("button")].find(b => b.textContent.includes("Mark all")).click(); await sleep(5);
ok($("hzMapGrid").children[0].classList.contains("fresh") || $("hzMapGrid").children[0].classList.contains("old"), "after mark all: " + $("hzMapGrid").children[0].className + " | " + $("hzMapSum").textContent);
// languages
for (const l of ["so", "ar"]) { $("lang").value = l; $("lang").dispatchEvent(new w.Event("change")); await sleep(5);
  const tb = [...$("tabQuran").parentElement.children].map(b => b.textContent.trim()).join(" | ");
  const missing = [...w.document.querySelectorAll("#hifz [data-t]")].filter(e => !e.textContent.trim()).length;
  ok(!/undefined/.test($("hifz").textContent) && missing === 0, `${l}: ${tb} | ${$("hzMapSum").textContent}`); }
ok($("hzMapSum").textContent.startsWith("حفظت"), "map text follows language");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
