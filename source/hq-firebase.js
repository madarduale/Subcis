// Halaqa groups on Firebase (Authentication + Firestore). Built as its own file and loaded only
// when the Halaqa tab needs it. Every rule about who may read or change what is in firestore.rules.
import { initializeApp, getApps } from "firebase/app";
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithPopup, signInWithRedirect, linkWithPopup, linkWithRedirect, signInWithCredential, getRedirectResult, GoogleAuthProvider, signOut as fbSignOut } from "firebase/auth";
import {
  getFirestore, initializeFirestore, enableNetwork, disableNetwork, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, orderBy, limit,
  onSnapshot, getDocs, arrayUnion, arrayRemove, serverTimestamp,
} from "firebase/firestore";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
const snapList = (qs) => qs.docs.map((d) => ({ id: d.id, ...d.data() }));
const safeCb = (cb) => (...a) => { try { cb(...a); } catch (e) { console.warn("subcis view", e); } };

export async function connect(config, opts = {}) {
  // The app's name must stay the same between visits: Firebase keeps the sign-in under it.
  const name = opts.name || "subcis";
  const app = getApps().find((a) => a.name === name) || initializeApp(config, name);
  const auth = getAuth(app);
  // Long polling: live updates keep arriving on networks and browsers that hold back streamed data.
  let db; try { db = initializeFirestore(app, opts.emulator && !opts.longPolling ? {} : { experimentalForceLongPolling: true }); } catch { db = getFirestore(app); }
  if (opts.emulator) {
    const { connectAuthEmulator } = await import("firebase/auth"); const { connectFirestoreEmulator } = await import("firebase/firestore");
    connectAuthEmulator(auth, opts.emulator.auth, { disableWarnings: true }); connectFirestoreEmulator(db, ...opts.emulator.firestore);
  }
  let user = null;
  getRedirectResult(auth).catch(() => {}); // finishes a Google sign-in that went by page redirect
  const profileRef = () => doc(db, "profiles", auth.currentUser.uid);
  const H = (id) => doc(db, "halaqas", id), M = (id, uid) => doc(db, "halaqas", id, "members", uid);

  const api = {
    onUser(cb) { return onAuthStateChanged(auth, (u) => { user = u ? { uid: u.uid, anon: u.isAnonymous, gname: u.displayName || "" } : null; cb(user); }); },
    get uid() { return auth.currentUser?.uid || null; },
    async signInName() { await signInAnonymously(auth); },
    // Google sign-in. A name-only account is kept and linked to Google, so its halaqas stay;
    // if that Google account already has a Subcis account, the app switches to it.
    async signInGoogle() {
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
      const cur = auth.currentUser;
      try {
        if (cur && cur.isAnonymous) await linkWithPopup(cur, p); else await signInWithPopup(auth, p);
      } catch (e) {
        const code = e.code || "";
        if (/credential-already-in-use|email-already-in-use/.test(code)) {
          const cred = GoogleAuthProvider.credentialFromError(e);
          if (cred) { await signInWithCredential(auth, cred); return; }
        }
        if (/popup-blocked|operation-not-supported-in-this-environment/.test(code)) {
          if (cur && cur.isAnonymous) await linkWithRedirect(cur, p); else await signInWithRedirect(auth, p);
          return;
        }
        throw e;
      }
      await auth.currentUser?.reload?.().catch(() => {});
      user = { uid: auth.currentUser.uid, anon: auth.currentUser.isAnonymous, gname: auth.currentUser.displayName || "" };
    },
    get anon() { return !!auth.currentUser?.isAnonymous; },
    async signOut() { await fbSignOut(auth); },
    async getProfile() { const s = await getDoc(profileRef()); return s.exists() ? s.data() : null; },
    async saveProfile(p) { await setDoc(profileRef(), { name: p.name, avatar: p.avatar ?? 0, updatedAt: serverTimestamp() }, { merge: true }); },

    async createHalaqa({ name, desc = "", me }) {
      let code = newCode();
      for (let i = 0; i < 5; i++) { const q = await getDocs(query(collection(db, "halaqas"), where("code", "==", code), limit(1))); if (q.empty) break; code = newCode(); }
      const ref = await addDoc(collection(db, "halaqas"), { name, desc, code, ownerUid: auth.currentUser.uid, ownerName: me.name, createdAt: serverTimestamp() });
      await setDoc(M(ref.id, auth.currentUser.uid), { uid: auth.currentUser.uid, name: me.name, avatar: me.avatar ?? 0, role: "leader", joinedAt: serverTimestamp(), stats: me.stats || {} });
      await setDoc(profileRef(), { halaqas: arrayUnion(ref.id) }, { merge: true });
      return ref.id;
    },
    async findByCode(code) {
      const q = await getDocs(query(collection(db, "halaqas"), where("code", "==", code.toUpperCase().trim()), limit(1)));
      return q.empty ? null : { id: q.docs[0].id, ...q.docs[0].data() };
    },
    async join(id, me) {
      await setDoc(M(id, auth.currentUser.uid), { uid: auth.currentUser.uid, name: me.name, avatar: me.avatar ?? 0, role: "student", joinedAt: serverTimestamp(), stats: me.stats || {} });
      await setDoc(profileRef(), { halaqas: arrayUnion(id) }, { merge: true });
    },
    async leave(id) {
      await deleteDoc(M(id, auth.currentUser.uid)).catch(() => {});
      await setDoc(profileRef(), { halaqas: arrayRemove(id) }, { merge: true });
    },
    async deleteHalaqa(id) {
      await deleteDoc(H(id));
      await setDoc(profileRef(), { halaqas: arrayRemove(id) }, { merge: true });
    },
    async myHalaqas() {
      const p = await api.getProfile(); const ids = p?.halaqas || []; const out = [];
      for (const id of ids) {
        try { const s = await getDoc(H(id)); if (s.exists()) out.push({ id, ...s.data() }); else await setDoc(profileRef(), { halaqas: arrayRemove(id) }, { merge: true }); } catch {}
      }
      return out;
    },
    // Ask Firebase to reconnect: after the phone sleeps or the network comes back, so live updates resume.
    async reconnect() { try { await disableNetwork(db); } catch {} try { await enableNetwork(db); } catch {} },
    // My halaqas, kept up to date (joining on another phone, a halaqa renamed or deleted).
    watchMyHalaqas(cb) {
      let halUnsubs = new Map(), ids = [], data = {};
      const out = safeCb(cb);
      const push = () => out(ids.filter((id) => data[id]).map((id) => ({ id, ...data[id] })));
      const pu = onSnapshot(profileRef(), (p) => {
        ids = (p.exists() && p.data().halaqas) || [];
        for (const [id, u] of halUnsubs) if (!ids.includes(id)) { u(); halUnsubs.delete(id); delete data[id]; }
        for (const id of ids) if (!halUnsubs.has(id)) halUnsubs.set(id, onSnapshot(H(id), (x) => { data[id] = x.exists() ? x.data() : null; push(); }, () => { data[id] = null; push(); }));
        push();
      }, () => out([]));
      return () => { pu(); for (const u of halUnsubs.values()) u(); halUnsubs.clear(); };
    },
    watchHalaqa(id, cb) { return onSnapshot(H(id), (s) => safeCb(cb)(s.exists() ? { id, ...s.data() } : null), () => safeCb(cb)(null)); },
    async renameHalaqa(id, name, desc) { await updateDoc(H(id), { name, desc }); },
    watchMembers(id, cb) { return onSnapshot(collection(db, "halaqas", id, "members"), (qs) => safeCb(cb)(snapList(qs)), () => safeCb(cb)([])); },
    async updateMe(id, patch) { await updateDoc(M(id, auth.currentUser.uid), patch); },
    async updateMember(id, uid, patch) { await updateDoc(M(id, uid), patch); },
    async removeMember(id, uid) { await deleteDoc(M(id, uid)); },
    async post(id, item) { await addDoc(collection(db, "halaqas", id, "feed"), { ...item, uid: auth.currentUser.uid, at: Date.now() }); },
    watchFeed(id, cb) { return onSnapshot(query(collection(db, "halaqas", id, "feed"), orderBy("at", "desc"), limit(40)), (qs) => safeCb(cb)(snapList(qs)), () => safeCb(cb)([])); },
    async deletePost(id, fid) { await deleteDoc(doc(db, "halaqas", id, "feed", fid)); },

    async createGame(id, game) { const r = await addDoc(collection(db, "halaqas", id, "games"), { ...game, hostUid: auth.currentUser.uid, createdAt: Date.now() }); return r.id; },
    watchGames(id, cb) { return onSnapshot(query(collection(db, "halaqas", id, "games"), orderBy("createdAt", "desc"), limit(5)), (qs) => safeCb(cb)(snapList(qs)), () => safeCb(cb)([])); },
    watchGame(id, gid, cb) { return onSnapshot(doc(db, "halaqas", id, "games", gid), (s) => safeCb(cb)(s.exists() ? { id: gid, ...s.data() } : null), () => safeCb(cb)(null)); },
    async updateGame(id, gid, patch) { await updateDoc(doc(db, "halaqas", id, "games", gid), patch); },
    async deleteGame(id, gid) { await deleteDoc(doc(db, "halaqas", id, "games", gid)); },
    async answer(id, gid, qi, data) { await setDoc(doc(db, "halaqas", id, "games", gid, "answers", `${auth.currentUser.uid}_${qi}`), { ...data, qi, uid: auth.currentUser.uid, at: Date.now() }); },
    // voice room: halaqas/{id}/voice/room, with peers (who is in) and signals (connection messages)
    watchVoice(id, cb) { return onSnapshot(doc(db, "halaqas", id, "voice", "room"), (x) => safeCb(cb)(x.exists() ? x.data() : null), () => safeCb(cb)(null)); },
    async setVoice(id, data) { await setDoc(doc(db, "halaqas", id, "voice", "room"), data, { mergeFields: Object.keys(data) }); },
    watchPeers(id, cb) { return onSnapshot(collection(db, "halaqas", id, "voice", "room", "peers"), (qs) => safeCb(cb)(qs.docs.map((d) => ({ ...d.data(), uid: d.id }))), () => safeCb(cb)([])); },
    async setPeer(id, data) { await setDoc(doc(db, "halaqas", id, "voice", "room", "peers", auth.currentUser.uid), { ...data, uid: auth.currentUser.uid }, { merge: true }); },
    async removePeer(id, uid) { await deleteDoc(doc(db, "halaqas", id, "voice", "room", "peers", uid)); },
    async sendSignal(id, to, data) { await addDoc(collection(db, "halaqas", id, "voice", "room", "signals"), { ...data, from: auth.currentUser.uid, to, at: Date.now() }); },
    watchSignals(id, cb) { return onSnapshot(query(collection(db, "halaqas", id, "voice", "room", "signals"), where("to", "==", auth.currentUser.uid)), (qs) => safeCb(cb)(snapList(qs)), () => safeCb(cb)([])); },
    async deleteSignal(id, sid) { await deleteDoc(doc(db, "halaqas", id, "voice", "room", "signals", sid)); },
    watchAnswers(id, gid, cb) { return onSnapshot(collection(db, "halaqas", id, "games", gid, "answers"), (qs) => safeCb(cb)(snapList(qs)), () => safeCb(cb)([])); },
  };
  return api;
}
