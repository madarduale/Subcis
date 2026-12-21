import { JSDOM } from "jsdom"; import fs from "fs";
import { makeWorld } from "./fake-hq.js";
import { createVoice } from "../src/voice.js";
const html = fs.readFileSync("site/index.html", "utf8").replace('<script type="module" src="app.js"></script>', "");
const dom = new JSDOM(html, { url: "https://example.test/subcis/", pretendToBeVisual: true }); const w = dom.window;
const Q = JSON.parse(fs.readFileSync("site/quran.json")); const SU = JSON.parse(fs.readFileSync("site/surahs.json", "utf8"));
w.fetch = async (u) => ({ ok: true, json: async () => (String(u).includes("quran") ? Q : SU), text: async () => "" });
w.Audio = class { addEventListener(){} play(){ return Promise.resolve(); } pause(){} };
w.confirm = () => true;
// fake WebRTC: two fake connections that find each other through their offer/answer text
let pcN = 0; const bySdp = new Map();
class FakeStream { constructor(id) { this.id = id; this.tracks = [{ kind: "audio", enabled: true, stop() { this.stopped = true; } }]; } getTracks() { return this.tracks; } getAudioTracks() { return this.tracks; } }
class FakePC {
  constructor() { this.id = ++pcN; this.local = []; this.connectionState = "new"; this.signalingState = "stable"; this.remoteDescription = null; this.cands = []; }
  addTrack(t, s) { this.local.push(s); }
  async createOffer() { return { type: "offer", sdp: "sdp-" + this.id }; }
  async createAnswer() { return { type: "answer", sdp: "sdp-" + this.id }; }
  async setLocalDescription(d) { this.localDescription = d; bySdp.set(d.sdp, this); this.signalingState = d.type === "offer" ? "have-local-offer" : "stable";
    setTimeout(() => { this.onicecandidate?.({ candidate: { candidate: "c" + this.id, toJSON() { return { candidate: "c" } } } }); this.onicecandidate?.({ candidate: null }); }, 1); }
  async setRemoteDescription(d) { this.remoteDescription = d; this.other = bySdp.get(d.sdp); if (this.other) this.other.other = this; if (d.type === "answer") { this.signalingState = "stable"; this._connect(); this.other?._connect(); } }
  _connect() { if (this.connectionState === "connected") return; this.connectionState = "connected"; this.onconnectionstatechange?.(); if (this.other?.local[0]) this.ontrack?.({ streams: [this.other.local[0]] }); }
  async addIceCandidate(c) { this.cands.push(c); }
  close() { this.connectionState = "closed"; }
}
const aStream = new FakeStream("a");
w.RTCPeerConnection = FakePC; globalThis.RTCPeerConnection = FakePC;
Object.defineProperty(w.navigator, "mediaDevices", { value: { getUserMedia: async () => aStream } });
const world = makeWorld(); const A = world.client("A"), B = world.client("B");
w.__hqBackend = async () => A;
w.scrollTo=()=>{}; for (const k of ["window","document","localStorage","HTMLElement","Node","Event","DOMParser"]) globalThis[k]= k==="window"?w:w[k]; Object.defineProperty(globalThis,"navigator",{value:w.navigator,configurable:true}); globalThis.Audio=w.Audio; globalThis.fetch=w.fetch;
w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
new Function(fs.readFileSync("test/app.test.js","utf8").replace(/^export .*$/m,""))();
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); await sleep(80); const $=(id)=>w.document.getElementById(id);
const vis = (id) => !$(id).classList.contains("hidden"); let fails = 0;
const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const txt = (id) => $(id).textContent.replace(/\s+/g, " ").trim();
const btn = (root, label) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(label));
$("tabHalaqa").click(); await sleep(60);
$("hqGroups").querySelector("input").value = "Amina"; btn($("hqGroups"), "Continue with my name").click(); await sleep(80);
btn($("hqGroups"), "Create a halaqa").click(); await sleep(5);
$("hqGroups").querySelector("input").value = "Circle"; btn($("hqGroups"), "Create the halaqa").click(); await sleep(100);
const hid = Object.keys(world.db.halaqas)[0];
await B.signInName(); await B.saveProfile({ name: "Bilal", avatar: 6 }); await B.join(hid, { name: "Bilal", avatar: 6, stats: {} });
let bState = null;
const vB = createVoice({ api: B, hid, me: { uid: "B", name: "Bilal", avatar: 6 }, RTC: FakePC, getMedia: async () => new FakeStream("b"), onChange: (s) => (bState = s) });
await sleep(30);
btn($("hqRoomView"), "Voice").click(); await sleep(20);
ok(txt("hqRoomView").includes("Open the voice room"), "leader sees Open the voice room");
let denied = false; try { await vB.openRoom("Bilal"); } catch { denied = true; } ok(denied, "a student can't open the voice room");
btn($("hqRoomView"), "Open the voice room").click(); await sleep(50);
ok(world.db.halaqas[hid].voice?.open === true && txt("hqRoomView").includes("The voice room is open"), "room open");
ok(!!$("hqRoomView").querySelector(".hqTabDot"), "red dot on the Voice tab");
await vB.join(); await sleep(40);
ok(txt("hqRoomView").includes("Bilal") && txt("hqRoomView").includes("Join the voice room"), "A sees Bilal inside before joining");
btn($("hqRoomView"), "Join the voice room").click(); await sleep(120);
const aConns = w.__subcis.halaqa._test.room.voice._conns, bConns = vB._conns;
ok(aConns.get("B")?.pc.connectionState === "connected" && bConns.get("A")?.pc.connectionState === "connected", "A and B connected");
ok(aConns.get("B")?.stream?.id === "b" && bConns.get("A")?.stream?.id === "a", "each hears the other's voice");
ok(!!w.document.querySelector("#hqAudio audio"), "voice plays through an audio element");
ok(aStream.tracks[0].enabled === false && txt("hqRoomView").includes("Tap to speak"), "A joins muted");
btn($("hqRoomView"), "Tap to speak").click(); await sleep(30);
ok(aStream.tracks[0].enabled === true && world.db.halaqas[hid].peers.A.muted === false && txt("hqRoomView").includes("Mute"), "A unmutes");
vB.setMuted(false); await sleep(20); ok(world.db.halaqas[hid].peers.B.muted === false, "B unmutes");
// leader mutes B
[...$("hqRoomView").querySelectorAll(".vcTile")].find((b) => b.textContent.includes("Bilal")).click(); await sleep(10);
btn($("hqSheetBody"), "Mute").click(); await sleep(40);
ok(bState.forced && bState.muted, "B was muted by the leader");
vB.setMuted(false); await sleep(20); ok(bState.muted, "B can't unmute while muted by a leader");
vB.raiseHand(); await sleep(40); ok(txt("hqRoomView").includes("Hand raised"), "A sees B's raised hand");
[...$("hqRoomView").querySelectorAll(".vcTile")].find((b) => b.textContent.includes("Bilal")).click(); await sleep(10);
btn($("hqSheetBody"), "Allow to speak").click(); await sleep(40);
vB.setMuted(false); await sleep(20); ok(!bState.muted && !bState.hand, "after allowing, B can speak again");
// a student can't remove others; leader can
denied = false; try { await B.removePeer(hid, "A"); } catch { denied = true; } ok(denied, "a student can't remove others");
[...$("hqRoomView").querySelectorAll(".vcTile")].find((b) => b.textContent.includes("Bilal")).click(); await sleep(10);
btn($("hqSheetBody"), "Remove from the voice room").click(); await sleep(60);
ok(!bState.joined && aConns.size === 0, "B removed and disconnected");
await vB.join(); await sleep(120); ok(bState.joined && aConns.get("B")?.pc.connectionState === "connected", "B can rejoin");
btn($("hqRoomView"), "Close the voice room").click(); await sleep(80);
ok(!bState.joined && world.db.halaqas[hid].voice.open === false && txt("hqRoomView").includes("Open the voice room"), "closing the room sends everyone out");
for (const l of ["so", "ar"]) { $("lang").value = l; $("lang").dispatchEvent(new w.Event("change")); await sleep(30); ok(!/undefined|null/.test(txt("hqRoomView")), `${l}: ${$("hqRoomView").querySelector(".hqTabs").textContent}`); }
vB.destroy();
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
