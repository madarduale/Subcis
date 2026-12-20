// Subcis: take turns reciting the Quran with a reciter.
// You recite an ayah, Tilawa (on-device) checks words, harakat and tajweed,
// then the reciter recites the next ayah from EveryAyah.
import { createTilawa, prepareMicrophone } from "@tilawa/core/web";

const $ = (id) => document.getElementById(id);

const RECITERS = [
  ["Alafasy_128kbps", "Mishary Alafasy"],
  ["Husary_128kbps", "Mahmoud Khalil al-Husary"],
  ["Husary_Muallim_128kbps", "Al-Husary (teaching, slow)"],
  ["Minshawy_Murattal_128kbps", "Al-Minshawi (murattal)"],
  ["Abdul_Basit_Murattal_192kbps", "Abdul Basit (murattal)"],
  ["Abdurrahmaan_As-Sudais_192kbps", "Abdurrahman as-Sudais"],
  ["MaherAlMuaiqly128kbps", "Maher al-Muaiqly"],
];
const AUDIO_BASE = "https://everyayah.com/data/";

const LABELS = {
  wrong_word: ["bad", "Different word", "You said another word here."],
  omitted_word: ["bad", "Missed word", "This word wasn't heard."],
  added_word: ["bad", "Extra word", "An extra word was heard near here."],
  skipped_passage: ["bad", "Skipped part", "Part of the ayah was skipped."],
  not_heard: ["bad", "Not heard", "The ayah stopped before this word."],
  short_vowel: ["note", "Haraka", "Check the short vowel (fatha, kasra or damma)."],
  long_vowel: ["note", "Long vowel", "Check the long vowel on this word."],
  vowel_length: ["note", "Vowel length", "A vowel was held too long or too short."],
  consonant_h_ha: ["note", "Letter: ه / ح", "Check ha (ه) against Haa (ح)."],
  consonant_ain_hamza: ["note", "Letter: ع / ء", "Check 'ain (ع) against hamza (ء)."],
  consonant_sad_sin: ["note", "Letter: ص / س", "Check saad (ص) against seen (س)."],
  consonant_dad_dal: ["note", "Letter: ض / د", "Check daad (ض) against daal (د)."],
  consonant_ta_ta: ["note", "Letter: ط / ت", "Check Taa (ط) against taa (ت)."],
  consonant_qaf_kaf: ["note", "Letter: ق / ك", "Check qaaf (ق) against kaaf (ك)."],
  consonant_dhal_zay: ["note", "Letter: ذ / ز", "Check dhaal (ذ) against zaay (ز)."],
  consonant_tha_sin: ["note", "Letter: ث / س", "Check thaa (ث) against seen (س)."],
  consonant_zha_dhal: ["note", "Letter: ظ / ذ", "Check DHaa (ظ) against dhaal (ذ)."],
  consonant_kha_ha: ["note", "Letter: خ / ح", "Check khaa (خ) against Haa (ح)."],
  consonant_shin_sin: ["note", "Letter: ش / س", "Check sheen (ش) against seen (س)."],
  missing_shadda: ["note", "Shadda", "Hold the doubled letter (shadda) a little longer."],
  madd_natural: ["note", "Madd", "Check how long the madd is held."],
  tafkheem: ["note", "Tafkheem", "Check heavy and light letters (tafkheem / tarqeeq)."],
  ghunna: ["note", "Ghunna", "Check the nasal sound (ghunna)."],
  qalqalah: ["note", "Qalqalah", "Check the bounce (qalqalah) on this letter."],
};

// ---------- storage (safe) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem("subcis." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("subcis." + k, JSON.stringify(v)); } catch {} },
};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayDiff = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5);

// ---------- data ----------
let QURAN = null, SURAHS = null;
async function loadData() {
  const [q, s] = await Promise.all([fetch("quran.json").then((r) => r.json()), fetch("surahs.json").then((r) => r.json())]);
  QURAN = q; SURAHS = s;
}
const words = (s, a) => QURAN[s - 1][a - 1].split(" ");

// ---------- UI helpers ----------
const show = (id) => { for (const x of ["setup", "loading", "practice", "done"]) $(x).classList.toggle("hidden", x !== id); window.scrollTo(0, 0); };
const setStatus = (t) => { $("status").textContent = t; };
function setActions(list) {
  const box = $("actions"); box.replaceChildren();
  for (const [label, fn, primary] of list) {
    const b = document.createElement("button"); b.textContent = label; if (primary) b.className = "primary";
    b.addEventListener("click", fn); box.append(b);
  }
}
function renderStreak() {
  const st = store.get("streak", { last: null, count: 0 });
  let n = st.count;
  if (st.last && dayDiff(st.last, today()) > 1) n = 0;
  $("streak").textContent = n > 0 ? `${n} day${n === 1 ? "" : "s"} in a row` : "";
}
function bumpStreak() {
  const st = store.get("streak", { last: null, count: 0 }); const t = today();
  if (st.last === t) return;
  st.count = st.last && dayDiff(st.last, t) === 1 ? st.count + 1 : 1; st.last = t;
  store.set("streak", st); renderStreak();
}

// ---------- setup ----------
function fillSetup() {
  const sel = $("surah");
  sel.innerHTML = SURAHS.map((s, i) => `<option value="${i + 1}">${i + 1}. ${s.en} · ${s.n} (${s.c})</option>`).join("");
  $("reciter").innerHTML = RECITERS.map(([v, n]) => `<option value="${v}">${n}</option>`).join("");
  const st = store.get("settings", {});
  const last = store.get("last", null);
  sel.value = st.surah || 1;
  $("reciter").value = st.reciter || RECITERS[0][0];
  if (st.mode) $(st.mode === "words" ? "modeWords" : st.mode === "strict" ? "modeStrict" : "modeTajweed").checked = true;
  if (st.starter) $(st.starter === "app" ? "startApp" : "startMe").checked = true;
  if (typeof st.hideText === "boolean") $("hideText").checked = st.hideText;
  if (typeof st.handsFree === "boolean") $("handsFree").checked = st.handsFree;
  syncRange(st.from, st.to);
  if (last && SURAHS[last.surah - 1] && last.ayah <= SURAHS[last.surah - 1].c) {
    $("resumeNote").textContent = `Last time you reached ${SURAHS[last.surah - 1].en} ayah ${last.ayah}. It's set to carry on from there.`;
    sel.value = last.surah; syncRange(last.ayah, SURAHS[last.surah - 1].c);
  }
  if (store.get("loadedOnce", false)) $("firstTimeNote").classList.add("hidden");
}
function syncRange(from, to) {
  const c = SURAHS[$("surah").value - 1].c;
  for (const id of ["fromAyah", "toAyah"]) $(id).max = c;
  $("fromAyah").value = Math.min(Math.max(+from || 1, 1), c);
  $("toAyah").value = Math.min(Math.max(+to || c, 1), c);
}
function readSetup() {
  const surah = +$("surah").value, c = SURAHS[surah - 1].c;
  let from = Math.min(Math.max(+$("fromAyah").value || 1, 1), c);
  let to = Math.min(Math.max(+$("toAyah").value || c, 1), c);
  if (to < from) [from, to] = [to, from];
  const s = {
    surah, from, to,
    starter: $("startApp").checked ? "app" : "me",
    mode: $("modeWords").checked ? "words" : $("modeStrict").checked ? "strict" : "tajweed",
    reciter: $("reciter").value,
    hideText: $("hideText").checked,
    handsFree: $("handsFree").checked,
  };
  store.set("settings", s);
  return s;
}

// ---------- Tilawa ----------
let tilawa = null, tilawaFailed = false, prepared = null;
async function ensureTilawa() {
  if (tilawa || tilawaFailed) return;
  show("loading");
  const stages = { model: "Downloading the listening model", reference: "Downloading the Quran reference", runtime: "Downloading the listening engine", warmup: "Preparing the listener" };
  try {
    tilawa = await createTilawa({
      telemetry: false,
      onProgress: (p) => {
        $("loadText").textContent = (stages[p.stage] || "Getting ready") + (p.fromCache ? " (saved on your phone)" : "") + "…";
        $("loadBar").style.width = Math.round((p.fraction || 0) * 100) + "%";
        if (p.total) $("loadDetail").textContent = `${(p.loaded / 1e6).toFixed(1)} of ${(p.total / 1e6).toFixed(1)} MB`;
      },
    });
    store.set("loadedOnce", true);
  } catch (e) {
    console.error(e);
    tilawaFailed = true;
    alertBox("The listening files couldn't load, so this session runs without checking. You can still take turns: recite, then tap “I recited it”. Check your internet and open the app again to retry.");
  }
}
function alertBox(text) { setStatus(text); }

// ---------- session ----------
let S = null; // current session state
let wakeLock = null;

async function startPractice() {
  const set = readSetup();
  // Ask for the microphone while the tap is fresh.
  try { prepared = prepareMicrophone(); } catch { prepared = null; }
  await ensureTilawa();
  S = { ...set, i: set.from, mine: 0, perfect: 0, notes: 0, results: [], fails: {}, corrections: 0 };
  show("practice");
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
  nextTurn();
}

const whoseTurn = (a) => ((a - S.from) % 2 === 0 ? S.starter : S.starter === "me" ? "app" : "me");

function nextTurn() {
  if (!S) return;
  if (S.i > S.to) return finish();
  store.set("last", { surah: S.surah, ayah: S.i });
  $("progress").textContent = `${SURAHS[S.surah - 1].en} · ayah ${S.i} of ${S.to}`;
  if (whoseTurn(S.i) === "me") myTurn(S.i, S.handsFree || S.firstMine !== false);
  else appTurn(S.i);
}

function renderAyah(a, hide) {
  const ws = words(S.surah, a);
  $("ayahRef").textContent = `${SURAHS[S.surah - 1].n} · ${a}`;
  $("basmala").classList.toggle("hidden", !(a === 1 && S.surah !== 1 && S.surah !== 9));
  $("ayahText").replaceChildren(...ws.map((w, k) => {
    const sp = document.createElement("span"); sp.className = "w" + (hide ? " hide" : ""); sp.dataset.k = k + 1; sp.textContent = w;
    return [sp, document.createTextNode(" ")];
  }).flat());
  $("memoNote").classList.toggle("hidden", !hide);
  $("notes").replaceChildren();
  $("focus").classList.add("hidden");
  return ws;
}
const wordEl = (k) => $("ayahText").querySelector(`[data-k="${k}"]`);

// ---------- my turn ----------
function myTurn(a, autostart) {
  S.firstMine = false;
  const hide = S.hideText;
  const ws = renderAyah(a, hide);
  $("turnLabel").textContent = "Your turn"; $("turnLabel").className = "turn";
  $("card").classList.remove("app");
  const t = { a, n: ws.length, reached: 0, marks: new Map(), maybes: new Map(), session: null, mic: null, timer: null, quiet: null, finished: false };
  S.turn = t;
  const begin = () => listen(t);
  if (tilawaFailed || !tilawa) {
    setStatus(`Recite ayah ${a}, then tap “I recited it”.`);
    setActions([["I recited it", () => { S.mine++; bumpStreak(); S.i++; nextTurn(); }, true], ["Show the ayah", () => renderAyah(a, false)]]);
    return;
  }
  if (autostart) begin();
  else { setStatus(`Your turn: recite ayah ${a}.`); setActions([["Start reciting", begin, true]]); }
}

async function listen(t) {
  setStatus("Listening… recite the ayah.");
  setActions([["I'm done", () => endListening(t), true], ["Start over", () => restart(t)]]);
  $("levelWrap").classList.add("on");
  const policy = { confirm: { after: "next-word" } };
  if (S.mode === "tajweed") policy.pronunciation = true;
  if (S.mode === "strict") {
    // Stricter than Tilawa's defaults: weaker evidence is enough to flag a mistake, and self-corrections count.
    policy.minConfidence = 0.45;
    policy.countSelfCorrections = true;
    policy.pronunciation = { minConf: 0.6, slipNeed: 3.5 };
  }
  t.session = tilawa.startMemorization({ surah: S.surah, fromAyah: t.a, toAyah: t.a }, policy);
  t.session.subscribe((e) => onEvent(t, e));
  t.quiet = setTimeout(() => { if (!t.finished && t.reached === 0) setStatus("I can't hear the ayah yet. Recite clearly, close to the phone."); }, 9000);
  try {
    const opts = { onLevel: (db) => { $("level").style.width = Math.max(0, Math.min(100, (db + 60) * 1.8)) + "%"; } };
    if (prepared) { opts.prepared = prepared; prepared = null; }
    t.mic = await tilawa.listen(t.session, opts);
  } catch (e) {
    console.error(e);
    clearTimeout(t.quiet); $("levelWrap").classList.remove("on");
    const r = e && e.reason;
    setStatus(r === "denied"
      ? "The microphone is blocked. In Chrome, tap the lock or settings icon by the address, allow Microphone, then tap Try again."
      : r === "insecure-context" ? "The microphone only works when the app is opened from its https link."
      : "The microphone couldn't start. Close other apps using it, then tap Try again.");
    setActions([["Try again", () => listen(t), true], ["I recited it", () => { S.i++; nextTurn(); }]]);
  }
}

function onEvent(t, e) {
  if (t.finished && e.type === "position") return;
  if (e.type === "position") {
    const w = e.expected && e.state === "locked" ? e.expected : e.observed?.[0]?.word;
    if (!w || w.surah !== S.surah || w.ayah !== t.a) return;
    if (w.word > t.reached) {
      for (let k = t.reached + 1; k <= w.word; k++) { const el = wordEl(k); if (el) el.classList.remove("hide"); }
      t.reached = w.word;
      document.querySelectorAll("#ayahText .w.cur").forEach((x) => x.classList.remove("cur"));
      wordEl(Math.min(t.reached + 1, t.n))?.classList.add("cur");
      if (t.reached >= t.n) { clearTimeout(t.timer); t.timer = setTimeout(() => endListening(t), 1600); }
    }
  } else if (e.type === "checker") {
    if (e.location.surah !== S.surah || e.location.ayah !== t.a) return;
    if (e.state === "confirmed") { t.marks.set(e.id, e); t.maybes.delete(e.id); }
    else if (e.state === "resolved") { t.marks.delete(e.id); t.maybes.delete(e.id); }
    else if (e.state === "uncertain") { t.marks.delete(e.id); if (S.mode === "strict") t.maybes.set(e.id, e); }
  }
}

async function restart(t) {
  t.finished = true; clearTimeout(t.timer); clearTimeout(t.quiet);
  try { await t.mic?.stop(); } catch {}
  myTurn(t.a, true);
}

async function endListening(t) {
  if (t.finished) return;
  t.finished = true; clearTimeout(t.timer); clearTimeout(t.quiet);
  setStatus("Checking…"); setActions([]);
  try { const fin = await t.mic?.stop(); (fin || []).forEach((e) => { if (e.type === "checker") onEvent(t, e); }); } catch (e) { console.error(e); }
  $("levelWrap").classList.remove("on");
  let list = [];
  try { list = t.session.mistakes().filter((m) => m.location.surah === S.surah && m.location.ayah === t.a); } catch { list = [...t.marks.values()]; }
  if (!list.length) list = [...t.marks.values()];
  const ids = new Set(list.map((m) => m.id));
  const maybes = [...t.maybes.values()].filter((m) => !ids.has(m.id));
  showResult(t, list, maybes);
}

function showResult(t, list, maybes = []) {
  const per = new Map(); // word -> [{kind,label,tip}]
  const add = (k, cls, extra) => {
    const L = LABELS[cls] || ["note", cls, ""];
    const arr = per.get(k) || []; if (!arr.some((x) => x.label === L[1])) arr.push({ kind: L[0], label: L[1], tip: L[2] + (extra || "") }); per.set(k, arr);
  };
  const maybe = new Map(); // word -> labels, for strict mode's softer hints
  for (const m of maybes) {
    const k = Math.min(Math.max(m.location.word, 1), t.n), L = LABELS[m.errorClass] || ["note", m.errorClass, ""];
    const arr = maybe.get(k) || []; if (!arr.some((x) => x.label === L[1])) arr.push({ kind: "maybe", label: "Maybe " + L[1].toLowerCase(), tip: L[2] }); maybe.set(k, arr);
  }
  for (const m of list) {
    const extra = m.madd ? ` You held about ${Math.round(m.madd.held)}, expected ${m.madd.expected.min}${m.madd.expected.max !== m.madd.expected.min ? "–" + m.madd.expected.max : ""} counts.` : "";
    add(Math.min(Math.max(m.location.word, 1), t.n), m.errorClass, extra);
  }
  // words never reached and not already marked
  if (t.reached < t.n) for (let k = Math.max(t.reached + 1, 1); k <= t.n; k++) if (!per.has(k)) add(k, "not_heard");

  const ws = words(S.surah, t.a);
  let bad = 0, notes = 0;
  for (let k = 1; k <= t.n; k++) {
    const el = wordEl(k); if (!el) continue;
    el.classList.remove("hide", "cur");
    const arr = per.get(k);
    if (!arr) el.classList.add(maybe.has(k) ? "maybe" : "ok");
    else if (arr.some((x) => x.kind === "bad")) { el.classList.add("bad"); bad++; }
    else { el.classList.add("note"); notes++; }
  }
  $("memoNote").classList.add("hidden");
  const ul = $("notes"); ul.replaceChildren();
  const all = new Map(per);
  for (const [k, arr] of maybe) if (!per.has(k)) all.set(k, arr);
  for (const [k, arr] of [...all.entries()].sort((a, b) => a[0] - b[0])) for (const x of arr) {
    const li = document.createElement("li"); li.className = x.kind === "bad" ? "bad" : x.kind === "maybe" ? "maybe" : "";
    const ar = document.createElement("span"); ar.className = "ar"; ar.lang = "ar"; ar.dir = "rtl"; ar.textContent = ws[k - 1];
    const b = document.createElement("strong"); b.textContent = ` ${x.label}: `;
    li.append(ar, b, document.createTextNode(x.tip)); ul.append(li);
  }
  S.mine++; S.notes += notes; bumpStreak();
  const perfect = bad === 0 && notes === 0;
  if (perfect) S.perfect++;
  S.results.push({ a: t.a, bad, notes });
  const praise = ["MashaAllah, every word was right.", "BarakAllahu feek, beautifully done.", "Excellent, all words correct.", "MashaAllah, clean recitation."];
  const go = () => { S.i++; nextTurn(); };
  const again = () => myTurn(t.a, true);
  if (perfect) {
    delete S.fails[t.a];
    const soft = maybe.size ? ` ${maybe.size} word${maybe.size === 1 ? "" : "s"} might need a closer listen.` : "";
    setStatus(praise[S.mine % praise.length] + soft);
    setActions([["Continue", go, true], ["Try again", again]]);
    if (S.handsFree && !maybe.size) { const id = setTimeout(go, 1800); $("actions").addEventListener("click", () => clearTimeout(id), { once: true, capture: true }); }
    return;
  }
  const tries = (S.fails[t.a] = (S.fails[t.a] || 0) + 1);
  const what = bad === 0 ? `All words right, with ${notes} tajweed note${notes === 1 ? "" : "s"} to look at.`
    : `Good effort. ${bad} word${bad === 1 ? "" : "s"} to look at${notes ? `, and ${notes} tajweed note${notes === 1 ? "" : "s"}` : ""}.`;
  if (tries >= 3) {
    S.fails[t.a] = 0; S.corrections++;
    const focus = [...per.keys()].sort((x, y) => x - y);
    setStatus(`${what} That's three tries, so let's correct it together. Listen to the teacher's recitation, then recite once more.`);
    playCorrection(t.a, focus, () => {
      setStatus("Now recite the ayah once more, paying attention to the marked words.");
      setActions([["Recite again", again, true], ["Listen again", () => playCorrection(t.a, focus)], ["Continue", go]]);
    });
    return;
  }
  setStatus(`${what} Try ${tries + 1} of 3.`);
  setActions([["Try again", again, true], ["Continue", go]]);
}

// The correction: the teaching recitation (al-Husary, slow), with the words to fix marked.
const TEACHER = "Husary_Muallim_128kbps";
function playCorrection(a, focus, after) {
  const box = $("focus"); const ws = words(S.surah, a);
  box.replaceChildren(...focus.map((k) => { const sp = document.createElement("span"); sp.lang = "ar"; sp.dir = "rtl"; sp.textContent = ws[k - 1]; return sp; }));
  box.classList.toggle("hidden", !focus.length);
  for (const k of focus) wordEl(k)?.classList.add("fix");
  $("turnLabel").textContent = "Correction"; $("turnLabel").className = "turn app";
  const token = (S.playToken = {});
  const finish = () => { if (S && S.playToken === token) { S.playToken = null; $("turnLabel").textContent = "Your turn"; $("turnLabel").className = "turn"; after?.(); } };
  setActions([["Stop", () => { audio.pause(); finish(); }]]);
  audio.src = `${AUDIO_BASE}${TEACHER}/${pad(S.surah)}${pad(a)}.mp3`;
  audio.onended = finish;
  audio.onerror = () => { setStatus("The teacher's recitation couldn't play. Check your internet."); finish(); };
  audio.play().catch(() => { setActions([["Play the correction", () => playCorrection(a, focus, after), true], ["Skip", finish]]); });
}

// ---------- reciter's turn ----------
const audio = new Audio();
audio.preload = "auto";
const pad = (n) => String(n).padStart(3, "0");
const ayahUrl = (s, a) => `${AUDIO_BASE}${S.reciter}/${pad(s)}${pad(a)}.mp3`;

function appTurn(a) {
  renderAyah(a, false);
  $("turnLabel").textContent = "Reciter's turn"; $("turnLabel").className = "turn app";
  $("card").classList.add("app");
  document.querySelectorAll("#ayahText .w").forEach((x) => x.classList.add("play"));
  setStatus("Listen to the next ayah…");
  const queue = [];
  if (a === 1 && S.surah !== 1 && S.surah !== 9) queue.push(ayahUrl(1, 1)); // basmala
  queue.push(ayahUrl(S.surah, a));
  const token = (S.playToken = {});
  const done = () => { if (S && S.playToken === token) { S.i++; nextTurn(); } };
  const play = (k) => {
    if (!S || S.playToken !== token) return;
    if (k >= queue.length) return done();
    audio.src = queue[k];
    audio.onended = () => play(k + 1);
    audio.onerror = () => {
      setStatus("The recitation couldn't play. Check your internet, then try again.");
      setActions([["Try again", () => play(k), true], ["Skip", () => { S.playToken = null; audio.pause(); done(); }]]);
    };
    audio.play().catch(() => {
      setStatus("Tap Play to hear the reciter.");
      setActions([["Play", () => play(k), true], ["Skip", () => { S.playToken = null; done(); }]]);
    });
  };
  setActions([["Replay", () => play(0)], ["Skip", () => { S.playToken = null; audio.pause(); done(); }]]);
  play(0);
  // warm up the next audio after this one
  if (a + 2 <= S.to) { const pre = new Audio(); pre.preload = "auto"; pre.src = ayahUrl(S.surah, a + 2); }
}

// ---------- end ----------
async function stopAll() {
  if (S?.turn && !S.turn.finished) { S.turn.finished = true; clearTimeout(S.turn.timer); clearTimeout(S.turn.quiet); try { await S.turn.mic?.stop(); } catch {} }
  if (S) S.playToken = null;
  audio.pause();
  try { await wakeLock?.release(); } catch {} wakeLock = null;
}
async function finish(early) {
  const s = S; await stopAll(); S = null;
  if (!s) return show("setup");
  const next = s.i > s.to ? Math.min(s.to + 1, SURAHS[s.surah - 1].c) : s.i;
  store.set("last", { surah: s.surah, ayah: next });
  $("doneTitle").textContent = early ? "Practice saved" : "MashaAllah, session complete";
  $("doneText").textContent = s.mine
    ? `You recited ${s.mine} time${s.mine === 1 ? "" : "s"}, and ${s.perfect} ${s.perfect === 1 ? "was" : "were"} fully correct.`
    : "No ayahs recited this time.";
  if (s.corrections) $("doneText").textContent += ` The teacher corrected ${s.corrections} ayah${s.corrections === 1 ? "" : "s"} after three tries.`;
  $("doneList").replaceChildren(...s.results.filter((r) => r.bad || r.notes).map((r) => {
    const li = document.createElement("li");
    li.textContent = `Ayah ${r.a}: ${r.bad ? r.bad + " word" + (r.bad === 1 ? "" : "s") + " to look at" : ""}${r.bad && r.notes ? ", " : ""}${r.notes ? r.notes + " tajweed note" + (r.notes === 1 ? "" : "s") : ""}`;
    return li;
  }));
  show("done");
}

// ---------- boot ----------
(async () => {
  renderStreak();
  try { await loadData(); } catch (e) { $("resumeNote").textContent = "The Quran text couldn't load. Check your internet and reopen the app."; return; }
  fillSetup();
  $("surah").addEventListener("change", () => syncRange(1));
  $("startBtn").addEventListener("click", startPractice);
  $("stopBtn").addEventListener("click", () => finish(true));
  $("againBtn").addEventListener("click", () => { fillSetup(); show("setup"); });
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && S && !wakeLock) { try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {} }
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
