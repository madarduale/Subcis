// Words light up with the reciter (quran-align timings).
import { JSDOM } from "jsdom"; import fs from "fs";
import { segmentAt } from "../src/follow.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const segs = [[0, 1, 60, 610], [1, 2, 620, 1310], [2, 4, 1320, 2450]];
ok(segmentAt(segs, 0) === null && segmentAt(segs, 300)[0] === 0 && segmentAt(segs, 700)[0] === 1 && segmentAt(segs, 2000)[1] === 4, "the segment at each moment");
ok(segmentAt(segs, 4000) === null && segmentAt(null, 10) === null, "nothing after the ayah, or without timings");
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
for (const f of ["alafasy", "husary", "husary-muallim", "minshawy", "abdulbasit", "sudais"]) {
  const n = fs.readdirSync("site/timings/" + f).length; const d = JSON.parse(fs.readFileSync(`site/timings/${f}/1.json`));
  ok(n === 114 && d["7"].length >= 8 && d["7"].every((x) => x[1] <= 9), `${f}: 114 surahs, Al-Fatiha 7 fits the app's 9 words`);
}
const html = fs.readFileSync("site/index.html", "utf8");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
const fetched = [];
w.fetch = async (u) => { u = String(u); fetched.push(u); const m = u.match(/timings\/([^/]+)\/(\d+)\.json/); if (m) return { ok: true, json: async () => JSON.parse(fs.readFileSync(`site/timings/${m[1]}/${m[2]}.json`)) }; return { ok: true, json: async () => (u.includes("quran") ? Q : JSON.parse(SU)), text: async () => "" }; };
// Audio that plays slowly: the test moves its clock
const audios = [];
w.Audio = class { constructor() { this.paused = true; this.currentTime = 0; audios.push(this); this.l = {}; } set src(v) { this._s = v; this.currentTime = 0; } get src() { return this._s; } addEventListener(n, f) { (this.l[n] ||= []).push(f); } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } end() { this.paused = true; this.onended?.(); (this.l.ended || []).forEach((f) => f()); } };
w.scrollTo = () => {}; for (const k of ["window", "document", "localStorage", "HTMLElement", "Node", "Event"]) globalThis[k] = k === "window" ? w : w[k]; Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
globalThis.Audio = w.Audio; globalThis.fetch = w.fetch; globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w); globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w);
new Function(fs.readFileSync("test/app.test.js", "utf8").replace(/^export .*$/m, ""))();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); await sleep(60); const $ = (id) => w.document.getElementById(id);
const lit = (root) => [...root.querySelectorAll(".w")].map((e, i) => (e.classList.contains("say") ? i : -1)).filter((i) => i >= 0);
// practice: the reciter starts, Al-Fatiha 2
$("surah").value = "1"; $("surah").dispatchEvent(new w.Event("change")); $("fromAyah").value = "2"; $("toAyah").value = "3";
$("startApp").checked = true; $("reciter").value = "Alafasy_128kbps"; $("handsFree").checked = false;
$("startBtn").click(); await sleep(300);
const main = audios.find((x) => x._s?.includes("Alafasy_128kbps/001002"));
ok(!!main, "the reciter plays Al-Fatiha 2");
ok(fetched.some((u) => u.endsWith("timings/alafasy/1.json")), "it loads Alafasy's timings for Al-Fatiha");
const t2 = JSON.parse(fs.readFileSync("site/timings/alafasy/1.json"))["2"];
main.currentTime = (t2[0][2] + 50) / 1000; await sleep(60);
ok(JSON.stringify(lit($("ayahText"))) === JSON.stringify([0]), "the first word lights up at its time");
main.currentTime = (t2[2][2] + 50) / 1000; await sleep(60);
ok(JSON.stringify(lit($("ayahText"))) === JSON.stringify([2]), "then the third word, and the first goes out");
main.end(); await sleep(80);
ok(lit($("ayahText")).length === 0, "nothing stays lit after the ayah");
$("stopBtn").click(); await sleep(50);
// Hifz repeat loop
$("tabHifz").click(); await sleep(20);
const ob = [...w.document.querySelectorAll("button")].find((b) => b.id === "hzOpenLoop" || /Repeat loop|repeat/i.test(b.textContent) && b.closest("#hzHome"));
ob?.click(); await sleep(20);
$("hzLoopSurah").value = "1"; $("hzLoopSurah").dispatchEvent(new w.Event("change")); $("hzLoopFrom").value = "1"; $("hzLoopTo").value = "1";
$("hzLoopGo").click(); await sleep(80);
const la = audios.filter((x) => x._s?.includes("001001")).at(-1);
ok(!!la && $("hzLoopText").querySelectorAll(".w").length === 4, "the repeat loop shows the ayah's words one by one");
const t1 = JSON.parse(fs.readFileSync("site/timings/alafasy/1.json"))["1"];
la.currentTime = (t1[1][2] + 30) / 1000; await sleep(60);
ok(JSON.stringify(lit($("hzLoopText"))) === JSON.stringify([1]), "the loop lights up the word being recited");
$("hzLoopFinish").click(); await sleep(20);
ok(!w.document.querySelector("#hzLoopText .say"), "stopping the loop clears it");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
