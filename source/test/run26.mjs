// When the listening files fail to load: the reason shows, and Try again loads them without reopening the app.
import { JSDOM } from "jsdom"; import fs from "fs";
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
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
globalThis.__failTilawa = 1;
new Function(fs.readFileSync("test/app.test.js", "utf8").replace(/^export .*$/m, ""))();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); await sleep(60); const $ = (id) => w.document.getElementById(id);
$("surah").value = "1"; $("surah").dispatchEvent(new w.Event("change")); $("fromAyah").value = "2"; $("toAyah").value = "3";
$("startMe").checked = true; $("handsFree").checked = false;
$("startBtn").click(); await sleep(200);
ok(/couldn't load/.test($("notice").textContent), "the failure message shows");
ok(/Reason: TilawaLoadError: Could not load the model: 404 fetching/.test($("notice").textContent), "with the real reason");
ok(/I recited it/.test($("practice").textContent), "and taking turns still works");
$("retryListen").click(); await sleep(300);
ok(!/couldn't load/.test($("notice").textContent) && !$("retryListen"), "Try again loads the listening files and clears the message");
ok(!$("practice").classList.contains("hidden"), "it stays on the same practice");
ok(/Start reciting|Listening/i.test($("practice").textContent), "and now this turn can be checked");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
