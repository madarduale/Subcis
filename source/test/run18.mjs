import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("quran") ? Q : SU) });
const played = []; let hold = false; let cur = null;
w.Audio = class { constructor(){ this.l = {}; this.currentTime = 0; this.ended = false; cur = this; } addEventListener(k, f){ (this.l[k] ||= []).push(f); }
  set src(v){ this._s = v; this.currentTime = 0; this.ended = false; } get src(){ return this._s; }
  play(){ played.push(this._s); this.currentTime = 0.5; if (!hold) setTimeout(() => { if (this._paused) return; this.ended = true; (this.l.ended || []).forEach((f) => f()); }, 5); this._paused = false; return Promise.resolve(); }
  pause(){ this._paused = true; }
  finish(){ this.ended = true; (this.l.ended || []).forEach((f) => f()); } };
w.webkitSpeechRecognition = class { start(){} stop(){} }; w.confirm = () => true;
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event","DOMParser","KeyboardEvent"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true}); globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
const realST = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...r) => realST(f, Math.min(ms, 20), ...r);
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>realST(r,ms)); await sleep(60); const $=(id)=>w.document.getElementById(id);
const vis = (id) => !$(id).classList.contains("hidden"); let fails = 0;
const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const code = (u) => u.slice(-10, -4);
$("tabHifz").click(); await sleep(5); $("hzOpenLoop").click(); await sleep(5);
$("hzLoopSurah").value = "1"; $("hzLoopSurah").dispatchEvent(new w.Event("change"));
$("hzLoopFrom").value = "1"; $("hzLoopTo").value = "3"; $("hzLoopTo").dispatchEvent(new w.Event("change"));
$("hzLoopN").value = "2"; $("hzLoopJoin").checked = false;
hold = true; played.length = 0; $("hzLoopGo").click(); await sleep(5);
ok(!vis("hzLoopGo") && vis("hzLoopRun") && $("hzLoopPause").textContent === "Pause", "running shows Pause/Restart/Finish");
ok($("hzLoopSurah").disabled, "settings locked while running");
cur.finish(); await sleep(30); cur.finish(); await sleep(30); // now at item 3 (ayah 2, 1st)
ok(code(played.at(-1)) === "001002", "on ayah 2: " + played.map(code).join(","));
$("hzLoopPause").click(); await sleep(5);
ok($("hzLoopPause").textContent === "Resume" && $("hzLoopStep").textContent.startsWith("Paused"), "paused: " + $("hzLoopStep").textContent);
const n0 = played.length; $("hzLoopPause").click(); await sleep(5);
ok(played.length === n0 + 1 && code(played.at(-1)) === "001002" && $("hzLoopPause").textContent === "Pause", "resume continues ayah 2, not from start: " + code(played.at(-1)));
$("hzLoopRestart").click(); await sleep(5);
ok(code(played.at(-1)) === "001001" && $("hzLoopStep").textContent.includes("1 of 2"), "restart goes to ayah 1: " + $("hzLoopStep").textContent);
$("hzLoopFinish").click(); await sleep(5);
ok(vis("hzLoopGo") && !vis("hzLoopRun") && !$("hzLoopSurah").disabled, "finish returns to Start");
// sheet
$("hzBack2").click(); $("hzOpenMap").click(); await sleep(5);
ok(!vis("hzSheet"), "sheet closed at first");
$("hzMapGrid").children[113].click(); await sleep(5);
ok(vis("hzSheet") && $("hzMapDetail").textContent.includes("114.") && w.document.body.classList.contains("pkOpen"), "tap last surah opens sheet over page: " + $("hzMapDetail").textContent.replace(/\s+/g, " ").slice(0, 60));
[...$("hzMapDetail").querySelectorAll("button")].find(b => b.textContent.includes("Mark all")).click(); await sleep(5);
ok(vis("hzSheet") && $("hzMapGrid").children[113].classList.contains("fresh") && $("hzMapDetail").textContent.includes("6 of 6"), "mark keeps sheet open, tile fresh");
$("hzSheetBg").click(); await sleep(5); ok(!vis("hzSheet") && !w.document.body.classList.contains("pkOpen"), "tap outside closes");
$("hzMapGrid").children[0].click(); w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await sleep(5); ok(!vis("hzSheet"), "escape closes");
$("hzMapGrid").children[0].click(); await sleep(5); $("tabAdhkar").click(); await sleep(5); ok(!vis("hzSheet"), "leaving tab closes sheet");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
