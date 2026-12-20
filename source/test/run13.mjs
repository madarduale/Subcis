import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8")); const AZ = JSON.parse(fs.readFileSync("site/adhkar.json", "utf8"));
const st = (s) => s.replace(/[\u064B-\u065F\u0670]/g, "");
const rqI = AZ.cats.findIndex((c) => /رقية الشرعية من القرآن/.test(st(c.name))), rsI = AZ.cats.findIndex((c) => /رقية الشرعية من السنة/.test(st(c.name)));
const rs = AZ.cats[rsI];
// the site: no ruqyah chapter; some sunnah ruqyah duas sit in other chapters, with a hadith around them
const chapters = { "العربية": [{ ID: 1, TITLE: "أذكار النوم" }, { ID: 2, TITLE: "دعاء المريض في عيادته" }, { ID: 3, TITLE: "ما يقول إذا نزل منزلا" }] };
const ch = { 1: [{ ID: 10, ARABIC_TEXT: "باسمك ربي وضعت جنبي", AUDIO: "http://h/10.mp3" }],
  2: rs.items.slice(5, 9).map((it, i) => ({ ID: 20 + i, ARABIC_TEXT: "كان النبي صلى الله عليه وسلم يقول " + st(it.t), AUDIO: `http://h/2${i}.mp3` })),
  3: [{ ID: 30, ARABIC_TEXT: st(rs.items[2].t), AUDIO: "http://h/30.mp3" }] };
const fetched = [];
w.fetch = async (u) => { u = String(u); fetched.push(u); if (u.includes("hisnmuslim")) { const id = u.match(/\/(\d+)\.json$/)?.[1]; return { json: async () => (u.endsWith("husn_ar.json") ? chapters : { "x": ch[id] || [] }) }; }
  return { ok: true, json: async () => (u.includes("adhkar") ? AZ : u.includes("quran") ? Q : SU) }; };
const plays = [];
w.Audio = class { constructor(){ this.l = {}; this.src=""; this.currentTime=0; this.duration=1; this.readyState=4; this.paused=true; }
  addEventListener(e,f){ (this.l[e] ||= []).push(f); } fire(e){ (this.l[e]||[]).forEach(f=>f()); }
  play(){ plays.push(this.src); this.paused=false; clearTimeout(this.to); this.to=setTimeout(()=>{ this.paused=true; this.fire("ended"); }, 5); return Promise.resolve(); }
  pause(){ clearTimeout(this.to); this.paused=true; } };
const spoken = [];
w.SpeechSynthesisUtterance = class { constructor(t){ this.text=t; } };
w.speechSynthesis = { cancel(){}, getVoices(){ return [{ lang: "ar-SA" }]; }, speak(u){ spoken.push(u.text); setTimeout(()=>u.onend?.(), 5); } };
w.webkitSpeechRecognition = class { start(){} stop(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch; globalThis.SpeechSynthesisUtterance = w.SpeechSynthesisUtterance;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
const open = async (i) => { $("tabAdhkar").click(); await sleep(20); $("azCats").value = String(i); $("azOpenCat").click(); await sleep(300); };
await open(rqI);
console.log("ruqyah quran:", $("azAudioNote").textContent || "(all have sound)", "| play shown:", !$("azPlay").classList.contains("hidden"), "| cut shown:", !$("azCutBtn").classList.contains("hidden"));
plays.length = 0; $("azPlay").click(); await sleep(200);
console.log("fatiha files:", plays.slice(0, 8).map(p => p.slice(-10)).join(" "), "| count:", $("azCount").textContent, "/", $("azTarget").textContent, "|", $("azPos").textContent);
$("azBack").click(); await sleep(10);
await open(rsI);
console.log("ruqyah sunnah:", $("azAudioNote").textContent, "| chapters fetched:", fetched.filter(u => /\/\d+\.json$/.test(u)).length);
const found = rs.items.map((it, i) => i).filter((i) => { $("azCats"); return true; });
$("azBack").click(); await sleep(10);
// tasbih
$("tabAdhkar").click(); await sleep(10); $("azPicks").children[0].click(); await sleep(10);
console.log("tasbih note:", $("azAudioNote").textContent, "| play shown:", !$("azPlay").classList.contains("hidden"));
$("azPlay").click(); await sleep(1200); $("azPlay").click(); await sleep(10);
console.log("spoken:", spoken.length, "times", spoken[0], "| count:", $("azCount").textContent, "/", $("azTarget").textContent);
await open(rsI); await sleep(100);
const has = [];
for (let i = 0; i < rs.items.length; i++) { if (!$("azPlay").classList.contains("hidden")) has.push(i); $("azNext").click(); await sleep(2); }
console.log("sunnah items with sound:", has.join(","));
