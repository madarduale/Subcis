import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = fs.readFileSync("site/surahs.json", "utf8");
globalThis.__words = (s, a) => Q[s - 1][a - 1].split(" ").length;
w.fetch = async (u) => ({ json: async () => (String(u).includes("quran") ? Q : JSON.parse(SU)) });
w.Audio = class { set src(v){this._s=v} play(){setTimeout(()=>this.onended?.(),5);return Promise.resolve()} pause(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
for (const l of ["so","ar"]) {
  $("lang").value=l; $("lang").dispatchEvent(new w.Event("change")); await sleep(10);
  console.log(`[${l}] dir=${w.document.documentElement.dir} | h2=${w.document.querySelector("#setup h2").textContent} | start=${$("startBtn").textContent} | surah1=${$("surah").options[0].textContent} | reciter=${$("reciter").options[0].textContent} | tf=${w.document.querySelector("#tfBox summary").textContent}`);
}
$("surah").value="112"; $("surah").dispatchEvent(new w.Event("change")); $("toAyah").value="1"; globalThis.__mistake=true; $("modeTajweed").checked=true;
$("startBtn").click(); await sleep(2200);
console.log("[ar] turn:", $("turnLabel").textContent, "| progress:", $("progress").textContent, "| status:", $("status").textContent);
console.log("[ar] notes:", [...w.document.querySelectorAll("#notes li")].map(l=>l.textContent).join(" | "));
console.log("[ar] buttons:", [...w.document.querySelectorAll("#actions button")].map(b=>b.textContent).join(","), "| stored lang:", w.localStorage.getItem("subcis.lang"));
