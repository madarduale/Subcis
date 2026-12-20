// Similar verses (mutashabihat): study groups of ayahs that share words, then practise with a quiz or an exam.
// Groups come from similar.json, built from the Quran text by tools/similar.mjs.
export const norm = (w) => w.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
  .replace(/ٱ|أ|إ|آ/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
import { celebrate } from "./ui.js";
const GOAL = 10;
const AUDIO_BASE = "https://everyayah.com/data/";
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function initSimilar({ $, t, store, show, getQuran, getSurahs, surahName, practice, refreshPicker = () => {} }) {
  let G = null, JUZ = null;          // all groups, juz starts
  let list = [];                     // groups in the chosen scope (indexes into G)
  let studyList = [], studyPos = 0;
  let Qz = null;                     // current quiz or exam
  let audio = null, rec = null;

  const words = (s, a) => getQuran()[s - 1][a - 1].split(" ");
  const ref = (s, a) => `${surahName(s)} ${a}`;
  const keyOf = (g) => G[g][0].join(":");
  const stats = () => store.get("simStats", {});
  const juzOf = (s, a) => { let j = 1; for (let k = 0; k < 30; k++) { const [js, ja] = JUZ[k]; if (s > js || (s === js && a >= ja)) j = k + 1; } return j; };
  const scope = () => store.get("simScope", "all");
  const inScope = (g, sc) => sc === "all" || G[g].some(([s, a]) => (sc[0] === "j" ? juzOf(s, a) === +sc.slice(1) : s === +sc.slice(1)));
  const known = (g) => { const x = stats()[keyOf(g)]; return !!x && x.r >= 2 && x.last === 1; };
  const missed = (g) => stats()[keyOf(g)]?.last === 0;

  async function load() {
    if (G) return;
    const d = await fetch("similar.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    G = d.g; JUZ = d.juz;
  }

  // ---------- home ----------
  function fillScope() {
    const sel = $("simScope"), cur = scope(); sel.replaceChildren();
    const add = (parent, v, text) => { const o = document.createElement("option"); o.value = v; o.textContent = text; parent.append(o); };
    add(sel, "all", t("simAll"));
    const gj = document.createElement("optgroup"); gj.label = t("simJuzs");
    for (let j = 1; j <= 30; j++) add(gj, "j" + j, t("simJuz", j));
    const gs = document.createElement("optgroup"); gs.label = t("simSurahs");
    getSurahs().forEach((_, i) => add(gs, "s" + (i + 1), `${i + 1}. ${surahName(i + 1)}`));
    sel.append(gj, gs); sel.value = cur;
    refreshPicker();
  }
  function renderHome() {
    for (const v of ["simStudyView", "simQuizView", "simDoneView"]) $(v).classList.add("hidden");
    $("simHome").classList.remove("hidden");
    show("similar");
    fillScope();
    const sc = scope();
    list = G.map((_, i) => i).filter((g) => inScope(g, sc));
    const none = list.length === 0;
    $("simCount").textContent = none ? t("simNone") : t("simCount", list.length, list.filter(known).length);
    for (const b of ["simStudy", "simPractice", "simExam"]) $(b).disabled = none;
    const day = store.get("simDay", {}); const n = day.d === todayKey() ? day.n : 0;
    $("simToday").textContent = n >= GOAL ? t("simTodayDone") : t("simToday", n, GOAL);
    const nm = list.filter(missed).length;
    $("simMistakes").textContent = t("simMistakes", nm); $("simMistakes").classList.toggle("hidden", nm === 0);
    const best = store.get("simBest", {})[sc];
    $("simBest").textContent = best ? t("simBest", best.r, best.n) : "";
    $("simN10L").textContent = t("simExamN", 10); $("simN20L").textContent = t("simExamN", 20);
  }

  // ---------- study ----------
  function ayahLine(s, a, i, n) {
    const p = document.createElement("p"); p.className = "azText simAyah"; p.lang = "ar"; p.dir = "rtl";
    words(s, a).forEach((w, k) => {
      const sp = document.createElement("span"); sp.textContent = w;
      if (k >= i && k < i + n) sp.className = "same";
      p.append(sp, " ");
    });
    return p;
  }
  function memberCard([s, a, i, n]) {
    const c = document.createElement("article"); c.className = "simCard";
    const h = document.createElement("div"); h.className = "simHead";
    const r = document.createElement("b"); r.textContent = ref(s, a);
    const listen = document.createElement("button"); listen.className = "ic ic-headphones"; listen.textContent = t("simListen"); listen.addEventListener("click", () => playAyah(s, a));
    const recite = document.createElement("button"); recite.className = "ic ic-mic"; recite.textContent = t("simRecite");
    recite.addEventListener("click", () => { close(); const c2 = getSurahs()[s - 1].c; practice(s, Math.max(1, a - 1), Math.min(c2, a + 1)); });
    h.append(r, listen, recite);
    c.append(h, ayahLine(s, a, i, n));
    return c;
  }
  function openStudy(ids) {
    studyList = ids; studyPos = 0;
    for (const v of ["simHome", "simQuizView", "simDoneView"]) $(v).classList.add("hidden");
    $("simStudyView").classList.remove("hidden"); show("similar");
    renderStudy();
  }
  function renderStudy() {
    const g = studyList[studyPos];
    $("simPos").textContent = t("simGroup", studyPos + 1, studyList.length);
    $("simCards").replaceChildren(...G[g].map(memberCard));
    $("simPrev").disabled = studyPos === 0; $("simNext").disabled = studyPos >= studyList.length - 1;
    window.scrollTo(0, 0);
  }
  function playAyah(s, a) {
    stopAudio();
    const rc = store.get("settings", {}).reciter || "Alafasy_128kbps";
    audio = new Audio(`${AUDIO_BASE}${rc}/${String(s).padStart(3, "0")}${String(a).padStart(3, "0")}.mp3`);
    audio.play?.().catch(() => {});
  }
  function stopAudio() { try { audio?.pause(); } catch {} audio = null; }

  // ---------- questions ----------
  // A question asks which surah an ayah is in, what comes after the shared words, or what comes before them.
  function makeQuestion(g) {
    const mem = G[g], Q = [];
    for (const m of mem) {
      const [s, a, i, n] = m, w = words(s, a), full = w.map(norm).join(" ");
      const others = mem.filter((x) => x !== m);
      // which surah: only when no ayah elsewhere in the group reads exactly the same
      if (others.every((x) => words(x[0], x[1]).map(norm).join(" ") !== full)) {
        const surs = [...new Set(others.map((x) => x[0]).filter((x) => x !== s))];
        if (surs.length) Q.push({ type: "which", m, answer: String(s), opts: [String(s), ...surs.map(String)] });
      }
      const next = (x) => words(x[0], x[1]).slice(x[2] + x[3], x[2] + x[3] + 3);
      const prev = (x) => words(x[0], x[1]).slice(Math.max(0, x[2] - 3), x[2]);
      for (const [type, part, edge] of [["next", next, "simEnd"], ["prev", prev, "simStart"]]) {
        const mine = part(m); if (!mine.length) continue;
        const seen = new Map();
        for (const x of mem) { const p = part(x); const k = p.length ? p.map(norm).join(" ") : "∅"; if (!seen.has(k)) seen.set(k, p.length ? p.join(" ") : t(edge)); }
        if (seen.size < 2) continue;
        Q.push({ type, m, answer: seen.get(mine.map(norm).join(" ")), opts: [...seen.values()] });
      }
    }
    if (!Q.length) return null;
    const q = pick(Q);
    if (q.type === "which") {
      const all = getSurahs().map((_, i) => String(i + 1)).filter((x) => !q.opts.includes(x));
      while (q.opts.length < 3) q.opts.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
    }
    q.opts = shuffle(q.opts.slice(0, 5).includes(q.answer) ? q.opts.slice(0, 5) : [q.answer, ...q.opts.filter((o) => o !== q.answer).slice(0, 4)]);
    q.g = g;
    return q;
  }

  function startQuiz(kind, ids, n) {
    Qz = { kind, ids, n, done: 0, right: 0, missedG: [], again: [], asked: new Set() };
    for (const v of ["simHome", "simStudyView", "simDoneView"]) $(v).classList.add("hidden");
    $("simQuizView").classList.remove("hidden"); show("similar");
    nextQuestion();
  }
  function chooseGroup() {
    const { ids, asked, again, kind } = Qz;
    if (kind !== "exam" && again.length && again[0].after <= Qz.done) return again.shift().g;
    let pool = ids.filter((g) => !asked.has(g));
    if (!pool.length) { asked.clear(); pool = ids; }
    if (kind === "practice") {
      const weak = pool.filter((g) => !known(g));
      if (weak.length && Math.random() < 0.75) pool = weak;
    }
    return pick(pool);
  }
  function nextQuestion() {
    if (Qz.n && Qz.done >= Qz.n) return finishQuiz();
    let q = null;
    for (let tries = 0; tries < 30 && !q; tries++) { const g = chooseGroup(); Qz.asked.add(g); q = makeQuestion(g); }
    if (!q) return finishQuiz();
    Qz.q = q; Qz.answered = false;
    const [s, a, i, n] = q.m, w = words(s, a);
    $("simQ").textContent = q.type === "which" ? t("simQWhich") : t(q.type === "next" ? "simQNext" : "simQPrev", ref(s, a));
    const box = $("simQText"); box.replaceChildren();
    const shown = q.type === "which" ? w.map((x, k) => [x, k]) : q.type === "next" ? w.slice(0, i + n).map((x, k) => [x, k]) : w.slice(i).map((x, k) => [x, k + i]);
    if (q.type === "prev") box.append("… ");
    for (const [x, k] of shown) { const sp = document.createElement("span"); sp.textContent = x; if (q.type !== "which" && k >= i && k < i + n) sp.className = "same"; box.append(sp, " "); }
    if (q.type === "next") box.append("…");
    const opts = $("simOpts"); opts.replaceChildren();
    for (const o of q.opts) {
      const b = document.createElement("button"); b.className = "opt";
      if (q.type === "which") b.textContent = `${o}. ${surahName(+o)}`; else { b.textContent = o; b.lang = "ar"; b.dir = "rtl"; }
      b.dataset.v = o; b.addEventListener("click", () => answer(o));
      opts.append(b);
    }
    $("simSay").classList.toggle("hidden", q.type === "which" || !SR);
    $("simFeedback").textContent = ""; $("simAfter").classList.add("hidden");
    $("simScoreLine").textContent = Qz.n ? `${Qz.done + 1} / ${Qz.n}` : t("simScore", Qz.right, Qz.done);
    window.scrollTo(0, 0);
  }
  function record(g, ok) {
    const all = stats(), k = keyOf(g), x = all[k] || { r: 0, w: 0 };
    if (ok) x.r++; else x.w++;
    x.last = ok ? 1 : 0; all[k] = x; store.set("simStats", all);
    const day = store.get("simDay", {}); const n = (day.d === todayKey() ? day.n : 0) + 1;
    store.set("simDay", { d: todayKey(), n });
  }
  function answer(v) {
    if (!Qz || Qz.answered) return;
    stopListening();
    Qz.answered = true;
    const q = Qz.q, ok = v === q.answer;
    Qz.done++; if (ok) Qz.right++; else { Qz.missedG.push(q.g); Qz.again.push({ g: q.g, after: Qz.done + 3 }); }
    record(q.g, ok);
    for (const b of $("simOpts").children) {
      b.disabled = true;
      if (b.dataset.v === q.answer) b.classList.add("right"); else if (b.dataset.v === v) b.classList.add("wrong");
    }
    $("simFeedback").textContent = ok ? t("simRight") : t("simWrong");
    $("simFeedback").className = "status " + (ok ? "ok" : "bad");
    $("simScoreLine").textContent = Qz.n ? `${Qz.done} / ${Qz.n}` : t("simScore", Qz.right, Qz.done);
    // after each answer, show the whole group so the difference sinks in
    $("simGroupMini").replaceChildren(...G[q.g].map(memberCard));
    $("simNextQ").textContent = Qz.n && Qz.done >= Qz.n ? t("simFinish") : t("simNextQ");
    $("simAfter").classList.remove("hidden");
  }
  function finishQuiz() {
    stopListening();
    const z = Qz; if (!z) return renderHome();
    Qz = null;
    if (z.kind === "exam" && z.done) {
      const all = store.get("simBest", {}), sc = scope(), b = all[sc];
      if (!b || z.right / z.n > b.r / b.n || (z.right / z.n === b.r / b.n && z.n > b.n)) { all[sc] = { r: z.right, n: z.n }; store.set("simBest", all); }
    }
    if (!z.done) return renderHome();
    for (const v of ["simHome", "simStudyView", "simQuizView"]) $(v).classList.add("hidden");
    $("simDoneView").classList.remove("hidden"); show("similar");
    $("simDoneTitle").textContent = t(z.kind === "exam" ? "simExamTitle" : "simPracticeTitle");
    $("simDoneText").textContent = t("simExamDone", z.right, z.done);
    const miss = [...new Set(z.missedG)];
    $("simMissed").replaceChildren(...miss.map((g) => { const li = document.createElement("li"); li.textContent = G[g].map(([s, a]) => ref(s, a)).join(" · "); return li; }));
    $("simStudyMissed").classList.toggle("hidden", !miss.length);
    $("simStudyMissed").onclick = () => openStudy(miss);
    if (z.right / z.done >= 0.7) celebrate();
  }

  // ---------- say the answer ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function stopListening() { try { rec?.abort(); } catch {} rec = null; $("simSay").classList.remove("on"); }
  function listen() {
    if (!SR || !Qz || Qz.answered) return;
    stopListening();
    rec = new SR(); rec.lang = "ar-SA"; rec.interimResults = false; rec.maxAlternatives = 5;
    $("simSay").classList.add("on"); $("simFeedback").textContent = t("simListening"); $("simFeedback").className = "status";
    rec.onresult = (e) => {
      const heard = [...e.results[0]].map((x) => x.transcript.split(/\s+/).map(norm));
      let best = null, score = 0;
      for (const o of Qz.q.opts) {
        if (o === t("simEnd") || o === t("simStart")) continue;
        const ow = o.split(" ").map(norm);
        for (const h of heard) { const sc = ow.filter((w) => h.includes(w)).length / ow.length; if (sc > score) { score = sc; best = o; } }
      }
      if (best && score >= 0.5) answer(best); else $("simFeedback").textContent = t("simHeardNone");
    };
    rec.onerror = (e) => { $("simFeedback").textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? t("azMicBlocked") : t("simHeardNone"); };
    rec.onend = () => { $("simSay").classList.remove("on"); rec = null; };
    try { rec.start(); } catch { stopListening(); }
  }

  // ---------- wiring ----------
  $("simScope").addEventListener("change", () => { store.set("simScope", $("simScope").value); renderHome(); });
  $("simStudy").addEventListener("click", () => openStudy(list));
  $("simPractice").addEventListener("click", () => startQuiz("practice", list, 0));
  $("simExam").addEventListener("click", () => startQuiz("exam", list, $("simN20").checked ? 20 : 10));
  $("simMistakes").addEventListener("click", () => startQuiz("review", list.filter(missed), 0));
  $("simPrev").addEventListener("click", () => { if (studyPos > 0) { studyPos--; renderStudy(); } });
  $("simNext").addEventListener("click", () => { if (studyPos < studyList.length - 1) { studyPos++; renderStudy(); } });
  $("simBack1").addEventListener("click", () => { stopAudio(); renderHome(); });
  $("simBack2").addEventListener("click", () => { stopAudio(); finishQuiz(); });
  $("simNextQ").addEventListener("click", () => { stopAudio(); if (Qz?.kind === "review") Qz.ids = Qz.ids.filter(missed).length ? Qz.ids.filter(missed) : Qz.ids; nextQuestion(); });
  $("simSay").addEventListener("click", () => (rec ? stopListening() : listen()));
  $("simDoneBack").addEventListener("click", renderHome);

  function close() { stopAudio(); stopListening(); }
  return {
    async open() {
      try { await load(); renderHome(); }
      catch { show("similar"); $("simHome").classList.remove("hidden"); $("simCount").textContent = t("simLoadFail"); }
    },
    close,
    refresh() { if (G && !$("simHome").classList.contains("hidden") && !$("similar").classList.contains("hidden")) renderHome(); },
    _test: { makeQuestion: (g) => makeQuestion(g), answer, groups: () => G, state: () => Qz },
  };
}
