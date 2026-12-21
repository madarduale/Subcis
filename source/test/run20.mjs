import { JSDOM } from "jsdom"; import fs from "fs";
import { makeWorld } from "./fake-hq.js";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("quran") ? Q : SU), text: async () => "" });
w.Audio = class { addEventListener(){} play(){ return Promise.resolve(); } pause(){} };
w.confirm = () => true;
const world = makeWorld(); const A = world.client("A"), B = world.client("B");
let backendOn = false; w.__hqBackend = async () => (backendOn ? A : null);
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event","DOMParser"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true}); globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
const realST = globalThis.setTimeout; globalThis.setTimeout = (f, ms, ...r) => realST(f, Math.min(ms, 15), ...r);
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>realST(r,ms)); await sleep(80); const $=(id)=>w.document.getElementById(id);
const vis = (id) => !$(id).classList.contains("hidden"); let fails = 0;
const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const txt = (id) => $(id).textContent.replace(/\s+/g, " ").trim();
const wk = (d = new Date()) => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1)); return `${x.getUTCFullYear()}-W${String(Math.ceil(((x - y0) / 864e5 + 1) / 7)).padStart(2, "0")}`; };
const H = w.__subcis.halaqa, G = () => H._test.games._test.G;
const btn = (root, label) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(label));

// ---- Halaqa tab, games ----
$("tabHalaqa").click(); await sleep(40);
ok(vis("halaqa") && vis("hqHome") && $("tabHalaqa").classList.contains("on"), "halaqa tab opens");
ok(txt("hqGroups").includes("aren't set up yet"), "groups say not set up: " + txt("hqGroups").slice(0, 50));
$("gmOpen_surah").click(); await sleep(10);
ok(vis("gmSetupView") && txt("gmSetupTitle") === "Which surah?", "setup opens");
$("gmScope").value = "j30"; $("gmScope").dispatchEvent(new w.Event("change"));
$("gmStart").click(); await sleep(10);
ok(vis("gmPlayView") && G().qs.length === 10 && $("gmChoices").children.length === 4, "10 questions, 4 choices: " + txt("gmAsk"));
const q0 = G().qs[0]; ok(q0.choices[q0.answer].s === q0.s, "right answer is the ayah's surah");
for (let i = 0; i < 10; i++) { const q = G().qs[G().i]; $("gmChoices").children[i === 3 ? (q.answer + 1) % 4 : q.answer].click(); await sleep(40); }
await sleep(60);
ok(vis("gmDoneView") && txt("gmDoneTitle") === "New best score!" && /with 9 of 10 right/.test(txt("gmDoneText")), "solo done: " + txt("gmDoneText"));
const pts1 = H._test.myStats().points; ok(pts1 > 50, "game points saved: " + pts1);
// next / finish questions are sound
$("gmHome").click(); await sleep(10); $("gmOpen_next").click(); $("gmPass").checked = true; $("gmPass").dispatchEvent(new w.Event("change")); await sleep(5);
ok(vis("gmPlayers") && $("gmPlayerList").children.length === 2, "pass mode shows 2 players");
$("gmPlayerList").querySelectorAll("input")[0].value = "Ali"; $("gmPlayerList").querySelectorAll("input")[0].dispatchEvent(new w.Event("input"));
$("gmAddPlayer").click(); await sleep(5); ok($("gmPlayerList").children.length === 3, "add a player");
$("gmStart").click(); await sleep(10);
ok(vis("gmTurnView") && txt("gmTurnName") === "Pass the phone to Ali", "turn screen: " + txt("gmTurnName"));
let turns = 0;
for (let k = 0; k < 40 && !vis("gmDoneView"); k++) {
  if (vis("gmTurnView")) { turns++; $("gmReady").click(); await sleep(5); continue; }
  const q = G().qs[G().i]; const nx = Q[q.s - 1][q.a].split(" "); if (turns === 1 && G().i === 0) ok(q.choices[q.answer].text.startsWith(nx.slice(0, 3).join(" ")), "next ayah answer is the real next ayah");
  $("gmChoices").children[G().p === 0 ? q.answer : (q.answer + 1) % q.choices.length].click(); await sleep(40);
}
ok(vis("gmDoneView") && turns === 3 && txt("gmDoneTitle") === "Ali wins!" && $("gmRank").children.length === 3, "pass game: " + txt("gmDoneTitle") + " ranks " + $("gmRank").children.length);
$("gmHome").click(); $("gmOpen_memory").click(); $("gmSolo").checked = true; $("gmSolo").dispatchEvent(new w.Event("change")); await sleep(5);
$("gmStart").click(); await sleep(10);
ok(vis("gmMemView") && $("gmMemGrid").children.length === 12, "memory: 12 cards");
const cards = G().mem.cards; const byPid = {}; cards.forEach((c, i) => (byPid[c.pid] ||= []).push(i));
const cs = $("gmMemGrid").children; cs[byPid[0][0]].click(); await sleep(2); $("gmMemGrid").children[byPid[1][0]].click(); await sleep(40);
ok(G().mem.found === 0 && G().mem.moves === 1, "mismatch flips back");
for (const ids of Object.values(byPid)) { $("gmMemGrid").children[ids[0]].click(); await sleep(2); $("gmMemGrid").children[ids[1]].click(); await sleep(40); }
await sleep(60); ok(vis("gmDoneView") && /in 7 moves/.test(txt("gmDoneText")), "memory done: " + txt("gmDoneText"));

// ---- groups ----
backendOn = true; $("gmHome").click(); await sleep(60);
ok(txt("hqGroups").includes("Join the halaqas"), "sign-in shows");
$("hqGroups").querySelector("input").value = "Amina"; btn($("hqGroups"), "Continue with my name").click(); await sleep(80);
ok(!/null/.test(txt("hqGroups")), "no stray null: " + txt("hqGroups").slice(-60));
ok(txt("hqGroups").includes("Amina") && txt("hqGroups").includes("not in a halaqa"), "signed in: " + txt("hqGroups").slice(0, 60));
btn($("hqGroups"), "Create a halaqa").click(); await sleep(5);
$("hqGroups").querySelector("input").value = "Juz Amma circle"; btn($("hqGroups"), "Create the halaqa").click(); await sleep(100);
ok(vis("hqRoomView") && txt("hqRoomView").includes("Juz Amma circle") && /ABC\d+/.test(txt("hqRoomView")), "room opens with code");
const hid = Object.keys(world.db.halaqas)[0], code = world.db.halaqas[hid].code;
// B joins as a student and also creates their own halaqa (students can lead too)
await B.signInName(); await B.saveProfile({ name: "Bilal", avatar: 6 });
const found = await B.findByCode(code); await B.join(found.id, { name: "Bilal", avatar: 6, stats: { mem: 12, points: 300, weekKey: wk(), weekPts: 300 } });
await B.post(found.id, { kind: "joined", name: "Bilal", avatar: 6 });
const own = await B.createHalaqa({ name: "Bilal's circle", me: { name: "Bilal", avatar: 6, stats: {} } });
ok(world.db.halaqas[own].members.B.role === "leader", "a student can create and lead a halaqa");
let denied = false; try { await B.updateMember(hid, "A", { role: "student" }); } catch { denied = true; } ok(denied, "a student can't change others");
await sleep(60);
ok($("hqRoomView").querySelectorAll(".hqMember").length === 2 && txt("hqRoomView").includes("Bilal"), "board shows both members");
// A gives B a task
[...$("hqRoomView").querySelectorAll(".hqMember")].find((b) => b.textContent.includes("Bilal")).click(); await sleep(10);
ok(vis("hqSheet") && txt("hqSheetBody").includes("Send the task"), "member sheet for a leader");
const sb = $("hqSheetBody"); sb.querySelector("select").value = "78"; sb.querySelector("select").dispatchEvent(new w.Event("change"));
btn(sb, "Send the task").click(); await sleep(40);
ok(world.db.halaqas[hid].members.B.task?.s === 78 && world.db.halaqas[hid].members.B.task.a2 === 5, "task saved: " + JSON.stringify(world.db.halaqas[hid].members.B.task));
// ranking
btn($("hqRoomView"), "Ranking").click(); await sleep(30);
const podium = [...$("hqRoomView").querySelectorAll(".hqPod b")].map((b) => b.textContent);
ok(podium[1] === "Bilal" && $("hqRoomView").querySelectorAll(".hqRankRow").length === 2, "weekly ranking: " + podium.join(","));
// activity + cheer
btn($("hqRoomView"), "Activity").click(); await sleep(30);
ok(txt("hqRoomView").includes("Bilal joined the halaqa") && txt("hqRoomView").includes("Amina created the halaqa"), "activity feed");
btn($("hqRoomView"), "MashaAllah").click(); await sleep(40);
ok(world.db.halaqas[hid].feed[0].kind === "cheer", "cheer posted");
H.onSession({ surah: 78, from: 1, to: 5 }); await sleep(60);
ok(world.db.halaqas[hid].feed[0].kind === "recited" && world.db.halaqas[hid].members.A.stats.points > pts1, "practice adds points and a post");
// ---- live round ----
btn($("hqRoomView"), "Live").click(); await sleep(30);
btn($("hqRoomView"), "Which surah?").click(); const sc = $("hqRoomView").querySelector(".lvForm select"); sc.value = "j30"; sc.dispatchEvent(new w.Event("change"));
ok(!!$("hqRoomView").querySelector(".lvKind.g1.on .lvTick"), "kind card shows its tick");
[...$("hqRoomView").querySelectorAll(".lvChip")].find((b) => b.textContent === "5").click(); [...$("hqRoomView").querySelectorAll(".lvChip")].find((b) => b.textContent === "10 s").click();
btn($("hqRoomView"), "Open the round").click(); await sleep(80);
ok(vis("hqLiveView") && txt("hqLiveView").includes("Players appear here"), "host lobby");
const gid = Object.keys(world.db.halaqas[hid].games)[0];
await B.answer(hid, gid, -1, { name: "Bilal", avatar: 6 }); await sleep(40);
ok(txt("hqLiveView").includes("Start with 2 players"), "B joined: " + txt("hqLiveView").slice(-40));
btn($("hqLiveView"), "Start with").click(); await sleep(40);
const game = () => world.db.halaqas[hid].games[gid];
ok(game().qs.length === 5 && game().secs === 10, "5 questions, 10 seconds each");
for (let qi = 0; qi < 5; qi++) {
  for (let k = 0; k < 50 && !(game().state === "q" && game().qi === qi); k++) await sleep(10);
  const q = game().qs[qi];
  await B.answer(hid, gid, qi, { choice: q.answer, ms: 3000, name: "Bilal", avatar: 6 });
  const ch = $("hqLiveView").querySelectorAll(".gmChoice"); ch[(q.answer + 1) % ch.length].click(); await sleep(30);
}
for (let k = 0; k < 80 && game().state !== "end"; k++) await sleep(10); await sleep(40);
ok(game().state === "end" && game().scores.B.pts > game().scores.A.pts && game().scores.B.right === 5, "live round ends, Bilal leads: " + JSON.stringify({ A: game().scores.A.pts, B: game().scores.B.pts }));
ok(txt("hqLiveView").includes("Bilal wins!"), "winner shown");
ok(world.db.halaqas[hid].feed.some((f) => f.kind === "won" && f.name === "Bilal"), "win posted");
btn($("hqLiveView"), "Back to the halaqa").click(); await sleep(30); ok(vis("hqRoomView"), "back to room");
// B's view: task card shows for B (simulate by checking data); leave
// languages
for (const l of ["so", "ar"]) { $("lang").value = l; $("lang").dispatchEvent(new w.Event("change")); await sleep(30);
  ok(!/undefined|\[object/.test(txt("hqRoomView")) && txt("tabHalaqa").length > 2, `${l}: ${txt("tabHalaqa")} | ${$("hqRoomView").querySelector(".hqTabs").textContent}`); }
$("lang").value = "en"; $("lang").dispatchEvent(new w.Event("change")); await sleep(20);
// leaving tab
$("tabHifz").click(); await sleep(10); ok(!vis("halaqa") && !vis("hqSheet"), "leaving closes halaqa");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
