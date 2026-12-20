import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
const calls = []; let first429 = true;
const reason = "<p>نزلت في <b>العاص بن وائل</b>، وذلك أنه كان يقول...</p>";
w.fetch = async (u) => { u = String(u);
  if (u.includes("quranpedia")) {
    calls.push(u);
    if (u.startsWith("https://api.quranpedia.net")) throw new TypeError("Failed to fetch"); // first base blocked: should fall back
    const m = u.match(/ayah\/(\d+)\/(\d+)\/book\/2919/); const s = +m[1], a = +m[2];
    if (s === 108 && a === 2 && first429) { first429 = false; return { ok: false, status: 429, json: async () => ({}) }; }
    if (s === 108 && a <= 2) return { ok: true, status: 200, json: async () => ({ book: { id: 2919 }, content: [{ text: reason, part: 1, page: 5, ayahs: "108:1-108:3" }] }) };
    if (s === 108 && a === 3) return { ok: true, status: 200, json: async () => ({ book: { id: 2919 }, content: [] }) };
    return { ok: false, status: 404, json: async () => ({}) };
  }
  return { ok: true, json: async () => (u.includes("quran") ? Q : SU) }; };
w.Audio = class { addEventListener(){} play(){ return Promise.resolve(); } pause(){} };
w.webkitSpeechRecognition = class { start(){} stop(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event","DOMParser"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true}); globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
const realST = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...r) => realST(f, Math.min(ms, 30), ...r); // speed up waits
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>realST(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
console.log("tabs:", [...$("tabQuran").parentElement.children].map(b => b.textContent).join(" | "));
$("tabAsbab").click(); await sleep(20);
console.log("shown:", !$("asbab").classList.contains("hidden"), "| tab on:", $("tabAsbab").classList.contains("on"), "| picker:", $("abSurah").nextElementSibling.textContent.replace(/\s+/g, " ").trim());
$("abSurah").value = "108"; $("abSurah").dispatchEvent(new w.Event("change")); await sleep(5);
$("abScan").click(); await sleep(400);
console.log("summary:", $("abSummary").textContent, "| cards:", $("abFound").children.length, "| note:", $("abNote").textContent);
const c = $("abFound").children[0];
console.log("card:", c?.querySelector(".abRef").textContent, "|", c?.querySelector(".abText").textContent);
console.log("calls:", calls.length, "| first base tried:", calls.some(u => u.startsWith("https://api.")), "| fallback used:", calls.some(u => u.startsWith("https://quranpedia.net/api/v1")));
$("abAyah").value = "3"; $("abShow").click(); await sleep(50);
console.log("one ayah 3:", $("abOne").textContent, "| new calls:", calls.length);
$("abSurah").value = "2"; $("abSurah").dispatchEvent(new w.Event("change")); await sleep(5);
$("abAyah").value = "255"; $("abShow").click(); await sleep(50);
console.log("2:255 (404):", $("abOne").textContent);
$("lang").value = "so"; $("lang").dispatchEvent(new w.Event("change")); await sleep(5);
console.log("somali tab:", $("tabAsbab").textContent, "|", $("abScan").textContent);
process.exit(0);
