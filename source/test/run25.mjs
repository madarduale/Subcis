// Voice coach screen: pick an ayah, compare a voice with the reciter, see word notes and the maqam.
import { JSDOM } from "jsdom"; import fs from "fs";
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
const html = fs.readFileSync("site/index.html", "utf8");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const RATE = 16000, VOW = [[700, 1200], [300, 2300], [350, 800], [500, 1700], [600, 1000], [400, 2000], [280, 700], [650, 1500]];
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// A made-up voice that says one vowel per word at the word's time. mod(k) changes a word: {st, stretch}
function voice(segs, base, mod = () => ({}), pace = 1) {
  const out = []; let ph = 0, t = 0;
  const lead = Math.round((segs[0][2] / 1000) * RATE * pace); for (let i = 0; i < lead; i++) out.push(0);
  segs.forEach((g, k) => {
    const m = mod(k), n = Math.round(((g[3] - g[2]) / 1000) * RATE * pace * (m.stretch || 1)), [f1, f2] = VOW[(k * 3) % 8];
    for (let i = 0; i < n; i++) { const f = base * 2 ** (((k % 3) * 2 + (m.st || 0) + 0.15 * Math.sin((2 * Math.PI * 5 * i) / RATE)) / 12); ph += (2 * Math.PI * f) / RATE; let v = 0; for (let hh = 1; hh * f < 5000; hh++) { const hf = hh * f; v += (1 / (1 + ((hf - f1) / 120) ** 2) + 0.6 / (1 + ((hf - f2) / 160) ** 2) + 0.02) * Math.sin(hh * ph); } out.push(v * Math.min(1, i / 300, (n - i) / 300) * 0.15 + (rnd() - 0.5) * 0.002); }
    const gap = k + 1 < segs.length ? Math.round(((segs[k + 1][2] - g[3]) / 1000) * RATE * pace) : RATE / 2; for (let i = 0; i < gap; i++) out.push((rnd() - 0.5) * 0.002);
  });
  return Float32Array.from(out);
}
const T = JSON.parse(fs.readFileSync("site/timings/alafasy/1.json"));
const decoded = [];
w.__coachDecode = async (url) => {
  decoded.push(url);
  if (url.includes("Alafasy_128kbps/001002")) return { samples: voice(T["2"], 120), rate: RATE };
  if (url.includes("Husary_128kbps/001002")) return { samples: voice(T["2"], 150, (k) => (k === 1 ? { stretch: 0.4 } : k === 2 ? { st: -5 } : {}), 1.1), rate: RATE };
  throw new Error("blocked");
};
w.fetch = async (u) => { u = String(u); const m = u.match(/timings\/([^/]+)\/(\d+)\.json/); if (m) return { ok: true, json: async () => JSON.parse(fs.readFileSync(`site/timings/${m[1]}/${m[2]}.json`)) }; if (u.includes("ruleidx")) return { ok: true, json: async () => JSON.parse(fs.readFileSync("site/ruleidx.json")) }; return { ok: true, json: async () => (u.includes("quran") ? Q : JSON.parse(SU)), text: async () => "" }; };
const audios = [];
w.Audio = class { constructor() { this.paused = true; this.currentTime = 0; audios.push(this); this.l = {}; } set src(v) { this._s = v; this.currentTime = 0; } get src() { return this._s; } addEventListener(n, f) { (this.l[n] ||= []).push(f); } load() { (this.l.loadedmetadata || []).forEach((f) => f()); } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
let played = 0;
w.AudioContext = class { constructor() { this.currentTime = 0; this.destination = {}; } createBuffer(c, n, r) { const d = new Float32Array(n); return { getChannelData: () => d, length: n }; } createBufferSource() { return { connect() {}, start() { played++; } }; } createOscillator() { return { type: "", frequency: {}, connect() {}, start() { played++; }, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; } close() { return Promise.resolve(); } };
Object.defineProperty(w.navigator, "mediaDevices", { value: { getUserMedia: () => Promise.reject(new Error("no")) }, configurable: true });
w.scrollTo = () => {}; for (const k of ["window", "document", "localStorage", "HTMLElement", "Node", "Event"]) globalThis[k] = k === "window" ? w : w[k]; Object.defineProperty(globalThis, "navigator", { value: w.navigator, configurable: true });
globalThis.Audio = w.Audio; globalThis.fetch = w.fetch; globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w); globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w);
new Function(fs.readFileSync("test/app.test.js", "utf8").replace(/^export .*$/m, ""))();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); await sleep(80); const $ = (id) => w.document.getElementById(id);
const waitFor = async (f, ms = 20000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(50); return f(); };
ok(!!$("coachBtn") && /Voice coach/.test($("coachBtn").textContent), "the Voice coach button is on the Practice screen");
$("reciter").value = "Alafasy_128kbps"; $("surah").value = "1";
$("coachBtn").click(); await sleep(50);
ok(!$("coach").classList.contains("hidden") && $("setup").classList.contains("hidden"), "it opens the voice coach screen");
ok($("coReciter").options.length === 6 && ![...$("coReciter").options].some((o) => /Maher|Muaiqly/i.test(o.value)), "only the 6 reciters with word times can be picked");
$("coAyahNo").value = "2"; $("coAyahNo").dispatchEvent(new w.Event("change")); await sleep(20);
ok($("coAyah").querySelectorAll(".w").length === Q[0][1].split(" ").length, "the ayah shows word by word");
$("coHear").click(); await sleep(50);
ok(audios.some((a) => a._s?.includes("Alafasy_128kbps/001002") && !a.paused), "Hear the reciter plays Alafasy, Al-Fatiha 2");
// the microphone is refused
$("coRec").click(); await sleep(50);
ok(/microphone/i.test($("coMsg").textContent), "a refused microphone is explained");
// an example with another reciter's voice in place of mine
ok(/Husary/.test($("coDemo").textContent) || $("coDemo").dataset.r, "an example with another reciter's voice is offered");
$("coDemo").dataset.r = "Husary_128kbps"; $("coDemo").click();
await waitFor(() => $("coResult").children.length > 0);
const notes = [...$("coResult").querySelectorAll(".coNote")];
console.log("   notes:", notes.map((n) => n.dataset.kind + "@" + n.dataset.k).join(", "), "|", $("coMsg").textContent);
ok(notes.some((n) => n.dataset.k === "1" && (n.dataset.kind === "longer" || n.dataset.kind === "madd")), "the short second word is found");
ok(notes.some((n) => n.dataset.k === "2" && n.dataset.kind === "higher"), "the low third word is found");
ok(notes.length <= 7, "a short list of notes");
ok($("coAyah").querySelector(".w.coS, .w.coT"), "the words with notes are marked in the ayah");
ok($("coResult").querySelector("svg.coChart path.coLineR") && $("coResult").querySelector("path.coLineMe").getAttribute("d").length > 20, "a pitch chart shows both voices");
ok(/Maqam/.test($("coResult").textContent) && $("coResult").querySelectorAll(".coMq").length === 8, "the maqam estimate and the 8 maqamat are shown");
ok(/Scholars differ/.test($("coResult").textContent), "it says scholars differ on maqamat");
ok(/EveryAyah/.test($("coResult").textContent), "it names where the reciter's recording came from");
const n0 = notes.find((n) => n.dataset.k === "1") || notes[0];
const before = played; n0.querySelector(".ic-mic").click(); ok(played === before + 1, "You plays my own word");
n0.querySelector(".ic-headphones").click(); await sleep(20);
ok(audios.some((a) => a._s?.includes("Alafasy_128kbps/001002") && !a.paused && a.currentTime > 0), "Reciter plays the reciter's word from its time");
$("coResult").querySelector(".coMq .coPlay").click(); ok(played > before + 1, "Hear the scale plays notes");
// Somali and Arabic
$("lang").value = "so"; $("lang").dispatchEvent(new w.Event("change")); await sleep(30);
ok(/Tababaraha codka/.test($("coTitle").textContent) && /Maqaam/.test($("coResult").textContent), "Somali");
$("lang").value = "ar"; $("lang").dispatchEvent(new w.Event("change")); await sleep(30);
ok(/مدرّب الصوت/.test($("coTitle").textContent) && /المقام/.test($("coResult").textContent), "Arabic");
$("lang").value = "en"; $("lang").dispatchEvent(new w.Event("change")); await sleep(30);
// a reciter whose recording can't be read
$("coReciter").value = "Minshawy_Murattal_128kbps"; $("coReciter").dispatchEvent(new w.Event("change")); await sleep(20);
ok($("coResult").children.length === 0, "changing the reciter clears the old result");
$("coDemo").dataset.r = "Husary_128kbps"; $("coDemo").click(); await waitFor(() => /couldn't be measured/.test($("coMsg").textContent), 5000);
ok(/couldn't be measured/.test($("coMsg").textContent), "a recording the browser can't read is explained");
ok(decoded.some((u) => u.includes("cdn.islamic.network/quran/audio/128/ar.minshawi/2.mp3")), "then the copy on alquran.cloud is tried, by its ayah number");
$("coBack").click(); await sleep(20);
ok(!$("setup").classList.contains("hidden"), "Back returns to Practice");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
