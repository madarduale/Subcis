// An in-memory stand-in for the Firebase halaqa backend, shared by several fake users.
export function makeWorld() {
  const db = { profiles: {}, halaqas: {} }; const subs = new Set(); let n = 0;
  const emit = () => setTimeout(() => { for (const f of [...subs]) f(); }, 0);
  const watch = (fn, cb) => { const run = () => cb(fn()); const f = run; subs.add(f); setTimeout(run, 0); return () => subs.delete(f); };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  function client(uid) {
    let cbUser = null, signed = false;
    const H = (id) => db.halaqas[id];
    const mem = (id, u = uid) => H(id)?.members[u];
    const lead = (id) => mem(id)?.role === "leader";
    const deny = () => { throw Object.assign(new Error("permission-denied"), { code: "permission-denied" }); };
    const api = {
      onUser(cb) { cbUser = cb; setTimeout(() => cb(signed ? { uid, anon: true } : null), 0); return () => {}; },
      get uid() { return signed ? uid : null; },
      get anon() { return signed && !this._g; },
      async signInName() { signed = true; cbUser?.({ uid, anon: true }); },
      async signInGoogle() { signed = true; this._g = true; cbUser?.({ uid, anon: false, gname: "G" }); },
      async signOut() { signed = false; cbUser?.(null); },
      async getProfile() { return db.profiles[uid] ? clone(db.profiles[uid]) : null; },
      async saveProfile(p) { db.profiles[uid] = { ...(db.profiles[uid] || {}), name: p.name, avatar: p.avatar }; emit(); },
      async createHalaqa({ name, desc, me }) { const id = "h" + ++n; const code = "ABC" + (230 + n); db.halaqas[id] = { name, desc, code, ownerUid: uid, ownerName: me.name, members: { [uid]: { uid, name: me.name, avatar: me.avatar, role: "leader", stats: me.stats } }, feed: [], games: {} }; (db.profiles[uid].halaqas ||= []).push(id); emit(); return id; },
      async findByCode(code) { const e = Object.entries(db.halaqas).find(([, x]) => x.code === code); return e ? { id: e[0], name: e[1].name, code: e[1].code, ownerUid: e[1].ownerUid, ownerName: e[1].ownerName } : null; },
      async join(id, me) { H(id).members[uid] = { uid, name: me.name, avatar: me.avatar, role: "student", stats: me.stats }; (db.profiles[uid].halaqas ||= []).push(id); emit(); },
      async leave(id) { delete H(id).members[uid]; db.profiles[uid].halaqas = (db.profiles[uid].halaqas || []).filter((x) => x !== id); emit(); },
      async deleteHalaqa(id) { if (H(id).ownerUid !== uid) deny(); delete db.halaqas[id]; emit(); },
      async myHalaqas() { return (db.profiles[uid]?.halaqas || []).filter((id) => H(id)).map((id) => ({ id, name: H(id).name, code: H(id).code, ownerUid: H(id).ownerUid, ownerName: H(id).ownerName })); },
      async reconnect() { this._reconnects = (this._reconnects || 0) + 1; },
      watchMyHalaqas(cb) { return watch(() => (db.profiles[uid]?.halaqas || []).filter((id) => H(id)).map((id) => ({ id, name: H(id).name, code: H(id).code, ownerUid: H(id).ownerUid, ownerName: H(id).ownerName })), cb); },
      watchHalaqa(id, cb) { return watch(() => (H(id) ? { id, name: H(id).name, desc: H(id).desc, code: H(id).code, ownerUid: H(id).ownerUid } : null), cb); },
      async renameHalaqa(id, name, desc) { if (!lead(id)) deny(); Object.assign(H(id), { name, desc }); emit(); },
      watchMembers(id, cb) { return watch(() => (H(id) && mem(id) ? clone(Object.values(H(id).members)) : []), cb); },
      async updateMe(id, patch) { const m = mem(id); if (!m) deny(); if ("role" in patch || "task" in patch) deny(); Object.assign(m, clone(patch)); emit(); },
      async updateMember(id, u, patch) { if (!lead(id)) deny(); Object.assign(H(id).members[u], clone(patch)); emit(); },
      async removeMember(id, u) { if (!lead(id)) deny(); delete H(id).members[u]; emit(); },
      async post(id, item) { if (!mem(id)) deny(); H(id).feed.unshift({ id: "f" + ++n, ...clone(item), uid, at: Date.now() }); emit(); },
      watchFeed(id, cb) { return watch(() => (H(id) ? clone(H(id).feed.slice(0, 40)) : []), cb); },
      async deletePost(id, fid) { H(id).feed = H(id).feed.filter((f) => f.id !== fid); emit(); },
      async createGame(id, g) { if (!mem(id)) deny(); const gid = "g" + ++n; H(id).games[gid] = { ...clone(g), hostUid: uid, createdAt: Date.now(), answers: {} }; emit(); return gid; },
      watchGames(id, cb) { return watch(() => (H(id) ? Object.entries(H(id).games).map(([gid, g]) => { const { answers, ...rest } = g; return { id: gid, ...clone(rest) }; }) : []), cb); },
      watchGame(id, gid, cb) { return watch(() => { const g = H(id)?.games[gid]; if (!g) return null; const { answers, ...rest } = g; return { id: gid, ...clone(rest) }; }, cb); },
      async updateGame(id, gid, patch) { const g = H(id).games[gid]; if (g.hostUid !== uid && !lead(id)) deny(); Object.assign(g, clone(patch)); emit(); },
      async deleteGame(id, gid) { delete H(id).games[gid]; emit(); },
      async answer(id, gid, qi, data) { const g = H(id).games[gid]; const k = uid + "_" + qi; if (g.answers[k]) deny(); g.answers[k] = { id: k, ...clone(data), qi, uid, at: Date.now() }; emit(); },
      watchVoice(id, cb) { return watch(() => (H(id)?.voice ? clone(H(id).voice) : null), cb); },
      async setVoice(id, data) { if (!lead(id)) deny(); H(id).voice = { ...(H(id).voice || {}), ...clone(data) }; emit(); },
      watchPeers(id, cb) { return watch(() => clone(Object.values(H(id)?.peers || {})), cb); },
      async setPeer(id, data) { if (!mem(id) || !H(id).voice?.open) deny(); H(id).peers ||= {}; H(id).peers[uid] = { ...(H(id).peers[uid] || {}), ...clone(data), uid }; emit(); },
      async removePeer(id, u) { if (u !== uid && !lead(id)) deny(); delete (H(id).peers || {})[u]; emit(); },
      async sendSignal(id, to, data) { if (!mem(id)) deny(); (H(id).signals ||= []).push({ id: "s" + ++n, ...clone(data), from: uid, to, at: Date.now() }); emit(); },
      watchSignals(id, cb) { return watch(() => clone((H(id)?.signals || []).filter((x) => x.to === uid)), cb); },
      async deleteSignal(id, sid) { H(id).signals = (H(id).signals || []).filter((x) => x.id !== sid); emit(); },
      watchAnswers(id, gid, cb) { return watch(() => Object.values(H(id)?.games[gid]?.answers || {}).map(clone), cb); },
    };
    return api;
  }
  return { db, client };
}
