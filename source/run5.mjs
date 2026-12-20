import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
w.fetch = async (u) => ({ json: async () => (String(u).includes("quran") ? Q : JSON.parse(SU)) });
const played = []; w.Audio = class { set src(v){this._s=v} get src(){return this._s} play(){played.push(this._s);setTimeout(()=>this.onended?.(),5);return Promise.resolve()} pause(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
const btn=(t)=>[...w.document.querySelectorAll("#actions button")].find(b=>b.textContent===t);
$("surah").value="1"; $("surah").dispatchEvent(new w.Event("change")); $("fromAyah").value="5"; $("toAyah").value="5"; $("modeWords").checked=true;
const plan=[2,2,4,4,4,2]; // word wrong on each try: word 2 twice, then word 4 three times, then word 2 again
$("startBtn").click();
for (let i=0;i<plan.length;i++){ globalThis.__wrongWord=plan[i]; if(i) (btn("Try again")||btn("Recite again")).click(); await sleep(2200);
  console.log(`try ${i+1} (word ${plan[i]} wrong):`, $("status").textContent, "|", [...w.document.querySelectorAll("#notes li strong")].map(s=>s.textContent.trim()).join(" "), "| correction played:", played.filter(p=>p.includes("Muallim")).length); }
