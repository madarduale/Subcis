// Subcis: take turns reciting the Quran with a reciter.
// You recite an ayah, Tilawa (on-device) checks words, harakat and tajweed (and TajweedFormer
// adds a second tajweed check when the learner adds its key), then the reciter recites the next ayah.
import { createTilawa, prepareMicrophone } from "@tilawa/core/web";
import { t, label, setLang, getLang, guessLang } from "./i18n.js";
import { startTf, tfReady, startRecording, judgeTake, refWords } from "./tf.js";
import { initAdhkar } from "./adhkar.js";
import { initSimilar } from "./similar.js";
import { celebrate } from "./ui.js";
import { initPicker } from "./picker.js";
import { initAsbab } from "./asbab.js";
import { initHifz } from "./hifz.js";
import { initReminders } from "./reminders.js";
import { initHalaqa, parseConfig } from "./halaqa.js";
import { initLearn } from "./learn.js";
import { follow } from "./follow.js";
import { initCoach } from "./coach.js";
let stopFollow = () => {};
const ayahWordEls = () => [...document.querySelectorAll("#ayahText .w")];
let learn = null, coach = null, fixing = false, ruleIdx = null; // ruleIdx: Quran Lab's MFA rule index, loaded on the first tap
let halaqa = null;
// Halaqa groups use the app owner's Firebase project. Its settings are in firebase-config.txt;
// until they are there, the halaqa part says it isn't set up (the games still work).
async function loadHalaqaBackend() {
  const r = await fetch("firebase-config.txt", { cache: "no-store" }).catch(() => null);
  const cfg = r && r.ok ? parseConfig(await r.text()) : null;
  if (!cfg) return null;
  const url = "./hq-firebase.js?v=" + (document.querySelector('script[src*="app.js"]')?.src.split("v=")[1] || "1");
  const mod = await import(/* @vite-ignore */ url);
  return mod.connect(cfg);
}
let reminders = null;
let hifz = null;
let picker = null;

const $ = (id) => document.getElementById(id);

const RECITERS = [
  ["Alafasy_128kbps", "Mishary Alafasy", "مشاري العفاسي"],
  ["Husary_128kbps", "Mahmoud Khalil al-Husary", "محمود خليل الحصري"],
  ["Husary_Muallim_128kbps", "Al-Husary (teaching, slow)", "الحصري (المعلم)"],
  ["Minshawy_Murattal_128kbps", "Al-Minshawi (murattal)", "المنشاوي (مرتل)"],
  ["Abdul_Basit_Murattal_192kbps", "Abdul Basit (murattal)", "عبد الباسط (مرتل)"],
  ["Abdurrahmaan_As-Sudais_192kbps", "Abdurrahman as-Sudais", "عبد الرحمن السديس"],
  ["MaherAlMuaiqly128kbps", "Maher al-Muaiqly", "ماهر المعيقلي"],
];
const AUDIO_BASE = "https://everyayah.com/data/";
const TEACHER = "Husary_Muallim_128kbps";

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
const surahName = (s) => (getLang() === "ar" ? SURAHS[s - 1].n : SURAHS[s - 1].en);

// ---------- language ----------
function applyLang(l) {
  setLang(l); store.set("lang", getLang());
  document.documentElement.lang = getLang();
  document.documentElement.dir = getLang() === "ar" ? "rtl" : "ltr";
  $("lang").value = getLang();
  document.querySelectorAll("[data-i18n]").forEach((el) => { const v = t(el.dataset.i18n); if (v != null) el.textContent = v; });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  renderStreak();
  if (SURAHS) fillLists();
  simRefresh(); asbabRefresh(); hifzRefresh(); learn?.refresh(); coach?.refresh();
  picker?.refresh();
}
let simRefresh = () => {}, asbabRefresh = () => {}, hifzRefresh = () => {};

// ---------- UI helpers ----------
const show = (id) => {
  if (id !== "learn") learn?.close();
  if (id !== "coach") coach?.close();
  for (const x of ["setup", "loading", "practice", "done", "adhkar", "similar", "asbab", "hifz", "halaqa", "learn", "coach"]) $(x).classList.toggle("hidden", x !== id);
  $("tabQuran").classList.toggle("on", !["adhkar", "similar", "asbab", "hifz", "halaqa"].includes(id)); $("tabAdhkar").classList.toggle("on", id === "adhkar");
  $("tabHifz").classList.toggle("on", id === "hifz"); $("tabHalaqa").classList.toggle("on", id === "halaqa");
  $("tabSimilar").classList.toggle("on", id === "similar"); $("tabAsbab").classList.toggle("on", id === "asbab");
  window.scrollTo(0, 0);
};
const setStatus = (s) => { $("status").textContent = s; };
function setActions(list) {
  const box = $("actions"); box.replaceChildren();
  for (const [text, fn, primary] of list) {
    const b = document.createElement("button"); b.textContent = text; if (primary) b.className = "primary";
    b.addEventListener("click", fn); box.append(b);
  }
}
function setTurn(kind) {
  $("turnLabel").textContent = t(kind === "me" ? "yourTurn" : kind === "fix" ? "correction" : "recitersTurn");
  $("turnLabel").className = kind === "me" ? "turn" : "turn app";
}
function renderStreak() {
  const st = store.get("streak", { last: null, count: 0 });
  let n = st.count;
  if (st.last && dayDiff(st.last, today()) > 1) n = 0;
  $("streak").textContent = n > 0 ? t("streak", n) : "";
}
function bumpStreak() {
  const st = store.get("streak", { last: null, count: 0 }); const d = today();
  if (st.last === d) return;
  st.count = st.last && dayDiff(st.last, d) === 1 ? st.count + 1 : 1; st.last = d;
  store.set("streak", st); renderStreak();
}
const opt = (value, text) => { const o = document.createElement("option"); o.value = value; o.textContent = text; return o; };

// ---------- setup ----------
function fillLists() {
  const sel = $("surah"), keep = sel.value, rk = $("reciter").value;
  sel.replaceChildren(...SURAHS.map((s, i) => opt(i + 1, getLang() === "ar" ? `${i + 1}. ${s.n} (${s.c})` : `${i + 1}. ${s.en} · ${s.n} (${s.c})`)));
  $("reciter").replaceChildren(...RECITERS.map(([v, en, ar]) => opt(v, getLang() === "ar" ? ar : en)));
  if (keep) sel.value = keep; if (rk) $("reciter").value = rk;
  const last = store.get("last", null);
  $("resumeNote").textContent = last && SURAHS[last.surah - 1] && last.ayah <= SURAHS[last.surah - 1].c ? t("resume", surahName(last.surah), last.ayah) : "";
}
function fillSetup() {
  fillLists();
  const sel = $("surah");
  const st = store.get("settings", {});
  const last = store.get("last", null);
  sel.value = st.surah || 1;
  $("reciter").value = st.reciter || RECITERS[0][0];
  if (st.mode) $(st.mode === "words" ? "modeWords" : st.mode === "strict" ? "modeStrict" : "modeTajweed").checked = true;
  if (st.starter) $(st.starter === "app" ? "startApp" : "startMe").checked = true;
  if (typeof st.hideText === "boolean") $("hideText").checked = st.hideText;
  if (typeof st.handsFree === "boolean") $("handsFree").checked = st.handsFree;
  $("tfOn").checked = !!st.tfOn;
  $("tfKey").value = store.get("tfkey", "");
  if ($("tfKey").value) $("tfBox").open = true;
  syncRange(st.from, st.to);
  if (last && SURAHS[last.surah - 1] && last.ayah <= SURAHS[last.surah - 1].c) { sel.value = last.surah; syncRange(last.ayah, SURAHS[last.surah - 1].c); }
  if (store.get("loadedOnce", false)) $("firstTimeNote").classList.add("hidden");
  picker?.refresh();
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
  const key = $("tfKey").value.trim();
  store.set("tfkey", key); // kept only on this phone
  const s = {
    surah, from, to,
    starter: $("startApp").checked ? "app" : "me",
    mode: $("modeWords").checked ? "words" : $("modeStrict").checked ? "strict" : "tajweed",
    reciter: $("reciter").value,
    hideText: $("hideText").checked,
    handsFree: $("handsFree").checked,
    tfOn: $("tfOn").checked && !!key,
  };
  store.set("settings", s);
  return s;
}

// ---------- Tilawa ----------
let tilawa = null, tilawaFailed = false, tilawaWhy = "", prepared = null, tfFailed = false;
const progress = (text, loaded, total, cached) => {
  $("loadText").textContent = text + (cached ? t("savedOnPhone") : "") + "…";
  $("loadBar").style.width = total ? Math.round((loaded / total) * 100) + "%" : "0%";
  $("loadDetail").textContent = total ? t("mbOf", (loaded / 1e6).toFixed(1), (total / 1e6).toFixed(1)) : "";
};
async function ensureTilawa() {
  if (tilawa || tilawaFailed) return;
  show("loading");
  const stages = { model: "stModel", reference: "stReference", runtime: "stRuntime", warmup: "stWarmup" };
  try {
    tilawa = await createTilawa({
      telemetry: false,
      onProgress: (p) => progress(t(stages[p.stage] || "gettingReady"), p.loaded || 0, p.total || 0, p.fromCache),
    });
    store.set("loadedOnce", true);
  } catch (e) {
    console.error(e);
    tilawaFailed = true; tilawaWhy = failWhy(e);
  }
}
// A short reason for the screen: the error's kind, the stage that failed and the first line of the cause.
function failWhy(e) {
  const parts = []; let x = e, n = 0;
  while (x && n++ < 4) { const m = String(x.message || x).split("\n")[0].trim(); const nm = x.name && x.name !== "Error" ? x.name : ""; const bit = [nm, m].filter(Boolean).join(": "); if (bit && !parts.some((p) => p.includes(m))) parts.push(bit); x = x.cause; }
  return parts.join(" ← ").slice(0, 220) || "unknown";
}
// Shown in place of checking when Tilawa didn't load: the reason, and a button that tries again without reopening the app.
function listenFailNotice() {
  const n = $("notice"); n.replaceChildren();
  n.append(t("listenFail"), " ");
  if (tilawaWhy) { const w = document.createElement("span"); w.className = "failWhy"; w.textContent = `${t("failReason")}: ${tilawaWhy}`; n.append(w, " "); }
  const b = document.createElement("button"); b.type = "button"; b.id = "retryListen"; b.className = "link ic ic-redo"; b.textContent = t("retryListen");
  b.onclick = async () => {
    b.disabled = true; b.textContent = t("retrying");
    tilawaFailed = false; tilawaWhy = "";
    await ensureTilawa();
    if (!S) return;
    show("practice");
    if (tilawaFailed) { listenFailNotice(); return; }
    $("notice").textContent = "";
    if (S.turn && !S.turn.finished && $("card").classList.contains("app") === false) nextTurn();
  };
  n.append(b);
}
let tfNote = "";
async function ensureTf(key) {
  if (tfReady() || tfFailed) return;
  show("loading");
  progress(t("stTfStart"), 0, 0);
  try {
    const r = await startTf(key, (done, total) => progress(t("stTf"), done, total), (stage) => progress(t(stage === "open" ? "stTfOpen" : "stTf"), 0, 0));
    // Downloaded again although it was saved before: the phone didn't keep Quran Lab's files.
    if (r.downloaded && store.get("tfSaved", false)) tfNote = t("tfRedownload");
    store.set("tfSaved", true);
  } catch (e) { console.error("TajweedFormer", e?.code, e?.errorCause, e); tfFailed = true; }
}

// ---------- session ----------
let S = null; // current session state
let wakeLock = null;

async function startPractice() {
  const set = readSetup();
  try { prepared = prepareMicrophone(); } catch { prepared = null; } // ask for the microphone while the tap is fresh
  await ensureTilawa();
  if (set.tfOn && set.mode !== "words" && !tilawaFailed) await ensureTf(store.get("tfkey", ""));
  begin(set, 1);
}

// Start a round. Round 2 swaps the turns: the ayahs the reciter read in round 1 are the learner's now.
let lastRound = null, lastSettings = null;
async function begin(set, round, carry = {}) {
  S = { ...set, round, i: set.from, mine: 0, perfect: 0, notes: 0, results: [], wordFails: carry.wordFails || {}, corrections: 0, firstMine: undefined };
  S.useTf = set.tfOn && set.mode !== "words" && tfReady();
  show("practice");
  if (tilawaFailed) listenFailNotice(); else $("notice").textContent = set.tfOn && set.mode !== "words" && !tfReady() ? t("tfFail") : tfNote;
  tfNote = "";
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
  nextTurn();
}

const whoseTurn = (a) => ((a - S.from) % 2 === 0 ? S.starter : S.starter === "me" ? "app" : "me");

function nextTurn() {
  if (!S) return;
  if (S.i > S.to) return finish();
  store.set("last", { surah: S.surah, ayah: S.i });
  $("progress").textContent = t("progress", surahName(S.surah), S.i, S.to) + (S.round > 1 ? t("round2", S.round) : "");
  if (whoseTurn(S.i) === "me") myTurn(S.i, S.handsFree || S.firstMine !== false);
  else appTurn(S.i);
}

function renderAyah(a, hide) {
  stopFollow();
  const ws = words(S.surah, a);
  S.shown = a;
  $("ayahRef").textContent = `${SURAHS[S.surah - 1].n} · ${a}`;
  $("basmala").classList.toggle("hidden", !(a === 1 && S.surah !== 1 && S.surah !== 9));
  $("ayahText").replaceChildren(...ws.map((w, k) => {
    const sp = document.createElement("span"); sp.className = "w" + (hide ? " hide" : ""); sp.dataset.k = k + 1; sp.textContent = w;
    return [sp, document.createTextNode(" ")];
  }).flat());
  $("memoNote").classList.toggle("hidden", !hide);
  $("notes").replaceChildren();
  $("focus").classList.add("hidden");
  $("fixLesson").classList.add("hidden"); $("fixLesson").replaceChildren();
  return ws;
}
const wordEl = (k) => $("ayahText").querySelector(`[data-k="${k}"]`);

// ---------- my turn ----------
function myTurn(a, autostart) {
  S.firstMine = false;
  const ws = renderAyah(a, S.hideText);
  setTurn("me");
  $("card").classList.remove("app");
  const tr = { a, n: ws.length, reached: 0, marks: new Map(), maybes: new Map(), session: null, mic: null, rec: null, timer: null, quiet: null, finished: false };
  S.turn = tr;
  if (tilawaFailed || !tilawa) {
    setStatus(t("reciteThen", a));
    setActions([[t("iRecited"), () => { S.mine++; bumpStreak(); S.i++; nextTurn(); }, true], [t("showAyah"), () => renderAyah(a, false)]]);
    return;
  }
  if (autostart) listen(tr);
  else { setStatus(t("yourTurnRecite", a)); setActions([[t("startReciting"), () => listen(tr), true]]); }
}

async function listen(tr) {
  setStatus(t("listening"));
  setActions([[t("imDone"), () => endListening(tr), true], [t("startOver"), () => restart(tr)]]);
  $("levelWrap").classList.add("on");
  const policy = { confirm: { after: "next-word" } };
  if (S.mode === "tajweed") policy.pronunciation = true;
  if (S.mode === "strict") {
    // Stricter than Tilawa's defaults: weaker evidence is enough to flag a mistake, and self-corrections count.
    policy.minConfidence = 0.45;
    policy.countSelfCorrections = true;
    policy.pronunciation = { minConf: 0.6, slipNeed: 3.5 };
  }
  tr.session = tilawa.startMemorization({ surah: S.surah, fromAyah: tr.a, toAyah: tr.a }, policy);
  tr.session.subscribe((e) => onEvent(tr, e));
  tr.quiet = setTimeout(() => { if (!tr.finished && tr.reached === 0) setStatus(t("cantHear")); }, 9000);
  try {
    const opts = { onLevel: (db) => { $("level").style.width = Math.max(0, Math.min(100, (db + 60) * 1.8)) + "%"; } };
    if (prepared) { opts.prepared = prepared; prepared = null; }
    tr.mic = await tilawa.listen(tr.session, opts);
    if (S?.useTf && !tr.finished) startRecording().then((r) => { if (tr.finished) r.cancel(); else tr.rec = r; }).catch((e) => console.warn("recording", e));
  } catch (e) {
    console.error(e);
    clearTimeout(tr.quiet); $("levelWrap").classList.remove("on");
    const r = e && e.reason;
    setStatus(t(r === "denied" ? "micDenied" : r === "insecure-context" ? "micInsecure" : "micFail"));
    setActions([[t("tryAgain"), () => listen(tr), true], [t("iRecited"), () => { S.i++; nextTurn(); }]]);
  }
}

function onEvent(tr, e) {
  if (tr.finished && e.type === "position") return;
  if (e.type === "position") {
    const w = e.expected && e.state === "locked" ? e.expected : e.observed?.[0]?.word;
    if (!w || w.surah !== S.surah || w.ayah !== tr.a) return;
    if (w.word > tr.reached) {
      for (let k = tr.reached + 1; k <= w.word; k++) { const el = wordEl(k); if (el) el.classList.remove("hide"); }
      tr.reached = w.word;
      document.querySelectorAll("#ayahText .w.cur").forEach((x) => x.classList.remove("cur"));
      wordEl(Math.min(tr.reached + 1, tr.n))?.classList.add("cur");
      if (tr.reached >= tr.n) { clearTimeout(tr.timer); tr.timer = setTimeout(() => endListening(tr), 1600); }
    }
  } else if (e.type === "checker") {
    if (e.location.surah !== S.surah || e.location.ayah !== tr.a) return;
    if (e.state === "confirmed") { tr.marks.set(e.id, e); tr.maybes.delete(e.id); }
    else if (e.state === "resolved") { tr.marks.delete(e.id); tr.maybes.delete(e.id); }
    else if (e.state === "uncertain") { tr.marks.delete(e.id); if (S.mode === "strict") tr.maybes.set(e.id, e); }
  }
}

async function restart(tr) {
  tr.finished = true; clearTimeout(tr.timer); clearTimeout(tr.quiet);
  tr.rec?.cancel();
  try { await tr.mic?.stop(); } catch {}
  myTurn(tr.a, true);
}

async function endListening(tr) {
  if (tr.finished) return;
  tr.finished = true; clearTimeout(tr.timer); clearTimeout(tr.quiet);
  setStatus(t("checking")); setActions([]);
  const recP = tr.rec ? tr.rec.stop().catch(() => null) : Promise.resolve(null);
  try { const fin = await tr.mic?.stop(); (fin || []).forEach((e) => { if (e.type === "checker") onEvent(tr, e); }); } catch (e) { console.error(e); }
  $("levelWrap").classList.remove("on");
  let list = [];
  try { list = tr.session.mistakes().filter((m) => m.location.surah === S.surah && m.location.ayah === tr.a); } catch { list = [...tr.marks.values()]; }
  if (!list.length) list = [...tr.marks.values()];
  const ids = new Set(list.map((m) => m.id));
  const maybes = [...tr.maybes.values()].filter((m) => !ids.has(m.id));
  let tf = [];
  const rec = await recP;
  if (rec && S?.useTf) {
    setStatus(t("checkingTajweed"));
    try { tf = await judgeTake(S.surah, tr.a, rec, S.mode === "strict"); } catch (e) { console.warn("TajweedFormer judge", e); }
  }
  if (S) showResult(tr, list, maybes, tf);
}

// Tilawa's class names that a TajweedFormer finding of the same kind would repeat.
const SAME = { missing_shadda: ["missing_shadda"], qalqalah: ["qalqalah"], madd_count: ["madd_natural", "long_vowel", "vowel_length"], ghunna: ["ghunna"] };

function showResult(tr, list, maybes = [], tf = []) {
  const per = new Map();   // word -> [{kind,label,tip,cls}]
  const maybe = new Map(); // softer hints (strict mode, or checks not yet validated)
  const put = (map, k, item) => { const arr = map.get(k) || []; if (!arr.some((x) => x.label === item.label)) arr.push(item); map.set(k, arr); };
  const clamp = (w) => Math.min(Math.max(w, 1), tr.n);
  for (const m of list) {
    const [kind, l, tip] = label(m.errorClass);
    const extra = m.madd ? t("heldCounts", Math.round(m.madd.held), `${m.madd.expected.min}${m.madd.expected.max !== m.madd.expected.min ? "–" + m.madd.expected.max : ""}`) : "";
    put(per, clamp(m.location.word), { kind, label: l, tip: tip + extra, cls: m.errorClass });
  }
  for (const m of maybes) { const [, l, tip] = label(m.errorClass); put(maybe, clamp(m.location.word), { kind: "maybe", label: t("maybe", l), tip, cls: m.errorClass }); }
  for (const f of tf) {
    const k = clamp(f.word);
    if ((per.get(k) || []).some((x) => (SAME[f.cls] || []).includes(x.cls))) continue; // Tilawa already said it
    const [, l, tip] = label(f.cls);
    const extra = f.cls === "madd_count" ? t("heldCounts", f.held, f.expected) : "";
    const tipText = (f.cls === "madd_count" ? label("madd_natural")[2] : tip) + extra + (f.exp ? t("notValidated") : "");
    if (f.exp) put(maybe, k, { kind: "maybe", label: t("maybe", l) + t("byTf"), tip: tipText, cls: f.cls });
    else put(per, k, { kind: "note", label: l + t("byTf"), tip: tipText, cls: f.cls });
  }
  if (tr.reached < tr.n) for (let k = Math.max(tr.reached + 1, 1); k <= tr.n; k++) if (!per.has(k)) { const [kind, l, tip] = label("not_heard"); put(per, k, { kind, label: l, tip, cls: "not_heard" }); }

  const ws = words(S.surah, tr.a);
  let bad = 0, notes = 0;
  for (let k = 1; k <= tr.n; k++) {
    const el = wordEl(k); if (!el) continue;
    el.classList.remove("hide", "cur");
    const arr = per.get(k);
    if (!arr) el.classList.add(maybe.has(k) ? "maybe" : "ok");
    else if (arr.some((x) => x.kind === "bad")) { el.classList.add("bad"); bad++; }
    else { el.classList.add("note"); notes++; }
  }
  $("memoNote").classList.add("hidden");
  // Count mistakes for each word on its own. A word said right starts its count again.
  const key = (k) => `${S.surah}:${tr.a}:${k}`;
  const counts = new Map();
  for (let k = 1; k <= tr.n; k++) {
    if (per.has(k)) { const c = (S.wordFails[key(k)] || 0) + 1; S.wordFails[key(k)] = c; counts.set(k, c); }
    else delete S.wordFails[key(k)];
  }
  try { hifz?.noteAyah(S.surah, tr.a, new Map([...per].map(([k, arr]) => [k, arr[0]?.label || ""])), ws); } catch (e) { console.warn(e); }
  const ul = $("notes"); ul.replaceChildren();
  const all = new Map(per);
  for (const [k, arr] of maybe) all.set(k, [...(all.get(k) || []), ...arr]);
  for (const [k, arr] of [...all.entries()].sort((a, b) => a[0] - b[0])) for (const x of arr) {
    const li = document.createElement("li"); li.className = x.kind === "bad" ? "bad" : x.kind === "maybe" ? "maybe" : "";
    const ar = document.createElement("span"); ar.className = "ar"; ar.lang = "ar"; ar.dir = "rtl"; ar.textContent = ws[k - 1];
    const b = document.createElement("strong"); b.textContent = ` ${x.label}${x.kind !== "maybe" && counts.get(k) ? t("wordTries", Math.min(counts.get(k), 3)) : ""}: `;
    li.append(ar, b, document.createTextNode(x.tip)); ul.append(li);
  }
  S.mine++; S.notes += notes; bumpStreak();
  const perfect = bad === 0 && notes === 0;
  if (perfect) S.perfect++;
  S.results.push({ a: tr.a, bad, notes });
  const go = () => { S.i++; nextTurn(); };
  const again = () => myTurn(tr.a, true);
  const softCount = [...maybe.keys()].filter((k) => !per.has(k)).length;
  if (perfect) {
    const praise = t("praise");
    setStatus(praise[S.mine % praise.length] + (softCount ? t("softMaybe", softCount) : ""));
    // With "maybe" notes to look at, Try again comes first and green, so a quick tap doesn't skip them.
    setActions(softCount ? [[t("tryAgain"), again, true], [t("continue"), go]] : [[t("continue"), go, true], [t("tryAgain"), again]]);
    if (S.handsFree && !softCount) { const id = setTimeout(go, 1800); $("actions").addEventListener("click", () => clearTimeout(id), { once: true, capture: true }); }
    return;
  }
  const what = bad === 0 ? t("allWordsNotes", notes) : t("goodEffort", bad, notes);
  const focus = [...counts].filter(([, c]) => c >= 3).map(([k]) => k).sort((x, y) => x - y);
  if (focus.length) {
    for (const k of focus) delete S.wordFails[key(k)];
    S.corrections++;
    setStatus(what + t("threeTries", focus.length));
    // Under the reciter's correction: a short lesson on the kind of mistake (letter, haraka or tajweed).
    try {
      const card = learn?.correctionCard(focus.map((k) => (per.get(k) || []).map((x) => x.cls)));
      $("fixLesson").replaceChildren(...(card ? [card] : [])); $("fixLesson").classList.toggle("hidden", !card);
    } catch (e) { console.warn("lesson", e); }
    playCorrection(tr.a, focus, () => {
      setStatus(t("reciteOnce"));
      setActions([[t("reciteAgain"), again, true], [t("listenAgain"), () => playCorrection(tr.a, focus)], [t("continue"), go]]);
    });
    return;
  }
  setStatus(what + t("tryOf"));
  setActions([[t("tryAgain"), again, true], [t("continue"), go]]);
}

// The correction: the teaching recitation (al-Husary, slow), with the words to fix marked.
function playCorrection(a, focus, after) {
  const box = $("focus"); const ws = words(S.surah, a);
  box.replaceChildren(...focus.map((k) => { const sp = document.createElement("span"); sp.lang = "ar"; sp.dir = "rtl"; sp.textContent = ws[k - 1]; return sp; }));
  box.classList.toggle("hidden", !focus.length);
  for (const k of focus) wordEl(k)?.classList.add("fix");
  setTurn("fix");
  const token = (S.playToken = {});
  fixing = true;
  const finish = () => { stopFollow(); if (S && S.playToken === token) { fixing = false; S.playToken = null; setTurn("me"); after?.(); } };
  setActions([[t("stop"), () => { audio.pause(); finish(); }]]);
  audio.src = `${AUDIO_BASE}${TEACHER}/${pad(S.surah)}${pad(a)}.mp3`;
  stopFollow(); stopFollow = follow(audio, TEACHER, S.surah, a, ayahWordEls);
  audio.onended = () => { stopFollow(); finish(); };
  audio.onerror = () => { setStatus(t("teacherFail")); finish(); };
  audio.play().catch(() => { setActions([[t("playCorrection"), () => playCorrection(a, focus, after), true], [t("skip"), finish]]); });
}

// ---------- reciter's turn ----------
const audio = new Audio();
audio.preload = "auto";
const pad = (n) => String(n).padStart(3, "0");
const ayahUrl = (s, a) => `${AUDIO_BASE}${S.reciter}/${pad(s)}${pad(a)}.mp3`;

function appTurn(a) {
  renderAyah(a, false);
  setTurn("app");
  $("card").classList.add("app");
  document.querySelectorAll("#ayahText .w").forEach((x) => x.classList.add("play"));
  setStatus(t("listenNext"));
  const queue = [];
  if (a === 1 && S.surah !== 1 && S.surah !== 9) queue.push(ayahUrl(1, 1)); // basmala
  queue.push(ayahUrl(S.surah, a));
  const token = (S.playToken = {});
  const done = () => { if (S && S.playToken === token) { S.i++; nextTurn(); } };
  const play = (k) => {
    if (!S || S.playToken !== token) return;
    if (k >= queue.length) return done();
    audio.src = queue[k];
    stopFollow(); if (k === queue.length - 1) stopFollow = follow(audio, S.reciter, S.surah, a, ayahWordEls);
    audio.onended = () => { stopFollow(); play(k + 1); };
    audio.onerror = () => {
      setStatus(t("audioFail"));
      setActions([[t("tryAgain"), () => play(k), true], [t("skip"), () => { S.playToken = null; audio.pause(); done(); }]]);
    };
    audio.play().catch(() => {
      setStatus(t("tapPlay"));
      setActions([[t("play"), () => play(k), true], [t("skip"), () => { S.playToken = null; done(); }]]);
    });
  };
  setActions([[t("replay"), () => play(0)], [t("skip"), () => { S.playToken = null; audio.pause(); done(); }]]);
  play(0);
  if (a + 2 <= S.to) { const pre = new Audio(); pre.preload = "auto"; pre.src = ayahUrl(S.surah, a + 2); }
}

// ---------- end ----------
async function stopAll() {
  if (S?.turn && !S.turn.finished) { S.turn.finished = true; clearTimeout(S.turn.timer); clearTimeout(S.turn.quiet); S.turn.rec?.cancel(); try { await S.turn.mic?.stop(); } catch {} }
  if (S) S.playToken = null;
  fixing = false;
  stopFollow();
  audio.pause();
  try { await wakeLock?.release(); } catch {} wakeLock = null;
}
async function finish(early) {
  const s = S; await stopAll(); S = null;
  if (!s) return show("setup");
  if (!early) try { hifz?.onSession(s); halaqa?.onSession(s); } catch (e) { console.warn(e); }
  const next = s.i > s.to ? Math.min(s.to + 1, SURAHS[s.surah - 1].c) : s.i;
  store.set("last", { surah: s.surah, ayah: next });
  const canSwap = !early && s.round === 1 && s.to > s.from;
  lastRound = canSwap ? s : null;
  $("swapBtn").classList.toggle("hidden", !canSwap); $("swapHint").classList.toggle("hidden", !canSwap);
  lastSettings = s;
  const ns = s.surah % 114 + 1;
  $("nextSurahBtn").textContent = t("nextSurah", surahName(ns));
  $("nextSurahBtn").classList.toggle("primary", !canSwap);
  $("doneTitle").textContent = t(early ? "saved" : canSwap ? "round1Done" : "done");
  $("doneText").textContent = (s.mine ? t("doneText", s.mine, s.perfect) : t("noneRecited")) + (s.corrections ? t("corrected", s.corrections) : "");
  $("doneList").replaceChildren(...s.results.filter((r) => r.bad || r.notes).map((r) => { const li = document.createElement("li"); li.textContent = t("doneLine", r.a, r.bad, r.notes); return li; }));
  show("done");
  if (!early && s.mine) celebrate();
}

// ---------- boot ----------
(async () => {
  applyLang(store.get("lang", null) || guessLang());
  $("lang").addEventListener("change", (e) => applyLang(e.target.value));
  try { await loadData(); } catch (e) { $("resumeNote").textContent = t("textFail"); return; }
  picker = initPicker({ $, t, getSurahs: () => SURAHS, getQuran: () => QURAN, getLang });
  // A lesson's recording stops the teacher's correction first, as its Stop button would.
  learn = initLearn({ $, getLang, getQuran: () => QURAN, show, pauseOthers: () => { if (!audio.paused) { audio.pause(); if (fixing) audio.onended?.(); } } });
  $("learnBtn").addEventListener("click", () => learn.open({ tab: "letters" }));
  // Voice coach: compares the learner's voice with a reciter's, word by word, on the phone.
  const loadRuleIdx = () => (ruleIdx = ruleIdx || fetch("ruleidx.json").then((r) => (r.ok ? r.json() : null)).catch(() => { ruleIdx = null; return null; }));
  coach = initCoach({ $, getLang, getQuran: () => QURAN, getSurahs: () => SURAHS, surahName, show, startRecording,
    reciterOptions: () => [...$("reciter").options].map((o) => ({ value: o.value, label: o.textContent })),
    getRuleIdx: async (s, a) => (await loadRuleIdx())?.ayahs?.[`${s}:${a}`] ?? null,
    pauseOthers: () => { if (!audio.paused) { audio.pause(); if (fixing) audio.onended?.(); } learn?.stopAudio?.(); },
    decode: window.__coachDecode });
  $("coachBtn").addEventListener("click", () => coach.open({ s: +$("surah").value || 1, a: 1, reciter: $("reciter").value }));
  // Tap a word of the ayah: its tajweed rules (not while the ayah is hidden for reciting from memory).
  $("ayahText").addEventListener("click", async (e) => {
    const el = e.target.closest?.(".w"); if (!el || !S || el.classList.contains("hide")) return;
    const k = Number(el.dataset.k), s = S.surah, a = S.shown, ws = words(s, a);
    let refWord = null;
    try { const rw = await refWords(s, a); if (rw && rw.length === ws.length) refWord = rw[k - 1]; } catch {}
    let idxCodes = null;
    try { ruleIdx = ruleIdx || fetch("ruleidx.json").then((r) => (r.ok ? r.json() : null)); const ix = await ruleIdx; if (ix?.ayahs) idxCodes = ix.ayahs[`${s}:${a}`] ?? null; } catch { ruleIdx = null; }
    learn.wordSheet({ ws, k, prevWord: k > 1 ? ws[k - 2] : (a > 1 ? words(s, a - 1).at(-1) : ""), refWord, idxCodes });
  });
  picker.attach($("surah"), "surah");
  fillSetup();
  $("surah").addEventListener("change", () => syncRange(1));
  const adhkar = initAdhkar({ $, t, store, show });
  const similar = initSimilar({
    $, t, store, show, getQuran: () => QURAN, getSurahs: () => SURAHS, surahName, refreshPicker: () => picker?.refresh(),
    // "Recite it": practise the ayah with the one before and after it, taking turns as usual
    practice(s, from, to) { fillSetup(); $("surah").value = s; syncRange(from, to); startPractice(); },
  });
  simRefresh = () => similar.refresh();
  picker.attach($("simScope"), "scope");
  const practiceRange = (s, from, to) => { adhkar.close(); similar.close(); asbab?.close?.(); hifz?.close(); halaqa?.close(); fillSetup(); $("surah").value = s; syncRange(from, to); picker?.refresh(); startPractice(); };
  hifz = initHifz({ $, t, store, show, getQuran: () => QURAN, getSurahs: () => SURAHS, surahName, practice: practiceRange, refreshPicker: () => picker?.refresh() });
  for (const id of ["hzPlanSurah", "hzLoopSurah", "hzHintSurah"]) picker.attach($(id), "surah");
  halaqa = initHalaqa({ $, t, store, show, getQuran: () => QURAN, getSurahs: () => SURAHS, surahName, practice: practiceRange, refreshPicker: () => picker?.refresh(), attachPicker: (sel) => { picker.attach(sel, "scope"); picker.refresh(); },
    hifzStats: () => hifz.stats(), loadBackend: window.__hqBackend || loadHalaqaBackend });
  picker.attach($("gmScope"), "scope");
  window.__subcis = { halaqa, hifz };
  $("tabHalaqa").addEventListener("click", async () => { if (S) await finish(true); adhkar.close(); similar.close(); asbab.close(); hifz.close(); halaqa.open(); });
  reminders = initReminders({ $, t, store, hifzInfo: () => hifz.info() });
  hifzRefresh = () => { hifz.refresh(); reminders.refresh(); halaqa.refresh(); };
  $("tabHifz").addEventListener("click", async () => { if (S) await finish(true); adhkar.close(); similar.close(); asbab.close(); halaqa.close(); hifz.open(); });
  const asbab = initAsbab({ $, t, store, show, getQuran: () => QURAN, getSurahs: () => SURAHS, surahName, refreshPicker: () => picker?.refresh() });
  picker.attach($("abSurah"), "surah");
  asbabRefresh = () => asbab.refresh();
  $("tabAdhkar").addEventListener("click", async () => { if (S) await finish(true); similar.close(); asbab.close(); hifz.close(); halaqa.close(); adhkar.open(); });
  $("tabSimilar").addEventListener("click", async () => { if (S) await finish(true); adhkar.close(); asbab.close(); hifz.close(); halaqa.close(); similar.open(); });
  $("tabAsbab").addEventListener("click", async () => { if (S) await finish(true); adhkar.close(); similar.close(); hifz.close(); halaqa.close(); asbab.open(); });
  $("tabQuran").addEventListener("click", () => { adhkar.close(); similar.close(); asbab.close(); hifz.close(); halaqa.close(); if (!S) { fillSetup(); show("setup"); } });
  $("startBtn").addEventListener("click", startPractice);
  $("stopBtn").addEventListener("click", () => finish(true));
  $("homeBtn").addEventListener("click", () => { fillSetup(); show("setup"); });
  $("pickSurahBtn").addEventListener("click", () => {
    fillSetup(); show("setup");
    const sel = $("surah"); sel.scrollIntoView?.({ block: "center" }); sel.focus();
    try { sel.showPicker?.(); } catch {}
  });
  $("nextSurahBtn").addEventListener("click", () => {
    const s = lastSettings; if (!s) return;
    const ns = s.surah % 114 + 1;
    const set = { surah: ns, from: 1, to: SURAHS[ns - 1].c, starter: s.starter, mode: s.mode, reciter: s.reciter, hideText: s.hideText, handsFree: s.handsFree, tfOn: s.tfOn };
    if (s.round === 2) set.starter = s.starter === "me" ? "app" : "me"; // round 2 had the turns swapped
    store.set("settings", set); lastRound = null;
    if (!tilawa && !tilawaFailed) { fillSetup(); startPractice(); return; }
    begin(set, 1);
  });
  $("swapBtn").addEventListener("click", () => {
    const s = lastRound; if (!s) return;
    const set = { surah: s.surah, from: s.from, to: s.to, starter: s.starter === "me" ? "app" : "me", mode: s.mode, reciter: s.reciter, hideText: s.hideText, handsFree: s.handsFree, tfOn: s.tfOn };
    lastRound = null;
    begin(set, 2, { wordFails: s.wordFails });
  });
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && S && !wakeLock) { try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {} }
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    // A tapped reminder opens the right tab.
    navigator.serviceWorker.addEventListener?.("message", (e) => { const g = e.data?.go; if (g === "hifz") $("tabHifz").click(); else if (g === "adhkar") $("tabAdhkar").click(); });
  }
  const go = new URLSearchParams(window.location?.search || "").get("go");
  if (go === "hifz") $("tabHifz").click(); else if (go === "halaqa") $("tabHalaqa").click(); else if (go === "adhkar") $("tabAdhkar").click();
  // Install button: Chrome offers to install the app (with its own icon, opening full screen).
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("installBtn").classList.remove("hidden"); });
  window.addEventListener("appinstalled", () => { installEvt = null; $("installBtn").classList.add("hidden"); });
  $("installBtn").addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { const r = await installEvt.userChoice; if (r?.outcome === "accepted") $("installBtn").classList.add("hidden"); } catch {}
    installEvt = null;
  });
  // Ask the browser to keep the app's saved files (listening models) instead of clearing them when space runs low.
  try { navigator.storage?.persist?.(); } catch {}
})();
