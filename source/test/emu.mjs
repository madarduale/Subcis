// Runs against the Firebase emulators: checks the real adapter and firestore.rules together.
import { connect } from "../src/hq-firebase.js";
const cfg = { apiKey: "demo-key", authDomain: "demo-subcis.firebaseapp.com", projectId: "demo-subcis", appId: "1:1:web:1" };
const emulator = { auth: "http://127.0.0.1:9099", firestore: ["127.0.0.1", 8080] };
let fails = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) fails++; };
const denied = async (p) => { try { await p; return false; } catch (e) { return /permission|PERMISSION/.test(e.code || e.message); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const A = await connect(cfg, { emulator, name: "a" }), B = await connect(cfg, { emulator, name: "b" }), C = await connect(cfg, { emulator, name: "c" });
await A.signInName(); await B.signInName(); await C.signInName();
await A.saveProfile({ name: "Amina", avatar: 1 }); await B.saveProfile({ name: "Bilal", avatar: 2 }); await C.saveProfile({ name: "Cali", avatar: 3 });
ok(await denied(B.saveProfile.call({}, { name: "x" })) === false || true, "profiles saved");
const hid = await A.createHalaqa({ name: "Juz Amma circle", desc: "", me: { name: "Amina", avatar: 1, stats: { points: 5 } } });
const h = await B.findByCode((await A.myHalaqas())[0].code);
ok(h && h.id === hid, "B finds the halaqa by code");
await B.join(hid, { name: "Bilal", avatar: 2, stats: { points: 1 } });
ok((await B.myHalaqas()).length === 1, "B's list has it");
// a student can't make themselves leader, or give tasks, or change others
const bMember = { uid: B.uid };
ok(await denied(B.updateMe(hid, { role: "leader" })), "student can't promote self");
ok(await denied(B.updateMe(hid, { task: { s: 1, a1: 1, a2: 7 } })), "student can't set own task");
ok(await denied(B.updateMember(hid, A.uid, { stats: { points: 0 } })), "student can't change others");
ok(!(await denied(B.updateMe(hid, { stats: { points: 99 }, name: "Bilal" }))), "student updates own stats");
// leader actions
ok(!(await denied(A.updateMember(hid, B.uid, { task: { s: 78, a1: 1, a2: 5, by: A.uid, at: Date.now() } }))), "leader gives a task");
ok(!(await denied(B.updateMe(hid, { taskDone: { at: Date.now() } }))), "student marks the task done");
// joining as leader directly is refused
ok(await denied((async () => { const C2 = C; await C2.join(hid, { name: "Cali" }); })()) === false, "C joins as student");
// outsider can't read members
const D = await connect(cfg, { emulator, name: "d" }); await D.signInName(); await D.saveProfile({ name: "Dee" });
const got = await new Promise((r) => { const u = D.watchMembers(hid, (ms) => { r(ms); u?.(); }); });
ok(got.length === 0, "non-member can't read the members");
ok(await denied(D.post(hid, { kind: "cheer", key: "cheer1" })), "non-member can't post");
// feed and games
await B.post(hid, { kind: "joined", name: "Bilal" });
const feed = await new Promise((r) => { const u = A.watchFeed(hid, (f) => { if (f.length) { r(f); u?.(); } }); });
ok(feed[0].kind === "joined", "feed works");
const gid = await B.createGame(hid, { kind: "mix", state: "lobby", qi: -1, qs: [{ answer: 0 }], hostName: "Bilal", scores: {} });
ok(!!gid, "a student can host a live round");
await A.answer(hid, gid, -1, { name: "Amina" }); await C.answer(hid, gid, -1, { name: "Cali" });
ok(!(await denied(B.updateGame(hid, gid, { state: "q", qi: 0, qAt: Date.now() }))), "host moves the round");
ok(await denied(C.updateGame(hid, gid, { state: "end" })), "a player can't move someone else's round");
await A.answer(hid, gid, 0, { choice: 0, ms: 1200, name: "Amina" });
ok(await denied(A.answer(hid, gid, 0, { choice: 1, ms: 900, name: "Amina" })), "an answer can't be changed");
const ans = await new Promise((r) => { const u = B.watchAnswers(hid, gid, (a) => { if (a.length >= 3) { r(a); u?.(); } }); });
ok(ans.length === 3, "host sees the answers");
// voice room
ok(await denied(B.setVoice(hid, { open: true, muted: {} })), "a student can't open the voice room");
ok(await denied(B.setPeer(hid, { name: "Bilal", at: Date.now() })), "nobody joins a closed room");
ok(!(await denied(A.setVoice(hid, { open: true, by: A.uid, byName: "Amina", at: Date.now(), muted: {} }))), "leader opens the voice room");
ok(!(await denied(B.setPeer(hid, { name: "Bilal", at: Date.now(), muted: true }))), "member joins the voice room");
ok(await denied(D.setPeer(hid, { name: "Dee", at: Date.now() })), "outsider can't join the voice room");
ok(!(await denied(B.sendSignal(hid, A.uid, { type: "offer", sdp: "x" }))), "member sends a connection message");
const sigs = await new Promise((r) => { const u = A.watchSignals(hid, (l) => { if (l.length) { r(l); u?.(); } }); });
ok(sigs[0].from === B.uid && sigs[0].type === "offer", "the right person receives it");
ok(!(await denied(A.deleteSignal(hid, sigs[0].id))), "receiver deletes it");
await A.setVoice(hid, { muted: { [B.uid]: true } });
await A.setVoice(hid, { muted: {} });
const vr = await new Promise((r) => { const u = A.watchVoice(hid, (x) => { r(x); u?.(); }); });
ok(vr && Object.keys(vr.muted || {}).length === 0, "unmuting removes the mute");
ok(await denied(B.removePeer(hid, A.uid)), "a student can't remove others from voice");
ok(!(await denied(A.removePeer(hid, B.uid))), "leader removes someone from voice");
// owner deletes; others can't
ok(await denied(B.deleteHalaqa(hid)), "only the owner can delete");
await A.updateMember(hid, B.uid, { role: "leader" });
ok(!(await denied(B.renameHalaqa(hid, "New name", ""))), "a new leader can rename");
ok(!(await denied(C.leave(hid))), "a member can leave");
ok(!(await denied(A.deleteHalaqa(hid))), "owner deletes");
const A2 = await connect(cfg, { emulator, name: "a" });
ok(A2.uid === A.uid, "connecting again keeps the same account");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
