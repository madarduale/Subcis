import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8")); const AZ = JSON.parse(fs.readFileSync("site/adhkar.json", "utf8"));
const morning = AZ.cats.find(c => c.name === "أذكار الصباح");
const FAIL = process.argv[2] === "fail";
const hisnChapters = { "العربية": [{ ID: 27, TITLE: "أذكار الصباح والمساء", AUDIO_URL: "x", TEXT: "y" }, { ID: 28, TITLE: "أذكار النوم", AUDIO_URL: "x", TEXT: "y" }] };
// their chapter 27: the first 3 morning items (slightly different spelling), so item 4+ have no recording
const ch27 = { "أذكار الصباح والمساء": morning.items.slice(0, 3).map((it, i) => ({ ID: 75 + i, ARABIC_TEXT: it.t.replace(/[\u0640]/g, ""), REPEAT: it.n, AUDIO: `http://www.hisnmuslim.com/audio/ar/${75 + i}.mp3` })) };
const fetched = [];
w.fetch = async (u) => { u = String(u); fetched.push(u); if (u.includes("hisnmuslim")) { if (FAIL) throw new TypeError("Failed to fetch"); return { json: async () => (u.endsWith("husn_ar.json") ? hisnChapters : ch27) }; }
  return { json: async () => (u.includes("adhkar") ? AZ : u.includes("quran") ? Q : SU) }; };
const plays = [];
const starts = [];
w.Audio = class { constructor(){ this.l = {}; this.preload=""; this.src=""; this.currentTime=0; this.duration=10; this.readyState=4; this.paused=true; }
  addEventListener(e,f,o){ (this.l[e] ||= []).push(f); }
  fire(e){ (this.l[e]||[]).forEach(f=>f()); }
  play(){ plays.push(this.src); starts.push(this.currentTime); this.paused=false; clearInterval(this.iv);
    this.iv=setInterval(()=>{ this.currentTime+=0.25; this.fire("timeupdate"); if(this.currentTime>=this.duration){ clearInterval(this.iv); this.paused=true; this.fire("ended"); } },5); return Promise.resolve(); }
  pause(){ clearInterval(this.iv); this.paused=true; } };
w.webkitSpeechRecognition = class { start(){} stop(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
$("tabAdhkar").click(); await sleep(30); $("azMorning").click(); await sleep(50); $("azStart").click(); await sleep(10);
console.log(FAIL ? "[fail]" : "[ok]", "note:", JSON.stringify($("azAudioNote").textContent), "| play shown:", !$("azPlay").classList.contains("hidden"), "|", $("azPos").textContent);
if (!FAIL) {
  // cut the first recording to 2 s .. 4 s and repeat it 3 times
  $("azPlus").click(); $("azPlus").click();
  $("azCutBtn").click(); await sleep(10);
  $("azSeek").value = "2"; $("azSeek").dispatchEvent(new w.Event("input")); $("azTrStart").click();
  $("azSeek").value = "4"; $("azSeek").dispatchEvent(new w.Event("input")); $("azTrEnd").click();
  console.log("cut:", $("azTrStartV").textContent, "-", $("azTrEndV").textContent); $("azTrSave").click(); await sleep(10);
  console.log("after save:", $("azAudioNote").textContent, "| cut button:", $("azCutBtn").textContent);
  plays.length = 0; starts.length = 0;
  $("azPlay").click(); await sleep(1500);
  console.log("item1 starts:", starts.slice(0,3).join(","), "| count after cut plays:", w.JSON.parse(w.localStorage.getItem("subcis.adhkarDay")).counts[String(morning.items[0].id)]);
  $("azSndOff").click(); $("azSndOff").dispatchEvent(new w.Event("change")); await sleep(10);
  console.log("count myself -> play shown:", !$("azPlay").classList.contains("hidden"), "cut shown:", !$("azCutBtn").classList.contains("hidden"));
  $("azSndOn").click(); $("azSndOn").dispatchEvent(new w.Event("change")); await sleep(10);
  $("azPlay").click(); await sleep(3500);
  console.log("plays:", plays.map(p=>p.slice(-6)).join(","), "| now:", $("azPos").textContent, "count", $("azCount").textContent, "/", $("azTarget").textContent, "| button:", $("azPlay").textContent, "| play shown:", !$("azPlay").classList.contains("hidden"));
}
console.log("fetched hisn:", fetched.filter(u=>u.includes("hisnmuslim")).length);
