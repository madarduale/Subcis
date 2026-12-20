import { JSDOM } from "jsdom"; import fs from "fs";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8")); const AZ = JSON.parse(fs.readFileSync("site/adhkar.json", "utf8"));
w.fetch = async (u) => { u = String(u); if (u.includes("hisnmuslim")) throw new TypeError("offline"); return { ok: true, json: async () => (u.includes("adhkar") ? AZ : u.includes("quran") ? Q : SU) }; };
w.Audio = class { constructor(){ this.src=""; } addEventListener(){} play(){ return Promise.resolve(); } pause(){} };
const locks = []; let released = 0;
Object.defineProperty(w.navigator, "wakeLock", { value: { request: async () => { const l = { released: false, release: async () => { released++; }, addEventListener(){} }; locks.push(l); return l; } }, configurable: true });
w.confirm = () => true;
w.webkitSpeechRecognition = class { start(){} stop(){} };
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true});
globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(50); const $=(id)=>w.document.getElementById(id);
console.log("tabs:", [...$("tabQuran").parentElement.children].map(b => b.id).join(","));
$("tabAdhkar").click(); await sleep(20);
const secs = [...$("azCatList").querySelectorAll(".azSec")].map(x => x.textContent), cards = $("azCatList").querySelectorAll(".azCat").length;
console.log("sections:", secs.join(" | "), "| cards:", cards, "of", AZ.cats.length);
console.log("groups:", [...$("azGroups").children].map(b => b.textContent).join(", "));
const other = [...$("azCatList").children]; const oi = secs.indexOf("Other");
// group filter
[...$("azGroups").children].find(b => b.textContent === "Travel").click(); await sleep(5);
console.log("travel:", [...$("azCatList").querySelectorAll(".nm")].map(x => x.textContent).join(" | "));
{ const o = [...$("azGroups").children].find(b => b.textContent === "Other"); if (o) { o.click(); await sleep(5); } }
console.log("other:", [...$("azCatList").querySelectorAll(".nm")].map(x => x.textContent).join(" | "));
[...$("azGroups").children][0].click(); await sleep(5);
// open morning -> list
$("azMorning").click(); await sleep(50);
console.log("list:", $("azListName").textContent, "|", $("azListProg").textContent, "| rows:", $("azItems").children.length, "| start:", $("azStart").textContent, "| note:", $("azListNote").textContent);
$("azItems").children[2].querySelector("button").click(); await sleep(5);
console.log("opened item:", $("azPos").textContent);
// repeat box
$("azRepIn").value = "7"; $("azRepIn").dispatchEvent(new w.Event("change")); await sleep(5);
console.log("target after typing 7:", $("azTarget").textContent, "| box:", $("azRepIn").value);
$("azPlus").click(); console.log("after +:", $("azTarget").textContent, $("azRepIn").value);
$("azRepIn").value = "0"; $("azRepIn").dispatchEvent(new w.Event("change")); console.log("after 0 (refused):", $("azTarget").textContent);
// screen on while counting automatically
$("azSndOff").click(); $("azSndOff").dispatchEvent(new w.Event("change")); await sleep(5);
$("azAuto").click(); await sleep(20);
console.log("auto on -> wake locks:", locks.length);
$("azAuto").click(); await sleep(20);
console.log("auto off -> released:", released);
// back goes to the list, then home
$("azBack").click(); await sleep(5);
console.log("back -> list shown:", !$("azListView").classList.contains("hidden"), "| progress:", $("azListProg").textContent);
$("azListBack").click(); await sleep(5);
console.log("list back -> home:", !$("azHome").classList.contains("hidden"));
// delete my recording
const PICKS = JSON.parse(fs.readFileSync("src/picks.json", "utf8"));
w.localStorage.setItem("subcis.adhkarMyVoice", JSON.stringify({ ["free:" + PICKS[0]]: "data:audio/webm;base64,AAAA" }));
$("azSndOn").click(); $("azSndOn").dispatchEvent(new w.Event("change"));
$("azPicks").children[0].click(); await sleep(20);
console.log("tasbih: delete shown:", !$("azRecDel").classList.contains("hidden"), "| note:", $("azAudioNote").textContent);
$("azRecDel").click(); await sleep(30);
console.log("after delete: stored:", w.localStorage.getItem("subcis.adhkarMyVoice"), "| delete shown:", !$("azRecDel").classList.contains("hidden"), "| record:", $("azRecBtn").textContent);
// search
$("azBack").click(); await sleep(5);
$("azSearch").value = "السفر"; $("azSearch").dispatchEvent(new w.Event("input")); await sleep(5);
console.log("search السفر:", $("azCatList").querySelectorAll(".azCat").length, "cards");
