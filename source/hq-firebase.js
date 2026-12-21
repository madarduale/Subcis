// Halaqa groups on Firebase (Authentication + Firestore). Built as its own file and loaded only
// when the Halaqa tab needs it. Every rule about who may read or change what is in firestore.rules.
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInAnonymously, signInWithPopup, signInWithRedirect, GoogleAuthProvider, signOut as fbSignOut } from "firebase/auth";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, orderBy, limit,
  onSnapshot, getDocs, arrayUnion, arrayRemove, serverTimestamp,
} from "firebase/firestore";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
const snapList = (qs) => qs.docs.map((d) => ({ id: d.id, ...d.data() }));

export async function connect(config, opts = {}) {
  const app = initializeApp(config, "subcis-" + Math.random().toString(36).slice(2));
  const auth = getAuth(app), db = getFirestore(app);
  if (opts.emulator) {
    const { connectAuthEmulator } = await import("firebase/auth"); const { connectFirestoreEmulator } = await import("firebase/firestore");
    connectAuthEmulator(auth, opts.emulator.auth, { disableWarnings: true }); connectFirestoreEmulator(db, ...opts.emulator.firestore);
  }
  let user = null; const profileRef = () => doc(db, "profiles", auth.currentUser.uid);
  const H = (id) => doc(db, "halaqas", id), M = (id, uid) => doc(db, "halaqas", id, "members", uid);

  const api = {
    onUser(cb) { return onAuthStateChanged(auth, (u) => { user = u ? { uid: u.uid, anon: u.isAnonymous, gname: u.displayName || "" } : null; cb(user); }); },
    get uid() { return auth.currentUser?.uid || null; },
    async signInName() { await signInAnonymously(auth); },
    async signInGoogle() {
      const p = new GoogleAuthProvider();
      try { await signInWithPopup(auth, p); }
      catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || "")) await signInWithRedirect(auth, p); else throw e; }
    },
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
    watchHalaqa(id, cb) { return onSnapshot(H(id), (s) => cb(s.exists() ? { id, ...s.data() } : null), () => cb(null)); },
    async renameHalaqa(id, name, desc) { await updateDoc(H(id), { name, desc }); },
    watchMembers(id, cb) { return onSnapshot(collection(db, "halaqas", id, "members"), (qs) => cb(snapList(qs)), () => cb([])); },
    async updateMe(id, patch) { await updateDoc(M(id, auth.currentUser.uid), patch); },
    async updateMember(id, uid, patch) { await updateDoc(M(id, uid), patch); },
    async removeMember(id, uid) { await deleteDoc(M(id, uid)); },
    async post(id, item) { await addDoc(collection(db, "halaqas", id, "feed"), { ...item, uid: auth.currentUser.uid, at: Date.now() }); },
    watchFeed(id, cb) { return onSnapshot(query(collection(db, "halaqas", id, "feed"), orderBy("at", "desc"), limit(40)), (qs) => cb(snapList(qs)), () => cb([])); },
    async deletePost(id, fid) { await deleteDoc(doc(db, "halaqas", id, "feed", fid)); },

    async createGame(id, game) { const r = await addDoc(collection(db, "halaqas", id, "games"), { ...game, hostUid: auth.currentUser.uid, createdAt: Date.now() }); return r.id; },
    watchGames(id, cb) { return onSnapshot(query(collection(db, "halaqas", id, "games"), orderBy("createdAt", "desc"), limit(5)), (qs) => cb(snapList(qs)), () => cb([])); },
    watchGame(id, gid, cb) { return onSnapshot(doc(db, "halaqas", id, "games", gid), (s) => cb(s.exists() ? { id: gid, ...s.data() } : null), () => cb(null)); },
    async updateGame(id, gid, patch) { await updateDoc(doc(db, "halaqas", id, "games", gid), patch); },
    async deleteGame(id, gid) { await deleteDoc(doc(db, "halaqas", id, "games", gid)); },
    async answer(id, gid, qi, data) { await setDoc(doc(db, "halaqas", id, "games", gid, "answers", `${auth.currentUser.uid}_${qi}`), { ...data, qi, uid: auth.currentUser.uid, at: Date.now() }); },
    watchAnswers(id, gid, cb) { return onSnapshot(collection(db, "halaqas", id, "games", gid, "answers"), (qs) => cb(snapList(qs)), () => cb([])); },
  };
  return api;
}
