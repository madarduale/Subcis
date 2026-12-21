// Halaqa: the games, and groups where students and teachers practise together.
// Anyone can create a halaqa and lead it; others join with a 6-letter code.
// Group data lives in the app owner's Firebase project (see firestore.rules); the games need none of it.
import { celebrate, pop, h, ar, AVATARS } from "./ui.js";
import { initGames, GAMES } from "./games.js";
import { makeQuestions, pointsFor } from "./quizgen.js";
import { createVoice } from "./voice.js";

const Q_TIME = 20000, LIVE_N = 10;
const qTime = (g) => (g?.secs || 20) * 1000;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function weekKey(d = new Date()) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
  return `${x.getUTCFullYear()}-W${String(Math.ceil(((x - y0) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}
export function parseConfig(text) {
  const get = (k) => (text.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`)) || [])[1];
  const c = { apiKey: get("apiKey"), authDomain: get("authDomain"), projectId: get("projectId"), storageBucket: get("storageBucket"), messagingSenderId: get("messagingSenderId"), appId: get("appId") };
  return c.apiKey && c.projectId && c.appId ? c : null;
}
const CHEERS = ["cheer1", "cheer2", "cheer3", "cheer4"];

export function initHalaqa({ $, t, store, show, getQuran, getSurahs, surahName, practice, refreshPicker = () => {}, attachPicker = () => {}, hifzStats = () => ({}), loadBackend }) {
  let api = null, user = null, profile = null, state = "idle"; // idle | loading | nosetup | out | in | error
  let room = null; // { id, h, members, feed, games, tab, unsubs }
  let live = null; // { id(halaqa), gid, game, answers, unsubs, host }
  let liveTimer = null;

  const games = initGames({ $, t, store, show, getQuran, getSurahs, surahName, refreshPicker, home: () => openHome(), onDone: (r) => { if (!r.pass) addPoints(Math.round(r.score / 10), null); } });
  const view = games.view;
  const refName = (s, a1, a2) => (a2 && a2 !== a1 ? t("hzRange", surahName(s), a1, a2) : t("hzOne", surahName(s), a1));
  const myStats = () => {
    const p = store.get("hqPts", { total: 0, wk: "", week: 0, wins: 0, tasks: 0 }); const days = store.get("hqDays", []);
    let streak = 0; for (let d = new Date(); days.includes(dayKey(d)); d.setDate(d.getDate() - 1)) streak++;
    const hs = hifzStats() || {};
    return { points: p.total, weekKey: p.wk, weekPts: p.wk === weekKey() ? p.week : 0, wins: p.wins, tasksDone: p.tasks, streak, mem: hs.mem || 0, open: hs.open || 0, lastActive: Date.now() };
  };
  const me = () => ({ name: profile?.name || store.get("hqName", ""), avatar: profile?.avatar ?? store.get("hqAvatar", 0), stats: myStats() });

  // ---------- points (kept on the phone, copied to every halaqa you are in) ----------
  function addPoints(n, post, extra = {}) {
    const p = store.get("hqPts", { total: 0, wk: "", week: 0, wins: 0, tasks: 0 }); const wk = weekKey();
    if (p.wk !== wk) { p.wk = wk; p.week = 0; }
    p.total += n; p.week += n; if (extra.win) p.wins = (p.wins || 0) + 1; if (extra.task) p.tasks = (p.tasks || 0) + 1;
    store.set("hqPts", p);
    const days = store.get("hqDays", []); const k = dayKey(); if (!days.includes(k)) { days.push(k); store.set("hqDays", days.slice(-60)); }
    syncStats(post);
  }
  async function syncStats(post) {
    if (!api || !user || !profile) return;
    const ids = store.get("hqMine", []); const stats = myStats();
    for (const id of ids) {
      try { await api.updateMe(id, { stats, name: profile.name, avatar: profile.avatar ?? 0 }); if (post) await api.post(id, { ...post, name: profile.name, avatar: profile.avatar ?? 0 }); } catch {}
    }
  }

  // ---------- connecting ----------
  async function connect() {
    if (api || state === "loading") return;
    state = "loading"; renderGroups();
    try {
      const res = await loadBackend();
      if (!res) { state = "nosetup"; return renderGroups(); }
      api = res;
      api.onUser(async (u) => {
        user = u;
        if (!u) { profile = null; state = "out"; return renderGroups(); }
        profile = await api.getProfile().catch(() => null);
        if (!profile?.name) {
          const name = store.get("hqName", "") || u.gname || "";
          if (name) { profile = { name: name.slice(0, 40), avatar: store.get("hqAvatar", 0) }; await api.saveProfile(profile).catch(() => {}); }
        }
        state = profile?.name ? "in" : "out"; renderGroups();
        if (state === "in") syncStats();
      });
    } catch (e) { console.warn(e); state = "error"; renderGroups(); }
  }

  // ---------- home ----------
  function openHome() { leaveRoom(); view("hqHome"); renderGroups(); connect(); }
  async function renderGroups() {
    const box = $("hqGroups"); box.replaceChildren();
    if (state === "loading" || state === "idle") { box.append(h("p", { class: "hint", text: t("hqLoading") })); return; }
    if (state === "nosetup") { box.append(h("div", { class: "hqEmpty" }, h("span", { class: "hqEmptyIc ic ic-cloud" }), h("b", { text: t("hqNoSetup") }), h("p", { class: "hint small", text: t("hqNoSetupD") }))); return; }
    if (state === "error") { box.append(h("p", { class: "hint", text: t("hqError") }), h("button", { class: "link", text: t("tryAgain"), onclick: () => { api = null; state = "idle"; connect(); } })); return; }
    if (state === "out") return renderSignIn(box);
    // signed in
    const pr = h("div", { class: "hqMe" }, h("span", { class: "hqAv big", text: AVATARS[profile.avatar ?? 0] }),
      h("div", { class: "hqMeTx" }, h("b", { text: profile.name }), h("small", { text: t("hqPtsLine", myStats().points, myStats().streak) })),
      h("button", { class: "link ic ic-edit", text: t("hqEdit"), onclick: () => renderSignIn(box, true) }));
    const list = h("div", { class: "hqList" }, h("p", { class: "hint small", text: t("hqLoading") }));
    const join = h("form", { class: "hqJoin", onsubmit: (e) => { e.preventDefault(); joinCode(codeIn.value, msg); } });
    const codeIn = h("input", { type: "text", maxlength: "6", autocapitalize: "characters", autocomplete: "off", placeholder: "ABC234", "aria-label": t("hqCode") });
    const msg = h("p", { class: "hqMsg" });
    join.append(codeIn, h("button", { type: "submit", class: "primary ic ic-check", text: t("hqJoinBtn") }));
    box.append(...[pr, list,
      h("div", { class: "hqActions" },
        h("button", { class: "big primary ic ic-sparkle", text: t("hqCreate"), onclick: () => renderCreate(box) })),
      h("h4", { class: "hqSub", text: t("hqJoinTitle") }), join, msg,
      api.anon ? h("button", { class: "ic ic-shield", text: t("hqKeepGoogle"), onclick: () => renderSignIn(box, true) }) : null,
      h("button", { class: "link", text: t("hqSignOut"), onclick: async () => {
        if (api.anon && !window.confirm(t("hqSignOutAnonQ"))) return;
        await api.signOut(); store.set("hqMine", []);
      } })].filter(Boolean)); // never add a missing button as the word "null"
    const draw = (mine) => {
      store.set("hqMine", mine.map((x) => x.id));
      list.replaceChildren(...(mine.length ? mine.map((x) => h("button", { class: "hqCard", onclick: () => openRoom(x.id) },
        h("span", { class: "hqCardIc ic ic-mosque" }), h("span", { class: "hqCardTx" }, h("b", { text: x.name }), h("small", { text: x.ownerUid === user.uid ? t("hqYouLead") : t("hqLedBy", x.ownerName || "") })),
        h("span", { class: "hqCode", text: x.code }))) : [h("p", { class: "hint", text: t("hqNone") })]));
    };
    stopHome();
    if (api.watchMyHalaqas) homeUnsub = api.watchMyHalaqas(draw); // stays up to date by itself
    else draw(await api.myHalaqas().catch(() => []));
  }
  let homeUnsub = null;
  function stopHome() { homeUnsub?.(); homeUnsub = null; }
  function renderSignIn(box, editing = false) {
    box.replaceChildren();
    let av = profile?.avatar ?? store.get("hqAvatar", 0);
    const name = h("input", { type: "text", maxlength: "40", value: profile?.name || store.get("hqName", ""), placeholder: t("hqNamePh"), "aria-label": t("hqName") });
    const avs = h("div", { class: "hqAvs" }, AVATARS.map((a, i) => h("button", { type: "button", class: "hqAv" + (i === av ? " on" : ""), text: a, "aria-label": a, onclick: (e) => { av = i; for (const b of avs.children) b.classList.remove("on"); e.currentTarget.classList.add("on"); } })));
    const msg = h("p", { class: "hqMsg" });
    const save = async (how) => {
      const n = name.value.trim(); if (!n) { msg.textContent = t("hqNeedName"); name.focus(); return; }
      store.set("hqName", n); store.set("hqAvatar", av); msg.textContent = t("hqLoading");
      try {
        if (how === "google") await api.signInGoogle(); else if (!user) await api.signInName();
        profile = { name: n, avatar: av }; await api.saveProfile(profile);
        const st = myStats();
        for (const id of store.get("hqMine", [])) await api.updateMe(id, { name: n, avatar: av, stats: st }).catch(() => {});
        state = "in"; renderGroups();
      } catch (e) { console.warn(e); msg.textContent = signInError(e); }
    };
    box.append(h("h4", { class: "hqSub", text: t(editing ? "hqEditTitle" : "hqSignTitle") }),
      h("p", { class: "hint small", text: t(editing ? "hqEditD" : "hqSignD") }),
      h("label", { text: t("hqName") }), name, h("label", { text: t("hqAvatar") }), avs,
      h("div", { class: "hqActions col" },
        h("button", { class: "big primary ic ic-check", text: t(editing ? "hqSave" : "hqJoinName"), onclick: () => save("name") }),
        !user ? h("button", { class: "ic ic-shield", text: t("hqGoogle"), onclick: () => save("google") }) : null,
        editing && user && api.anon ? h("button", { class: "ic ic-shield", text: t("hqKeepGoogle"), onclick: () => save("google") }) : null,
        editing && user && api.anon ? h("p", { class: "hint small", text: t("hqKeepGoogleD") }) : null,
        editing ? h("button", { class: "link back", text: t("azBack"), onclick: () => renderGroups() }) : null),
      msg);
  }
  function signInError(e) {
    const c = e?.code || "";
    if (/unauthorized-domain/.test(c)) return t("hqErrDomain");
    if (/operation-not-allowed|admin-restricted/.test(c)) return t("hqErrProvider");
    if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return t("hqErrClosed");
    if (/network/.test(c)) return t("hqError");
    return t("hqSignInFail") + (c ? ` (${c.replace("auth/", "")})` : "");
  }
  function renderCreate(box) {
    box.replaceChildren();
    const name = h("input", { type: "text", maxlength: "60", placeholder: t("hqHalaqaNamePh"), "aria-label": t("hqHalaqaName") });
    const desc = h("input", { type: "text", maxlength: "120", placeholder: t("hqDescPh"), "aria-label": t("hqDesc") });
    const msg = h("p", { class: "hqMsg" });
    box.append(h("h4", { class: "hqSub", text: t("hqCreate") }), h("p", { class: "hint small", text: t("hqCreateD") }),
      h("label", { text: t("hqHalaqaName") }), name, h("label", { text: t("hqDesc") }), desc,
      h("div", { class: "hqActions col" },
        h("button", { class: "big primary ic ic-sparkle", text: t("hqCreateBtn"), onclick: async (e) => {
          const n = name.value.trim(); if (!n) { msg.textContent = t("hqNeedHalaqaName"); return; }
          e.currentTarget.disabled = true; msg.textContent = t("hqLoading");
          try { const id = await api.createHalaqa({ name: n, desc: desc.value.trim(), me: me() }); store.set("hqMine", [...store.get("hqMine", []), id]); await api.post(id, { kind: "created", name: profile.name, avatar: profile.avatar ?? 0 }); celebrate(24); openRoom(id); }
          catch (err) { console.warn(err); msg.textContent = t("hqFail"); e.currentTarget.disabled = false; }
        } }),
        h("button", { class: "link back", text: t("azBack"), onclick: () => renderGroups() })), msg);
    name.focus?.();
  }
  async function joinCode(code, msg) {
    code = (code || "").trim().toUpperCase(); if (code.length < 6) { msg.textContent = t("hqCodeShort"); return; }
    msg.textContent = t("hqLoading");
    try {
      const x = await api.findByCode(code);
      if (!x) { msg.textContent = t("hqCodeNone"); return; }
      if (!store.get("hqMine", []).includes(x.id)) { await api.join(x.id, me()); store.set("hqMine", [...store.get("hqMine", []), x.id]); await api.post(x.id, { kind: "joined", name: profile.name, avatar: profile.avatar ?? 0 }); }
      celebrate(18); openRoom(x.id);
    } catch (e) { console.warn(e); msg.textContent = t("hqFail"); }
  }

  // ---------- a halaqa ----------
  function leaveRoom() { stopHome(); if (room) { room.unsubs.forEach((u) => u?.()); room.voice?.destroy(); voiceAwake(false); room = null; } closeSheet(); }
  function openRoom(id, tab = "board") {
    leaveRoom(); stopLive();
    room = { id, h: null, members: [], feed: [], games: [], tab, unsubs: [] };
    const r0 = room;
    room.voice = createVoice({ api, hid: id, me: { uid: user.uid, name: profile.name, avatar: profile.avatar ?? 0 },
      onChange: (vs) => { if (room !== r0) return; const was = r0.vs; r0.vs = vs; voiceAwake(vs.joined); if (room.tab === "voice" || !was || !!was.room?.open !== !!vs.room?.open) renderRoom(); },
      onLevel: (uid, on) => { for (const el of document.querySelectorAll(`[data-vuid="${uid}"]`)) el.classList.toggle("speaking", on); } });
    view("hqRoomView"); renderRoom();
    room.unsubs.push(api.watchHalaqa(id, (x) => { if (!room || room.id !== id) return; if (!x) { openHome(); return; } room.h = x; renderRoom(); }));
    room.unsubs.push(api.watchMembers(id, (ms) => { if (!room) return; room.members = ms; renderRoom(); }));
    room.unsubs.push(api.watchFeed(id, (fs) => { if (!room) return; room.feed = fs; if (room.tab === "feed") renderRoom(); }));
    room.unsubs.push(api.watchGames(id, (gs) => { if (!room) return; room.games = gs; if (room.tab === "live") renderRoom(); }));
    api.updateMe(id, { stats: myStats() }).catch(() => {});
  }
  const myMember = () => room?.members.find((m) => m.uid === user?.uid);
  const isLeader = () => myMember()?.role === "leader";
  function renderRoom() {
    if (!room) return;
    const box = $("hqRoomView"); box.replaceChildren();
    const x = room.h || { name: "…", code: "" };
    box.append(h("div", { class: "turnbar" }, h("button", { class: "link back", text: t("azBack"), onclick: openHome }), h("span", { class: "prog", text: t("hqMembersN", room.members.length) })));
    box.append(h("div", { class: "card hqRoomHead" },
      h("div", { class: "hqRoomArt", "aria-hidden": "true" }, h("span", { class: "ic ic-mosque" })),
      h("h2", { text: x.name }), x.desc ? h("p", { class: "hint", text: x.desc }) : null,
      h("div", { class: "hqCodeRow" }, h("span", { class: "hint small", text: t("hqCodeLabel") }), h("b", { class: "hqCode big", text: x.code }),
        h("button", { class: "ic ic-open", text: t("hqShare"), onclick: () => share(x) }))));
    const tabs = [["board", "ic-list", "hqTabBoard"], ["rank", "ic-trophy", "hqTabRank"], ["live", "ic-bolt", "hqTabLive"], ["voice", "ic-mic", "hqTabVoice"], ["feed", "ic-heart", "hqTabFeed"]];
    const vOpen = !!room.vs?.room?.open;
    box.append(h("div", { class: "hqTabs", role: "tablist" }, tabs.map(([k, ic, lab]) => h("button", { role: "tab", class: `ic ${ic}${room.tab === k ? " on" : ""}`, "aria-selected": room.tab === k ? "true" : "false", onclick: () => { room.tab = k; renderRoom(); } },
      t(lab), k === "voice" && vOpen ? h("span", { class: "hqTabDot", "aria-label": t("vcOpenShort") }) : null))));
    const body = h("div", { class: "hqBody" }); box.append(body);
    ({ board: renderBoard, rank: renderRank, live: renderLiveList, voice: renderVoice, feed: renderFeed })[room.tab](body);
    const leader = isLeader();
    box.append(h("div", { class: "hqFoot" },
      h("button", { class: "dangerLink link ic ic-trash", text: t(x.ownerUid === user?.uid ? "hqDelete" : "hqLeave"), onclick: async () => {
        if (x.ownerUid === user?.uid) { if (!window.confirm(t("hqDeleteQ", x.name))) return; await api.deleteHalaqa(room.id).catch(() => {}); }
        else { if (!window.confirm(t("hqLeaveQ", x.name))) return; await api.leave(room.id).catch(() => {}); }
        store.set("hqMine", store.get("hqMine", []).filter((i) => i !== room.id)); openHome();
      } }),
      leader ? h("button", { class: "link ic ic-edit", text: t("hqRename"), onclick: () => renameSheet(x) }) : null));
  }
  async function share(x) {
    const text = t("hqShareText", x.name, x.code);
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(text); toast(t("hqCopied")); } catch { toast(x.code); }
  }
  function toast(msg) { const tEl = h("div", { class: "hqToast", role: "status", text: msg }); document.body.append(tEl); setTimeout(() => tEl.remove(), 2200); }

  const lastText = (ms) => { if (!ms) return t("hzNever"); const d = Math.round((Date.now() - ms) / 864e5); return t("hzDaysAgo", Math.max(0, d)); };
  function badges(st = {}) {
    const b = [];
    if ((st.streak || 0) >= 7) b.push(["🔥", t("bdStreak", st.streak)]);
    if ((st.mem || 0) >= 100) b.push(["📖", t("bdMem", st.mem)]);
    if ((st.wins || 0) >= 1) b.push(["🏆", t("bdWins", st.wins)]);
    if ((st.tasksDone || 0) >= 5) b.push(["✅", t("bdTasks", st.tasksDone)]);
    if ((st.points || 0) >= 1000) b.push(["⭐", t("bdPts", st.points)]);
    return b;
  }
  function renderBoard(body) {
    const mine = myMember();
    if (mine?.task) {
      const tk = mine.task, done = mine.taskDone?.at >= tk.at;
      body.append(h("div", { class: "panel hqTask" + (done ? " done" : "") },
        h("div", { class: "hqTaskHead" }, h("span", { class: "ic ic-target" }), h("b", { text: t("hqYourTask") }), done ? h("span", { class: "hqBadge ok", text: "✓" }) : null),
        h("p", { class: "hqTaskRef", text: refName(tk.s, tk.a1, tk.a2) }), tk.note ? h("p", { class: "hint", text: tk.note }) : null,
        h("p", { class: "hint small", text: t("hqTaskBy", tk.byName || "") }),
        h("div", { class: "hzNoteBtns" },
          h("button", { class: "primary ic ic-mic", text: t("hzPractise"), onclick: () => practice(tk.s, tk.a1, tk.a2) }),
          done ? null : h("button", { class: "ic ic-check", text: t("hqTaskDone"), onclick: async () => {
            await api.updateMe(room.id, { taskDone: { at: Date.now() } }).catch(() => {});
            addPoints(50, null, { task: true }); await api.post(room.id, { kind: "task", ref: [tk.s, tk.a1, tk.a2], name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {});
            celebrate(20);
          } }))));
    }
    const ms = room.members.slice().sort((a, b) => (a.role === b.role ? (a.name || "").localeCompare(b.name || "") : a.role === "leader" ? -1 : 1));
    const leader = isLeader();
    body.append(h("p", { class: "hint small", text: leader ? t("hqBoardLeadHint") : t("hqBoardHint") }));
    for (const m of ms) {
      const st = m.stats || {}, tk = m.task, done = tk && m.taskDone?.at >= tk.at;
      body.append(h("button", { class: "hqMember" + (m.uid === user?.uid ? " me" : ""), onclick: () => memberSheet(m) },
        h("span", { class: "hqAv", text: AVATARS[m.avatar ?? 0] }),
        h("span", { class: "hqMemTx" },
          h("span", { class: "hqMemName" }, h("b", { text: m.name || "?" }), m.role === "leader" ? h("span", { class: "hqBadge lead", text: t("hqLeader") }) : null),
          h("span", { class: "hqMemStats" },
            h("span", { text: t("hqMem", st.mem || 0) }), st.streak ? h("span", { text: `🔥 ${st.streak}` }) : null,
            st.open ? h("span", { class: "warn", text: t("hqOpen", st.open) }) : null, h("span", { class: "muted", text: lastText(st.lastActive) })),
          tk ? h("span", { class: "hqMemTask" + (done ? " ok" : "") }, (done ? "✓ " : "◦ ") + refName(tk.s, tk.a1, tk.a2)) : null,
          h("span", { class: "hqBar" }, h("span", { style: `width:${Math.min(100, ((st.mem || 0) / 6236) * 100 * 20)}%` }))),
        h("span", { class: "hqPts", text: String(st.points || 0) })));
    }
  }
  function renderRank(body) {
    room.rankAll = room.rankAll || false;
    body.append(h("div", { class: "seg hqSeg" },
      h("button", { class: room.rankAll ? "" : "on", text: t("hqWeek"), onclick: () => { room.rankAll = false; renderRoom(); } }),
      h("button", { class: room.rankAll ? "on" : "", text: t("hqAllTime"), onclick: () => { room.rankAll = true; renderRoom(); } })));
    const wk = weekKey();
    const pts = (m) => (room.rankAll ? m.stats?.points || 0 : m.stats?.weekKey === wk ? m.stats?.weekPts || 0 : 0);
    const ms = room.members.slice().sort((a, b) => pts(b) - pts(a));
    const pod = h("div", { class: "hqPodium" });
    [1, 0, 2].forEach((i) => { const m = ms[i]; if (!m) return; pod.append(h("div", { class: `hqPod p${i + 1}` }, h("span", { class: "hqAv big", text: AVATARS[m.avatar ?? 0] }), h("b", { text: m.name }), h("span", { class: "hqPodPts", text: t("gmPts", pts(m)) }), h("span", { class: "hqPodBlock", text: ["🥇", "🥈", "🥉"][i] }))); });
    body.append(pod);
    ms.forEach((m, i) => {
      const bs = badges(m.stats);
      body.append(h("div", { class: "hqRankRow" + (m.uid === user?.uid ? " me" : "") }, h("span", { class: "hqRankN", text: String(i + 1) }), h("span", { class: "hqAv", text: AVATARS[m.avatar ?? 0] }),
        h("span", { class: "hqMemTx" }, h("b", { text: m.name }), bs.length ? h("span", { class: "hqBadges" }, bs.map(([e, tip]) => h("span", { class: "hqBdg", title: tip, text: e }))) : null),
        h("span", { class: "hqPts", text: String(pts(m)) })));
    });
    body.append(h("p", { class: "hint small", text: t("hqPtsHow") }));
  }
  function renderFeed(body) {
    body.append(h("div", { class: "hqCheers" }, CHEERS.map((k) => h("button", { class: "hqCheer", text: t(k), onclick: async () => { await api.post(room.id, { kind: "cheer", key: k, name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {}); } }))));
    if (isLeader()) {
      const inp = h("input", { type: "text", maxlength: "200", placeholder: t("hqNotePh"), "aria-label": t("hqNotePh") });
      body.append(h("form", { class: "hqJoin", onsubmit: async (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ""; await api.post(room.id, { kind: "note", text: v, name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {}); } }, inp, h("button", { type: "submit", class: "primary", text: t("hqPost") })));
    }
    if (!room.feed.length) body.append(h("p", { class: "hint", text: t("hqFeedNone") }));
    for (const f of room.feed) {
      const mineOrLead = f.uid === user?.uid || isLeader();
      body.append(h("div", { class: "hqPost k-" + f.kind },
        h("span", { class: "hqAv", text: AVATARS[f.avatar ?? 0] }),
        h("span", { class: "hqPostTx" }, h("span", { text: feedText(f) }), h("small", { text: timeAgo(f.at) })),
        mineOrLead ? h("button", { class: "hqX ic ic-x", "aria-label": t("hzRemove"), onclick: () => api.deletePost(room.id, f.id).catch(() => {}) }) : null));
    }
  }
  function feedText(f) {
    const n = f.name || "?";
    switch (f.kind) {
      case "created": return t("fdCreated", n);
      case "joined": return t("fdJoined", n);
      case "recited": return t("fdRecited", n, refName(...(f.ref || [1, 1, 1])));
      case "task": return t("fdTask", n, refName(...(f.ref || [1, 1, 1])));
      case "won": return t("fdWon", n, t("gm_" + (f.game || "mix")));
      case "game": return t("fdGame", n, t("gm_" + (f.game || "mix")), f.score || 0);
      case "cheer": return `${n}: ${t(f.key) || ""}`;
      case "note": return `📣 ${n}: ${f.text || ""}`;
      case "voice": return t("fdVoice", n);
      default: return n;
    }
  }
  const timeAgo = (ms) => { const m = Math.round((Date.now() - (ms || 0)) / 6e4); return m < 1 ? t("hqNow") : m < 60 ? t("hqMinAgo", m) : m < 1440 ? t("hqHrAgo", Math.round(m / 60)) : t("hzDaysAgo", Math.round(m / 1440)); };

  // ---------- voice room ----------
  let wake = null;
  function voiceAwake(on) {
    if (on && !wake && navigator.wakeLock?.request) navigator.wakeLock.request("screen").then((w) => { if (room?.vs?.joined) wake = w; else w.release?.(); }).catch(() => {});
    if (!on && wake) { try { wake.release?.(); } catch {} wake = null; }
  }
  function renderVoice(body) {
    const v = room.voice, vs = room.vs || v.state, leader = isLeader();
    const art = h("div", { class: "vcArt", "aria-hidden": "true" }, h("span", { class: "vcRing r1" }), h("span", { class: "vcRing r2" }), h("span", { class: "vcMic ic ic-mic" }));
    if (!vs.room?.open) {
      body.append(h("div", { class: "card vcClosed" }, art, h("h3", { text: t("vcTitle") }),
        h("p", { class: "hint", text: leader ? t("vcClosedLead") : t("vcClosedHint") }),
        leader ? h("button", { class: "big primary ic ic-mic", text: t("vcOpen"), onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { await v.openRoom(profile.name); api.post(room.id, { kind: "voice", name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {}); }
          catch (err) { console.warn(err); toast(t("vcRulesOld")); e.currentTarget.disabled = false; }
        } }) : null));
      return;
    }
    const ps = vs.peers.slice().sort((a, b) => (a.uid === user.uid ? -1 : b.uid === user.uid ? 1 : (a.name || "").localeCompare(b.name || "")));
    const conn = Object.fromEntries(vs.conns.map((c) => [c.uid, c.state]));
    body.append(h("div", { class: "panel vcHead" }, h("span", { class: "hqLiveDot" }),
      h("div", { class: "hqCardTx" }, h("b", { text: t("vcIsOpen") }), h("small", { text: t("vcOpenBy", vs.room.byName || "", ps.length) }))));
    const grid = h("div", { class: "vcGrid" });
    if (!ps.length) grid.append(h("p", { class: "hint vcEmpty", text: t("vcNoOne") }));
    for (const p of ps) {
      const self = p.uid === user.uid, forcedP = !!vs.room.muted?.[p.uid];
      const waiting = vs.joined && !self && conn[p.uid] !== "connected";
      grid.append(h("button", { class: `vcTile${self ? " me" : ""}${p.muted ? " muted" : ""}`, "data-vuid": p.uid, disabled: !leader || self ? true : null, onclick: () => voiceSheet(p) },
        h("span", { class: "vcAv" }, AVATARS[p.avatar ?? 0], p.hand ? h("span", { class: "vcHand", text: "✋" }) : null,
          h("span", { class: "vcState " + (forcedP ? "lock" : p.muted ? "off" : "on"), text: forcedP ? "🔒" : p.muted ? "🔇" : "🎙️" })),
        h("b", { text: self ? t("vcYou") : p.name }),
        h("small", { text: waiting ? t("vcConnecting") : p.hand ? t("vcHandUp") : "" })));
    }
    body.append(grid);
    if (!vs.joined) {
      body.append(h("button", { class: "big primary ic ic-headphones vcJoin", text: t("vcJoin"), onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { await v.join(); } catch (err) { console.warn(err); toast(/NotAllowed|Permission/i.test(err?.name || err?.message || "") ? t("vcMicDenied") : t("vcRulesOld")); e.currentTarget.disabled = false; }
      } }), h("p", { class: "hint small center", text: t("vcJoinHint") }));
    } else {
      body.append(h("div", { class: "vcBar" },
        h("button", { class: `vcBtn mic ic ${vs.muted ? "ic-micoff" : "ic-mic"}${vs.muted ? "" : " live"}`, disabled: vs.muted && vs.forced ? true : null, onclick: () => v.setMuted(!vs.muted) }, vs.muted ? t("vcTapSpeak") : t("vcMute")),
        h("button", { class: "vcBtn ic ic-hand" + (vs.hand ? " on" : ""), onclick: () => v.raiseHand() }, vs.hand ? t("vcHandDown") : t("vcHand")),
        h("button", { class: "vcBtn leave ic ic-x", onclick: () => v.leave() }, t("vcLeave"))));
      if (vs.forced) body.append(h("p", { class: "hint small center warn", text: t("vcForced") }));
    }
    if (leader) body.append(h("div", { class: "hqFoot" },
      h("button", { class: "link ic ic-micoff", text: t("vcMuteAll"), onclick: () => v.muteAll().catch(() => toast(t("hqFail"))) }),
      h("button", { class: "link dangerLink ic ic-x", text: t("vcClose"), onclick: async () => { if (!window.confirm(t("vcCloseQ"))) return; await v.leave(); await v.closeRoom().catch(() => toast(t("hqFail"))); } })));
  }
  function voiceSheet(p) {
    const v = room.voice, forcedP = !!room.vs?.room?.muted?.[p.uid];
    openSheet(p.name, [
      h("div", { class: "hqSheetWho" }, h("span", { class: "hqAv big", text: AVATARS[p.avatar ?? 0] }), h("div", {}, h("b", { text: p.name }), h("small", { text: p.hand ? t("vcHandUp") : p.muted ? t("vcIsMuted") : t("vcIsTalking") }))),
      h("button", { class: "big primary ic " + (forcedP ? "ic-mic" : "ic-micoff"), text: forcedP ? t("vcAllowUser") : t("vcMuteUser"), onclick: async () => { await v.muteUser(p.uid, !forcedP).catch(() => toast(t("hqFail"))); closeSheet(); } }),
      h("button", { class: "dangerLink ic ic-x", text: t("vcRemoveUser"), onclick: async () => { await v.removeUser(p.uid).catch(() => toast(t("hqFail"))); closeSheet(); } }),
    ]);
  }

  // ---------- sheets (member actions, set task, rename) ----------
  function openSheet(title, kids) {
    $("hqSheetTitle").textContent = title; $("hqSheetBody").replaceChildren(...kids);
    $("hqSheet").classList.remove("hidden"); document.body.classList.add("pkOpen");
  }
  function closeSheet() { $("hqSheet")?.classList.add("hidden"); document.body.classList.remove("pkOpen"); }
  function memberSheet(m) {
    const leader = isLeader(), self = m.uid === user?.uid, st = m.stats || {};
    const bs = badges(st);
    const kids = [
      h("div", { class: "hqSheetWho" }, h("span", { class: "hqAv big", text: AVATARS[m.avatar ?? 0] }), h("div", {}, h("b", { text: m.name }), h("small", { text: m.role === "leader" ? t("hqLeader") : t("hqStudent") }))),
      h("div", { class: "hqStatGrid" },
        h("div", {}, h("b", { text: String(st.mem || 0) }), h("small", { text: t("hqStatMem") })),
        h("div", {}, h("b", { text: String(st.streak || 0) }), h("small", { text: t("hqStatStreak") })),
        h("div", {}, h("b", { text: String(st.points || 0) }), h("small", { text: t("hqStatPts") })),
        h("div", {}, h("b", { text: String(st.open || 0) }), h("small", { text: t("hqStatOpen") }))),
      bs.length ? h("div", { class: "hqBadges big" }, bs.map(([e, tip]) => h("span", { class: "hqBdg" }, e, " ", tip))) : null,
    ];
    if (leader) {
      kids.push(h("h4", { class: "hqSub", text: t("hqSetTask") }));
      const sel = h("select", { "aria-label": t("surah") }, getSurahs().map((_, i) => h("option", { value: i + 1, text: `${i + 1}. ${surahName(i + 1)}` })));
      const tk = m.task || { s: 78, a1: 1, a2: 5 }; sel.value = tk.s;
      const a1 = h("input", { type: "number", min: "1", value: tk.a1, inputmode: "numeric", "aria-label": t("from") });
      const a2 = h("input", { type: "number", min: "1", value: tk.a2, inputmode: "numeric", "aria-label": t("to") });
      const fix = () => { const c = getSurahs()[sel.value - 1].c; a1.max = a2.max = c; a1.value = Math.min(c, Math.max(1, +a1.value || 1)); a2.value = Math.min(c, Math.max(+a1.value, +a2.value || 1)); };
      sel.addEventListener("change", () => { a1.value = 1; a2.value = Math.min(5, getSurahs()[sel.value - 1].c); fix(); });
      const note = h("input", { type: "text", maxlength: "120", value: m.task?.note || "", placeholder: t("hqTaskNotePh"), "aria-label": t("hqTaskNotePh") });
      kids.push(sel, h("div", { class: "row" }, h("div", {}, h("label", { text: t("from") }), a1), h("div", {}, h("label", { text: t("to") }), a2)), note,
        h("button", { class: "big primary ic ic-target", text: t("hqGiveTask"), onclick: async () => {
          fix(); await api.updateMember(room.id, m.uid, { task: { s: +sel.value, a1: +a1.value, a2: +a2.value, note: note.value.trim(), by: user.uid, byName: profile.name, at: Date.now() } }).catch(() => toast(t("hqFail")));
          closeSheet(); toast(t("hqTaskSent", m.name));
        } }));
      if (!self) kids.push(h("div", { class: "hzNoteBtns" },
        h("button", { class: "ic ic-shield", text: t(m.role === "leader" ? "hqMakeStudent" : "hqMakeLeader"), onclick: async () => { await api.updateMember(room.id, m.uid, { role: m.role === "leader" ? "student" : "leader" }).catch(() => toast(t("hqFail"))); closeSheet(); } }),
        m.uid !== room.h?.ownerUid ? h("button", { class: "dangerLink ic ic-trash", text: t("hqRemove"), onclick: async () => { if (!window.confirm(t("hqRemoveQ", m.name))) return; await api.removeMember(room.id, m.uid).catch(() => toast(t("hqFail"))); closeSheet(); } }) : null));
    }
    openSheet(m.name, kids);
  }
  function renameSheet(x) {
    const n = h("input", { type: "text", maxlength: "60", value: x.name, "aria-label": t("hqHalaqaName") });
    const d = h("input", { type: "text", maxlength: "120", value: x.desc || "", "aria-label": t("hqDesc") });
    openSheet(t("hqRename"), [h("label", { text: t("hqHalaqaName") }), n, h("label", { text: t("hqDesc") }), d,
      h("button", { class: "big primary ic ic-check", text: t("hqSave"), onclick: async () => { if (!n.value.trim()) return; await api.renameHalaqa(x.id, n.value.trim(), d.value.trim()).catch(() => toast(t("hqFail"))); closeSheet(); } })]);
  }

  // ---------- live rounds ----------
  const activeGames = () => room.games.filter((g) => g.state !== "end" && Date.now() - (g.createdAt || 0) < 3 * 3600e3);
  function renderLiveList(body) {
    body.append(h("p", { class: "hint", text: t("hqLiveIntro") }));
    const act = activeGames();
    for (const g of act) body.append(h("div", { class: "panel hqLiveCard lv" + (g.state === "lobby" ? " lobby" : "") },
      h("span", { class: "hqLiveDot" }), h("div", { class: "hqCardTx" }, h("b", { text: t("hqLiveBy", g.hostName || "?", t("gm_" + g.kind)) }), h("small", { text: g.state === "lobby" ? t("hqLobbyOpen") : t("hqLiveOn") })),
      h("button", { class: "primary ic ic-play", text: g.hostUid === user?.uid ? t("hqOpenRound") : t("hqJoinRound"), onclick: () => openLive(room.id, g.id) })));
    const kinds = [["mix", "ic-sparkle", "g4"], ["surah", "ic-book", "g1"], ["next", "ic-next", "g2"], ["finish", "ic-layers", "g3"]];
    const pref = { kind: "mix", n: 10, secs: 20, ...store.get("hqLivePref", {}) };
    const savePref = () => store.set("hqLivePref", pref);
    const kindBox = h("div", { class: "lvKinds", role: "radiogroup", "aria-label": t("hqLvKind") });
    const drawKinds = () => kindBox.replaceChildren(...kinds.map(([k, ic, cls]) => h("button", { type: "button", role: "radio", "aria-checked": pref.kind === k ? "true" : "false", class: `lvKind ${cls}${pref.kind === k ? " on" : ""}`, onclick: () => { pref.kind = k; savePref(); drawKinds(); } },
      h("span", { class: `lvKindIc ic ${ic}` }), h("b", { text: t("gm_" + k) }), h("small", { text: t("gm_" + k + "S") }), pref.kind === k ? h("span", { class: "lvTick", "aria-hidden": "true", text: "✓" }) : null)));
    drawKinds();
    const sc = h("select", { "aria-label": t("gmScope") }, h("option", { value: "all", text: t("simAll") }),
      h("optgroup", { label: t("simJuzs") }, Array.from({ length: 30 }, (_, i) => h("option", { value: "j" + (i + 1), text: t("simJuz", i + 1) }))),
      h("optgroup", { label: t("simSurahs") }, getSurahs().map((_, i) => h("option", { value: "s" + (i + 1), text: `${i + 1}. ${surahName(i + 1)}` }))));
    sc.value = store.get("hqLiveScope", "j30");
    sc.addEventListener("change", () => store.set("hqLiveScope", sc.value));
    const chips = (key, vals, fmt) => { const box = h("div", { class: "lvChips", role: "radiogroup" }); const draw = () => box.replaceChildren(...vals.map((v) => h("button", { type: "button", role: "radio", "aria-checked": pref[key] === v ? "true" : "false", class: "lvChip" + (pref[key] === v ? " on" : ""), text: fmt(v), onclick: () => { pref[key] = v; savePref(); draw(); } }))); draw(); return box; };
    const form = h("div", { class: "card lvForm" },
      h("div", { class: "lvHead" }, h("span", { class: "lvHeadIc ic ic-bolt" }), h("div", {}, h("h3", { text: t("hqNewRound") }), h("p", { class: "hint small", text: t("hqLvSub") }))),
      h("p", { class: "lvLabel", text: t("hqLvKind") }), kindBox,
      h("p", { class: "lvLabel", text: t("gmScope") }), sc,
      h("div", { class: "lvRow" },
        h("div", {}, h("p", { class: "lvLabel", text: t("hqLvN") }), chips("n", [5, 10, 15], (v) => String(v))),
        h("div", {}, h("p", { class: "lvLabel", text: t("hqLvSecs") }), chips("secs", [10, 20, 30], (v) => t("hqLvSec", v)))),
      h("button", { class: "big primary ic ic-bolt", text: t("hqStartRound"), onclick: async (e) => {
        const qs = makeQuestions(pref.kind, sc.value, pref.n, getQuran(), getSurahs());
        if (!qs.length) { toast(t("gmTooSmall")); return; }
        e.currentTarget.disabled = true;
        try { const gid = await api.createGame(room.id, { kind: pref.kind, scope: sc.value, secs: pref.secs, state: "lobby", qi: -1, qs, hostName: profile.name, scores: {} }); openLive(room.id, gid); }
        catch (err) { console.warn(err); toast(t("hqFail")); e.currentTarget.disabled = false; }
      } }));
    body.append(form);
    attachPicker(sc);
  }
  function stopLive() { clearInterval(liveTimer); liveTimer = null; if (live) { live.unsubs.forEach((u) => u?.()); live = null; } }
  function openLive(hid, gid) {
    const back = room ? { id: room.id } : null;
    leaveRoom(); stopLive();
    live = { hid, gid, game: null, answers: [], unsubs: [], back, my: {} };
    view("hqLiveView"); renderLive();
    live.unsubs.push(api.watchGame(hid, gid, (g) => { if (!live) return; const prev = live.game; live.game = g; onGameChange(prev, g); }));
    live.unsubs.push(api.watchAnswers(hid, gid, (as) => { if (!live) return; live.answers = as; if (live.game?.hostUid === user?.uid) hostCheck(); renderLive(); }));
    api.answer(hid, gid, -1, { name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {}); // join the lobby
  }
  function onGameChange(prev, g) {
    if (!g) { renderLive(); return; }
    if (g.state === "q" && (!prev || prev.qi !== g.qi || prev.state !== "q")) { live.shownAt = Date.now(); live.my.choice = undefined; }
    if (g.state === "end" && prev?.state !== "end") {
      const mine = g.scores?.[user.uid];
      if (mine && !live.my.paid) { live.my.paid = true; const win = winnerOf(g)?.uid === user.uid; addPoints(Math.round((mine.pts || 0) / 10), win ? { kind: "won", game: g.kind } : null, { win }); if (win) celebrate(40); }
    }
    renderLive();
  }
  const players = () => live.answers.filter((a) => a.qi === -1);
  const winnerOf = (g) => Object.entries(g.scores || {}).map(([uid, s]) => ({ uid, ...s })).sort((a, b) => b.pts - a.pts)[0];
  // The host's phone moves the round on: when everyone has answered or the time is up.
  function hostCheck() {
    const g = live.game; if (!g || g.state !== "q") return;
    const n = players().length, got = live.answers.filter((a) => a.qi === g.qi).length;
    if (got >= n || Date.now() - (g.qAt || 0) > qTime(g) + 1500) reveal();
  }
  async function reveal() {
    const g = live.game; if (live.revealing === g.qi) return; live.revealing = g.qi;
    const q = g.qs[g.qi]; const scores = { ...(g.scores || {}) };
    for (const p of players()) if (!scores[p.uid]) scores[p.uid] = { name: p.name, avatar: p.avatar ?? 0, pts: 0, right: 0, streak: 0 };
    for (const a of live.answers.filter((x) => x.qi === g.qi)) {
      const s = scores[a.uid] || (scores[a.uid] = { name: a.name, avatar: a.avatar ?? 0, pts: 0, right: 0, streak: 0 });
      const right = a.choice === q.answer; s.streak = right ? (s.streak || 0) + 1 : 0;
      s.pts += pointsFor(right, qTime(g) - (a.ms ?? qTime(g)), qTime(g), s.streak); if (right) s.right++;
    }
    await api.updateGame(live.hid, live.gid, { state: "reveal", scores }).catch(() => {});
    setTimeout(async () => {
      if (!live || live.game?.qi !== g.qi) return;
      const next = g.qi + 1;
      if (next >= g.qs.length) { await api.updateGame(live.hid, live.gid, { state: "end" }).catch(() => {}); const w = winnerOf({ scores }); if (w) api.post(live.hid, { kind: "won", game: g.kind, name: w.name, avatar: w.avatar ?? 0 }).catch(() => {}); }
      else await api.updateGame(live.hid, live.gid, { state: "q", qi: next, qAt: Date.now() }).catch(() => {});
    }, 3200);
  }
  function renderLive() {
    const box = $("hqLiveView"); if (!live) return; box.replaceChildren();
    const g = live.game, host = g?.hostUid === user?.uid;
    box.append(h("div", { class: "turnbar" }, h("button", { class: "link back", text: t("hqLeaveRound"), onclick: () => { const b = live?.hid; stopLive(); b ? openRoom(b, "live") : openHome(); } }),
      h("span", { class: "prog", text: g && g.state !== "lobby" && g.state !== "end" ? t("hzOf", g.qi + 1, g.qs.length) : "" })));
    if (!g) { box.append(h("p", { class: "hint", text: t("hqLoading") })); return; }
    const ps = players();
    clearInterval(liveTimer); liveTimer = null;
    if (g.state === "lobby") {
      box.append(h("div", { class: "card hqLobby" }, h("span", { class: "hqLiveDot big" }), h("h2", { text: t("gm_" + g.kind) }), h("p", { class: "hint", text: host ? t("hqLobbyHost") : t("hqLobbyWait", g.hostName || "") }),
        h("div", { class: "hqLobbyPl" }, ps.map((p) => h("span", { class: "gmChip" }, `${AVATARS[p.avatar ?? 0]} ${p.name}`))),
        host ? h("button", { class: "big primary ic ic-play", text: t("hqGo", ps.length), disabled: ps.length < 1 ? true : null, onclick: () => api.updateGame(live.hid, live.gid, { state: "q", qi: 0, qAt: Date.now() }) }) : null,
        host ? h("button", { class: "link dangerLink", text: t("hqCancelRound"), onclick: async () => { await api.deleteGame(live.hid, live.gid).catch(() => {}); const b = live.hid; stopLive(); openRoom(b, "live"); } }) : null));
      return;
    }
    if (g.state === "end") {
      const rank = Object.entries(g.scores || {}).map(([uid, s]) => ({ uid, ...s })).sort((a, b) => b.pts - a.pts);
      box.append(h("div", { class: "card gmDone" }, h("div", { class: "gmTrophy", "aria-hidden": "true", text: "🏆" }), h("h2", { text: rank[0] ? t("gmWinner", rank[0].name) : t("gmDoneSolo") }),
        h("ol", { class: "gmRank" }, rank.map((p, i) => h("li", { class: "gmRankRow" + (i === 0 ? " win" : "") + (p.uid === user?.uid ? " me" : "") }, h("span", { class: "gmMedal", text: ["🥇", "🥈", "🥉"][i] || String(i + 1) }), h("span", { class: "gmAv", text: AVATARS[p.avatar ?? 0] }), h("b", { text: p.name }), h("span", { class: "gmRankPts", text: t("gmPts", p.pts) })))),
        h("button", { class: "big primary", text: t("hqBackHalaqa"), onclick: () => { const b = live.hid; stopLive(); openRoom(b, "live"); } })));
      return;
    }
    const q = g.qs[g.qi]; const mine = live.answers.find((a) => a.uid === user?.uid && a.qi === g.qi);
    const chosen = mine ? mine.choice : live.my.choice;
    const reveal_ = g.state === "reveal";
    const got = live.answers.filter((a) => a.qi === g.qi).length;
    const timerBar = h("div", {});
    box.append(h("div", { class: "gmHud" }, h("span", { text: reveal_ ? t("hqResults") : t("hqAnswered", got, ps.length) }), h("span", { class: "gmScore", text: t("gmPts", g.scores?.[user.uid]?.pts || 0) })),
      h("div", { class: "bar gmTimer" }, timerBar),
      h("article", { class: "card gmQ" }, h("p", { class: "gmAsk" + (reveal_ ? (chosen === q.answer ? " good" : " bad") : ""), text: reveal_ ? (chosen === q.answer ? t("gmRightShort") : t("gmWrong", `${surahName(q.s)} ${q.a}`)) : t("gmAsk_" + q.kind) }),
        h("p", { class: "ayah", lang: "ar", dir: "rtl", text: q.prompt })));
    const cbox = h("div", { class: "gmChoices" });
    q.choices.forEach((c, i) => cbox.append(h("button", { class: "gmChoice" + (c.s ? " sur" : "") + (reveal_ && i === q.answer ? " ok" : "") + (reveal_ && i === chosen && i !== q.answer ? " bad" : "") + (!reveal_ && i === chosen ? " picked" : ""),
      disabled: chosen !== undefined || reveal_ ? true : null,
      onclick: async () => { live.my.choice = i; renderLive(); await api.answer(live.hid, live.gid, g.qi, { choice: i, ms: Date.now() - (live.shownAt || Date.now()), name: profile.name, avatar: profile.avatar ?? 0 }).catch(() => {}); } },
      c.s ? [ar(c.ar, "gmChAr"), h("small", { text: surahName(c.s) })] : ar(c.text))));
    box.append(cbox);
    if (reveal_) {
      const top = Object.values(g.scores || {}).sort((a, b) => b.pts - a.pts).slice(0, 5);
      box.append(h("div", { class: "panel hqMiniRank" }, top.map((p, i) => h("div", { class: "hqRankRow" }, h("span", { class: "hqRankN", text: String(i + 1) }), h("span", { class: "hqAv", text: AVATARS[p.avatar ?? 0] }), h("b", { text: p.name }), h("span", { class: "hqPts", text: String(p.pts) })))));
    } else {
      const tick = () => {
        const left = qTime(g) - (Date.now() - (live?.shownAt || Date.now()));
        timerBar.style.width = Math.max(0, (left / qTime(g)) * 100) + "%"; timerBar.className = left < 5000 ? "low" : "";
        if (left <= 0) for (const b of cbox.children) b.disabled = true;
        if (host) hostCheck();
      };
      tick(); liveTimer = setInterval(tick, 250);
    }
  }

  // ---------- live updates after sleep or a network drop ----------
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
    if (api && hiddenAt && Date.now() - hiddenAt > 3000 && !$("halaqa").classList.contains("hidden")) api.reconnect?.();
  });
  window.addEventListener?.("online", () => { if (api) api.reconnect?.(); });

  // ---------- wiring ----------
  $("hqSheetBg").addEventListener("click", closeSheet); $("hqSheetClose").addEventListener("click", closeSheet);

  return {
    open: openHome,
    close() { games.stop(); leaveRoom(); stopLive(); closeSheet(); },
    refresh() {
      if ($("halaqa").classList.contains("hidden")) return;
      games.refresh();
      if (!$("hqHome").classList.contains("hidden")) renderGroups();
      else if (room) renderRoom(); else if (live) renderLive();
    },
    // After a Quran practice: points, and a note in each halaqa's activity.
    onSession(s) { addPoints(20 + Math.min(30, (s.to - s.from + 1) * 2), { kind: "recited", ref: [s.surah, s.from, s.to] }); },
    _test: { get api() { return api; }, get room() { return room; }, get live() { return live; }, games, addPoints, myStats, openRoom },
  };
}
