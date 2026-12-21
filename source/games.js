// Card games for one phone: alone, or passed around a halaqa circle.
// Which surah? / Next ayah / Finish the ayah / Memory cards. No account needed.
import { celebrate, pop, h, ar, AVATARS } from "./ui.js";
import { makeQuestions, memoryPairs, pointsFor, shuffle } from "./quizgen.js";

export const GAMES = [
  { id: "surah", icon: "ic-book", cls: "g1" },
  { id: "next", icon: "ic-next", cls: "g2" },
  { id: "finish", icon: "ic-sparkle", cls: "g3" },
  { id: "memory", icon: "ic-layers", cls: "g4" },
];
const Q_TIME = 20000, PER_PLAYER = 5, SOLO_N = 10;

export function initGames({ $, t, store, show, getQuran, getSurahs, surahName, refreshPicker = () => {}, onDone = () => {}, home }) {
  const views = ["hqHome", "gmSetupView", "gmPlayView", "gmTurnView", "gmMemView", "gmDoneView", "hqRoomView", "hqLiveView"];
  const view = (id) => { stop(); for (const v of views) $(v)?.classList.toggle("hidden", v !== id); show("halaqa"); window.scrollTo?.(0, 0); };
  let G = null; // the game being played
  let timer = null;

  const cfg = () => ({ scope: "j30", mode: "solo", players: [], ...store.get("gmCfg", {}) });
  const label = (s) => `${surahName(s)}`;

  // ---------- setup ----------
  function fillScope() {
    const sel = $("gmScope"); const cur = cfg().scope; sel.replaceChildren();
    const add = (p, v, text) => p.append(h("option", { value: v, text }));
    add(sel, "all", t("simAll"));
    const gj = h("optgroup", { label: t("simJuzs") }); for (let j = 1; j <= 30; j++) add(gj, "j" + j, t("simJuz", j));
    const gs = h("optgroup", { label: t("simSurahs") }); getSurahs().forEach((_, i) => add(gs, "s" + (i + 1), `${i + 1}. ${surahName(i + 1)}`));
    sel.append(gj, gs); sel.value = cur; refreshPicker();
  }
  function openSetup(kind) {
    view("gmSetupView"); G = { kind };
    const g = GAMES.find((x) => x.id === kind);
    $("gmSetupIcon").className = `gmBig ${g.cls} ic ${g.icon}`;
    $("gmSetupTitle").textContent = t("gm_" + kind); $("gmSetupDesc").textContent = t("gm_" + kind + "D");
    fillScope();
    const c = cfg(); $(c.mode === "pass" ? "gmPass" : "gmSolo").checked = true;
    renderPlayers(); renderBest();
  }
  function renderPlayers() {
    const c = cfg(); const pass = $("gmPass").checked;
    $("gmPlayers").classList.toggle("hidden", !pass);
    if (!pass) return;
    let ps = c.players.length >= 2 ? c.players : [t("gmPlayerN", 1), t("gmPlayerN", 2)];
    const box = $("gmPlayerList"); box.replaceChildren();
    ps.forEach((name, i) => box.append(h("div", { class: "gmPlayerRow" },
      h("span", { class: "gmAv", text: AVATARS[i % AVATARS.length] }),
      h("input", { type: "text", maxlength: "20", value: name, "aria-label": t("gmPlayerN", i + 1), oninput: (e) => { ps[i] = e.target.value; save({ players: ps }); } }),
      ps.length > 2 ? h("button", { class: "gmRm ic ic-x", "aria-label": t("hzRemove"), onclick: () => { ps.splice(i, 1); save({ players: ps }); renderPlayers(); } }) : null)));
    $("gmAddPlayer").classList.toggle("hidden", ps.length >= 6);
    save({ players: ps });
  }
  const save = (patch) => store.set("gmCfg", { ...cfg(), ...patch });
  function renderBest() {
    const b = store.get("gmBest", {})[`${G.kind}:${$("gmScope").value}`];
    $("gmBest").textContent = b ? t("gmBest", b) : "";
  }

  function start() {
    const c = cfg(), pass = $("gmPass").checked;
    const players = (pass ? c.players.map((n, i) => (n || "").trim() || t("gmPlayerN", i + 1)) : [t("gmYou")]).map((name, i) => ({ name, av: AVATARS[i % AVATARS.length], score: 0, right: 0, streak: 0 }));
    const Q = getQuran(), SU = getSurahs(), scope = $("gmScope").value;
    G = { kind: G.kind, scope, pass, players, p: 0 };
    if (G.kind === "memory") return startMemory();
    const n = pass ? PER_PLAYER * players.length : SOLO_N;
    G.qs = makeQuestions(G.kind, scope, n, Q, SU);
    if (!G.qs.length) { $("gmBest").textContent = t("gmTooSmall"); return; }
    G.i = 0;
    if (pass) turnScreen(); else ask();
  }

  // ---------- question games ----------
  function turnScreen() {
    view("gmTurnView");
    const pl = G.players[G.p];
    $("gmTurnAv").textContent = pl.av; $("gmTurnName").textContent = t("gmPassTo", pl.name);
    pop($("gmTurnAv"), "pop");
  }
  function ask() {
    view("gmPlayView");
    const q = G.qs[G.i], pl = G.players[G.p];
    $("gmProg").textContent = t("hzOf", G.i + 1, G.qs.length);
    $("gmWho").textContent = G.pass ? `${pl.av} ${pl.name}` : "";
    $("gmScore").textContent = t("gmPts", pl.score);
    $("gmAsk").textContent = t("gmAsk_" + q.kind);
    $("gmPrompt").textContent = q.prompt;
    const box = $("gmChoices"); box.replaceChildren();
    q.choices.forEach((c, i) => box.append(h("button", { class: "gmChoice" + (c.s ? " sur" : ""), onclick: () => answer(i) },
      c.s ? [ar(c.ar, "gmChAr"), h("small", { text: label(c.s) })] : ar(c.text))));
    pop($("gmQCard"), "pop");
    G.t0 = Date.now(); const bar = $("gmTimer"); bar.style.width = "100%"; bar.className = "";
    clearInterval(timer);
    timer = setInterval(() => {
      const left = Q_TIME - (Date.now() - G.t0);
      bar.style.width = Math.max(0, (left / Q_TIME) * 100) + "%"; bar.className = left < 5000 ? "low" : "";
      if (left <= 0) answer(-1);
    }, 100);
  }
  function answer(i) {
    if (G.locked) return; G.locked = true; clearInterval(timer);
    const q = G.qs[G.i], pl = G.players[G.p], right = i === q.answer;
    pl.streak = right ? pl.streak + 1 : 0; if (right) pl.right++;
    const pts = pointsFor(right, Q_TIME - (Date.now() - G.t0), Q_TIME, pl.streak);
    pl.score += pts;
    const btns = [...$("gmChoices").children];
    btns.forEach((b, k) => { b.disabled = true; if (k === q.answer) b.classList.add("ok"); else if (k === i) b.classList.add("bad"); });
    $("gmScore").textContent = t("gmPts", pl.score);
    if (right) { pop($("gmScore"), "pop"); if (pl.streak >= 3) $("gmWho").textContent = (G.pass ? `${pl.av} ${pl.name} · ` : "") + t("gmStreak", pl.streak); }
    $("gmAsk").textContent = right ? t("gmRight", pts) : i < 0 ? t("gmTimeUp", q.s ? `${surahName(q.s)} ${q.a}` : "") : t("gmWrong", `${surahName(q.s)} ${q.a}`);
    $("gmAsk").className = "gmAsk " + (right ? "good" : "bad");
    setTimeout(() => {
      G.locked = false; $("gmAsk").className = "gmAsk";
      G.i++;
      if (G.i >= G.qs.length) return finish();
      if (G.pass && G.i % PER_PLAYER === 0) { G.p = (G.p + 1) % G.players.length; return turnScreen(); }
      ask();
    }, right ? 1000 : 1700);
  }

  // ---------- memory cards ----------
  function startMemory() {
    const pairs = memoryPairs(G.scope, getQuran(), getSurahs());
    if (pairs.length < 3) { $("gmBest").textContent = t("gmTooSmall"); return; }
    const cards = shuffle(pairs.flatMap((p) => [{ pid: p.id, side: "a", ...p.a }, { pid: p.id, side: "b", ...p.b }]));
    G.mem = { cards, open: [], found: 0, moves: 0, total: pairs.length, t0: Date.now() };
    view("gmMemView"); renderMem();
  }
  function cardFace(c) {
    if (c.ar) return [ar(c.ar, "mcAr"), h("small", { text: label(c.label) })];
    if (c.num) return [h("b", { class: "mcNum", text: String(c.num) }), h("small", { text: t("hzAyahN", c.num) })];
    return ar(c.text, "mcTxt");
  }
  function renderMem() {
    const m = G.mem, pl = G.players[G.p];
    $("gmMemInfo").textContent = G.pass ? `${pl.av} ${t("gmTurnOf", pl.name)}` : t("gmMoves", m.moves, m.found, m.total);
    $("gmMemScores").replaceChildren(...(G.pass ? G.players.map((p, i) => h("span", { class: "gmChip" + (i === G.p ? " on" : "") }, `${p.av} ${p.name} · ${p.right}`)) : []));
    const grid = $("gmMemGrid"); grid.replaceChildren();
    m.cards.forEach((c, i) => {
      const up = c.done || m.open.includes(i);
      grid.append(h("button", { class: `mcard${up ? " up" : ""}${c.done ? " done" : ""}`, "aria-label": up ? "" : t("gmCard"), onclick: () => flip(i) },
        h("span", { class: "mcIn" }, h("span", { class: "mcBack" }), h("span", { class: "mcFront" }, up ? cardFace(c) : null))));
    });
  }
  function flip(i) {
    const m = G.mem; const c = m.cards[i];
    if (m.lock || c.done || m.open.includes(i)) return;
    m.open.push(i); renderMem();
    if (m.open.length < 2) return;
    m.moves++; m.lock = true;
    const [x, y] = m.open.map((k) => m.cards[k]);
    const match = x.pid === y.pid;
    setTimeout(() => {
      if (match) { x.done = y.done = true; m.found++; G.players[G.p].right++; G.players[G.p].score += 50; }
      else if (G.pass) G.p = (G.p + 1) % G.players.length;
      m.open = []; m.lock = false; renderMem();
      if (match) pop($("gmMemGrid"), "glow2");
      if (m.found === m.total) {
        if (!G.pass) { const pl = G.players[0]; pl.score = Math.max(60, 400 - m.moves * 15 + Math.max(0, 60 - Math.round((Date.now() - m.t0) / 1000)) * 2); }
        setTimeout(finish, 500);
      }
    }, match ? 450 : 950);
  }

  // ---------- results ----------
  function finish() {
    stop(); view("gmDoneView");
    const ranked = G.players.slice().sort((a, b) => b.score - a.score);
    const me = G.players[0];
    if (!G.pass) {
      const key = `${G.kind}:${G.scope}`; const best = store.get("gmBest", {});
      const isBest = !best[key] || me.score > best[key];
      if (isBest) { best[key] = me.score; store.set("gmBest", best); }
      $("gmDoneTitle").textContent = isBest ? t("gmNewBest") : t("gmDoneSolo");
      $("gmDoneText").textContent = G.kind === "memory" ? t("gmDoneMem", me.score, G.mem.moves) : t("gmDoneQ", me.score, me.right, G.qs.length);
    } else {
      $("gmDoneTitle").textContent = t("gmWinner", ranked[0].name);
      $("gmDoneText").textContent = t("gmDonePass");
    }
    const medals = ["🥇", "🥈", "🥉"];
    $("gmRank").replaceChildren(...(G.pass ? ranked.map((p, i) => h("li", { class: "gmRankRow" + (i === 0 ? " win" : "") },
      h("span", { class: "gmMedal", text: medals[i] || String(i + 1) }), h("span", { class: "gmAv", text: p.av }), h("b", { text: p.name }), h("span", { class: "gmRankPts", text: t("gmPts", p.score) }))) : []));
    $("gmRank").classList.toggle("hidden", !G.pass);
    celebrate(G.pass || me.score > 0 ? 30 : 10);
    onDone({ kind: G.kind, scope: G.scope, pass: G.pass, score: me.score, right: me.right, winner: ranked[0].name });
  }
  function stop() { clearInterval(timer); timer = null; if (G) G.locked = false; }

  // ---------- wiring ----------
  for (const g of GAMES) $("gmOpen_" + g.id).addEventListener("click", () => openSetup(g.id));
  $("gmScope").addEventListener("change", () => { save({ scope: $("gmScope").value }); renderBest(); });
  for (const id of ["gmSolo", "gmPass"]) $(id).addEventListener("change", () => { save({ mode: $("gmPass").checked ? "pass" : "solo" }); renderPlayers(); });
  $("gmAddPlayer").addEventListener("click", () => { const ps = cfg().players; if (ps.length < 6) { ps.push(t("gmPlayerN", ps.length + 1)); save({ players: ps }); renderPlayers(); } });
  $("gmStart").addEventListener("click", start);
  $("gmReady").addEventListener("click", ask);
  for (const id of ["gmBack1", "gmQuit", "gmMemQuit", "gmHome"]) $(id).addEventListener("click", () => home());
  $("gmAgain").addEventListener("click", () => openSetup(G.kind));

  return {
    view, stop,
    refresh() {
      if ($("halaqa").classList.contains("hidden")) return;
      if (!$("gmSetupView").classList.contains("hidden")) openSetup(G.kind);
      else if (!$("gmMemView").classList.contains("hidden")) renderMem();
    },
    _test: { get G() { return G; } },
  };
}
