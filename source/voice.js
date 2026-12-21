// Live voice in a halaqa. Every phone in the room connects straight to every other phone
// (WebRTC), which suits a circle of up to about 8 people. Firebase only carries the short
// messages that set up each connection; the voice itself goes phone to phone.
// Leaders open and close the room and can mute anyone. Everyone joins muted.
const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
const STALE = 60000, BEAT = 20000;

export function createVoice({ api, hid, me, RTC = globalThis.RTCPeerConnection, getMedia, onChange = () => {}, onLevel = () => {} }) {
  getMedia = getMedia || ((c) => navigator.mediaDevices.getUserMedia(c));
  const conns = new Map(); // uid -> { pc, stream, audio, pending: [], level }
  let local = null, room = null, peers = [], joined = false, joinedAt = 0, muted = true, hand = false, seenSelf = false;
  let beat = null, meter = null, sigUnsub = null, audioCtx = null;
  const done = new Set();
  const unsubs = [];

  const fresh = (p) => Date.now() - (p.at || 0) < STALE;
  const inRoom = () => peers.filter(fresh);
  const forced = () => !!room?.muted?.[me.uid];
  const state = () => ({ joined, muted, hand, forced: forced(), room, peers: inRoom(), conns: [...conns].map(([uid, x]) => ({ uid, state: x.pc.connectionState || "new" })) });
  const emit = () => onChange(state());

  unsubs.push(api.watchVoice(hid, (r) => {
    room = r;
    if (joined && (!r || !r.open)) leave();
    else if (joined && forced() && !muted) setMuted(true);
    emit();
  }));
  unsubs.push(api.watchPeers(hid, (ps) => {
    peers = ps;
    if (joined) {
      const mine = ps.find((p) => p.uid === me.uid);
      if (mine) seenSelf = true;
      else if (seenSelf) { leave(); return; } // a leader removed me from the voice room
      sync();
    }
    emit();
  }));

  // ---------- connections ----------
  function makeConn(uid) {
    const pc = new RTC({ iceServers: ICE });
    const x = { pc, stream: null, audio: null, pending: [], level: 0 };
    conns.set(uid, x);
    local?.getTracks().forEach((t) => pc.addTrack(t, local));
    pc.onicecandidate = (e) => { if (e.candidate) api.sendSignal(hid, uid, { type: "ice", cand: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }).catch(() => {}); };
    pc.ontrack = (e) => { x.stream = e.streams?.[0] || x.stream; play(uid, x); emit(); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") { drop(uid); if (me.uid < uid) setTimeout(() => joined && !conns.has(uid) && call(uid), 1500); }
      emit();
    };
    return x;
  }
  function drop(uid) {
    const x = conns.get(uid); if (!x) return;
    try { x.pc.close(); } catch {}
    if (x.audio) { x.audio.srcObject = null; x.audio.remove?.(); }
    conns.delete(uid); emit();
  }
  async function call(uid) {
    const x = makeConn(uid);
    const offer = await x.pc.createOffer({ offerToReceiveAudio: true });
    await x.pc.setLocalDescription(offer);
    await api.sendSignal(hid, uid, { type: "offer", sdp: offer.sdp }).catch(() => {});
  }
  // The phone whose id sorts first starts each connection, so two phones never both start.
  function sync() {
    const here = new Set(inRoom().map((p) => p.uid));
    for (const uid of [...conns.keys()]) if (!here.has(uid)) drop(uid);
    for (const p of inRoom()) if (p.uid !== me.uid && !conns.has(p.uid) && me.uid < p.uid) call(p.uid).catch((e) => console.warn(e));
  }
  async function onSignals(list) {
    for (const s of list.sort((a, b) => (a.at || 0) - (b.at || 0))) {
      if (done.has(s.id)) continue; done.add(s.id);
      api.deleteSignal(hid, s.id).catch(() => {});
      if (!joined || (s.at || 0) < joinedAt - 5000) continue;
      try {
        if (s.type === "offer") {
          if (conns.has(s.from)) drop(s.from);
          const x = makeConn(s.from);
          await x.pc.setRemoteDescription({ type: "offer", sdp: s.sdp });
          for (const c of x.pending.splice(0)) await x.pc.addIceCandidate(c).catch(() => {});
          const ans = await x.pc.createAnswer();
          await x.pc.setLocalDescription(ans);
          await api.sendSignal(hid, s.from, { type: "answer", sdp: ans.sdp });
        } else if (s.type === "answer") {
          const x = conns.get(s.from);
          if (x && x.pc.signalingState === "have-local-offer") {
            await x.pc.setRemoteDescription({ type: "answer", sdp: s.sdp });
            for (const c of x.pending.splice(0)) await x.pc.addIceCandidate(c).catch(() => {});
          }
        } else if (s.type === "ice") {
          const x = conns.get(s.from);
          if (!x) continue;
          if (x.pc.remoteDescription) await x.pc.addIceCandidate(s.cand).catch(() => {}); else x.pending.push(s.cand);
        }
      } catch (e) { console.warn("voice", e); }
    }
  }

  // ---------- sound ----------
  function play(uid, x) {
    if (!x.stream || typeof document === "undefined") return;
    if (!x.audio) {
      x.audio = document.createElement("audio"); x.audio.autoplay = true; x.audio.setAttribute("playsinline", "");
      (document.getElementById("hqAudio") || document.body).append(x.audio);
    }
    x.audio.srcObject = x.stream; x.audio.play?.().catch(() => {});
    watchLevel(uid, x.stream);
  }
  const analysers = new Map();
  function watchLevel(uid, stream) {
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      audioCtx = audioCtx || new AC();
      const an = audioCtx.createAnalyser(); an.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(an);
      analysers.set(uid, { an, buf: new Uint8Array(an.fftSize), on: false });
      if (!meter) meter = setInterval(measure, 180);
    } catch {}
  }
  function measure() {
    for (const [uid, a] of analysers) {
      if (uid === me.uid && muted) { if (a.on) { a.on = false; onLevel(uid, false); } continue; }
      a.an.getByteTimeDomainData(a.buf);
      let sum = 0; for (const v of a.buf) sum += (v - 128) * (v - 128);
      const on = Math.sqrt(sum / a.buf.length) > 6;
      if (on !== a.on) { a.on = on; onLevel(uid, on); }
    }
  }

  // ---------- joining, leaving, muting ----------
  async function join() {
    if (joined || !room?.open) return;
    local = await getMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    local.getAudioTracks().forEach((t) => (t.enabled = false));
    muted = true; hand = false; joined = true; joinedAt = Date.now(); seenSelf = false;
    try { audioCtx?.resume?.(); } catch {}
    watchLevel(me.uid, local);
    sigUnsub = api.watchSignals(hid, onSignals);
    await api.setPeer(hid, { name: me.name, avatar: me.avatar ?? 0, at: Date.now(), muted: true, hand: false });
    beat = setInterval(() => api.setPeer(hid, { at: Date.now() }).catch(() => {}), BEAT);
    sync(); emit();
  }
  async function leave() {
    if (!joined) return;
    joined = false; clearInterval(beat); beat = null;
    sigUnsub?.(); sigUnsub = null;
    for (const uid of [...conns.keys()]) drop(uid);
    local?.getTracks().forEach((t) => t.stop()); local = null;
    analysers.clear(); clearInterval(meter); meter = null;
    await api.removePeer(hid, me.uid).catch(() => {});
    emit();
  }
  function setMuted(m) {
    if (!joined) return;
    if (!m && forced()) return; // a leader muted me
    muted = m; local?.getAudioTracks().forEach((t) => (t.enabled = !m));
    if (!m && hand) hand = false;
    api.setPeer(hid, { muted: m, hand, at: Date.now() }).catch(() => {});
    emit();
  }
  function raiseHand(on = !hand) { if (!joined) return; hand = on; api.setPeer(hid, { hand, at: Date.now() }).catch(() => {}); emit(); }

  // Leader controls.
  const openRoom = (name) => api.setVoice(hid, { open: true, by: me.uid, byName: name, at: Date.now(), muted: {} });
  async function closeRoom() {
    await api.setVoice(hid, { open: false, at: Date.now(), muted: {} });
    for (const p of peers) api.removePeer(hid, p.uid).catch(() => {});
  }
  const muteUser = (uid, on) => { const m = { ...(room?.muted || {}) }; if (on) m[uid] = true; else delete m[uid]; return api.setVoice(hid, { muted: m }); };
  const muteAll = () => { const m = {}; for (const p of inRoom()) if (p.uid !== me.uid) m[p.uid] = true; return api.setVoice(hid, { muted: m }); };
  const removeUser = (uid) => api.removePeer(hid, uid);

  function destroy() { leave(); unsubs.forEach((u) => u?.()); unsubs.length = 0; }
  return { join, leave, setMuted, raiseHand, openRoom, closeRoom, muteUser, muteAll, removeUser, destroy, get state() { return state(); }, _conns: conns };
}
