// Adhkar and dua: morning, evening and every other category, with a counter that you tap,
// or that listens and counts as you say the dhikr aloud (Chrome's Arabic speech recognition).
// Texts and counts come from the open "azkar" dataset (Hisn al-Muslim), shown as they are.
import PICKS from "./picks.json";
import QREFS from "./quran-refs.json";
import { pop, celebrate } from "./ui.js"; // Quran passages among the adhkar: { item id: [[surah, from, to]] }

const MORNING = "أذكار الصباح", EVENING = "أذكار المساء";
// Hisn al-Muslim chapters grouped by subject, matched on their names (first match wins).
const GROUPS = [
  ["hajj", "kaaba", /الحج|العمره|المحرم|الركن|الصفا|عرفه|المشعر|الجمار/],
  ["protect", "shield", /رقي|الشيطان|الشياطين|وسوس|بعينه|يعوذ|الدجال|الطيره|الشرك|خاف/],
  ["daily", "moon", /صباح|مساء|النوم|الاستيقاظ|الليل|الرويا/],
  ["praise", "sparkle", /الاستغفار|التسبيح|يسبح|فضل الصلاه|الخير/],
  ["prayer", "mosque", /صلاه|المسجد|الاذان|الاستفتاح|الركوع|السجود|سجود|السجدتين|التشهد|قنوت|الوتر|الوضوء|الخلاء|استخاره/],
  ["weather", "cloud", /الريح|الرعد|المطر|الاستسقاء|الاستصحاء|الهلال/],
  ["travel", "plane", /السفر|الركوب|مسافر|القريه|مترلا|المركوب|السوق/],
  ["hard", "heart", /الهم|الكرب|مريض|مصيبه|الميت|قبر|قبور|التعزيه|المحتضر|وجعا|الدين|العدو|السلطان|الغضب|مبتلي|استصعب|اذنب|يرضاه|الفزع/],
  ["life", "home", /الثوب|المنزل|الطعام|الصايم|الصوم|افطر|العطاس|عطس|متزوج|الزوجه|مجلس|الضيف|الثمر|المولود|الديك|الكلب|السلام|سببته|مدح|زكي|معروفا|احبك|ماله|اقرض|بارك|غفر|يسره|التعجب|الذبح/],
];
const SHOW_ORDER = ["daily", "prayer", "praise", "protect", "hard", "life", "travel", "weather", "hajj", "other"]; // how they're listed
const groupOf = (name) => { const n = norm(name.normalize("NFKC")); for (const g of GROUPS) if (g[2].test(n)) return g; return ["other", "beads", null]; };

// ---- Arabic matching ----
const norm = (s) => s
  .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "") // harakat, tatweel, Quran marks
  .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[^\u0621-\u064A\s]/g, " ").replace(/\s+/g, " ").trim();
// Drop count instructions written inside the text, like (ثلاثاً) or [ثلاثاً وثلاثين].
const COUNT_WORDS = /(ثلاث|مرة|مرات|مرار|عشر|مائة|مئة|سبع|أربع)/;
const stripInstr = (s) => s.replace(/[\(\[]([^\)\]]{1,30})[\)\]]/g, (m, inner) => (COUNT_WORDS.test(inner) && inner.split(/\s+/).length <= 4 ? " " : m));
export const wordsOf = (s) => norm(stripInstr(s)).split(" ").filter(Boolean);

// How many times the dhikr (words W) was said in one settled piece of speech (words S).
export function countIn(W, S) {
  if (!W.length || !S.length) return 0;
  if (W.length <= 5) { // short: count each time the whole phrase appears, allowing one missed word
    let n = 0, i = 0;
    while (i < S.length) {
      let j = 0, k = i, miss = 0;
      while (j < W.length && k < S.length) { if (S[k] === W[j]) { j++; k++; } else if (miss < 1 && W.length > 2) { miss++; j++; } else break; }
      if (j === W.length && k > i) { n++; i = k; } else i++;
    }
    return n;
  }
  // long: one count when most of its words were heard in order (longest common subsequence)
  const dp = new Array(S.length + 1).fill(0);
  for (let a = 1; a <= W.length; a++) { let prev = 0; for (let b = 1; b <= S.length; b++) { const tmp = dp[b]; dp[b] = W[a - 1] === S[b - 1] ? prev + 1 : Math.max(dp[b], dp[b - 1]); prev = tmp; } }
  return dp[S.length] / W.length >= 0.6 ? 1 : 0;
}

// ---- Recordings from hisnmuslim.com, loaded on the phone when the adhkar open ----
// Each item there has an AUDIO link. We match our items to theirs by their words.
const HISN = "https://www.hisnmuslim.com/api/ar/";
const https = (u) => String(u || "").replace(/^http:\/\//, "https://");
function lcs(a, b) { // how many of a's words appear in b, in order
  if (!a.length || !b.length) return 0;
  const dp = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) { let prev = 0; for (let j = 1; j <= b.length; j++) { const tmp = dp[j]; dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]); prev = tmp; } }
  return dp[b.length];
}
// How well their text fits ours. A close match of the same length scores above 1. Their text often holds more
// than ours (the hadith around it, or the morning and evening wording together), so a longer text that contains
// most of our words in order also counts, a little lower.
export function matchScore(a, b) {
  const n = lcs(a, b); if (!n) return 0;
  const fit = n / Math.max(a.length, b.length), cover = n / a.length;
  if (fit >= 0.5) return 1 + fit;
  if (a.length >= 4 && cover >= 0.75) return 0.85 * cover + fit / 10; // below 1; the shorter of two such texts wins
  // a short dhikr (1 to 3 words) counts only when its words stand together in their text
  if (a.length < 4 && n === a.length && b.join(" ").includes(a.join(" "))) return 0.7 + fit / 10;
  return 0;
}
const keyName = (s) => norm(s).replace(/ال/g, "").replace(/\s+/g, "");
// Our category -> the hisnmuslim chapters that hold it (morning and evening share one chapter there).
const STOP = new Set(["من", "في", "و", "عند", "على", "الى", "عن", "ما", "اذا"]);
const titleWords = (s) => norm(s).split(" ").map((w) => w.replace(/^(و?ال|و)/, "")).filter((w) => w.length > 1 && !STOP.has(w));
export function chaptersFor(name, chapters) {
  const k = keyName(name), n = norm(name);
  if (/^اذكار (ال)?(صباح|مساء)$/.test(n)) {
    const want = /صباح/.test(n) ? "صباح" : "مساء";
    return chapters.filter((c) => { const ct = norm(c.TITLE || ""); return /اذكار|ذكر/.test(ct) && ct.includes(want); });
  }
  const exact = chapters.filter((c) => keyName(c.TITLE || "") === k);
  if (exact.length) return exact;
  const part = chapters.filter((c) => { const ck = keyName(c.TITLE || ""); return ck.length > 3 && (ck.includes(k) || k.includes(ck)); });
  if (part.length) return part;
  // Last try: the chapters sharing the most title words with ours (at least 2), like
  // "the ruqyah from the Quran" and "the ruqyah from the Quran and the Sunnah".
  const ours = titleWords(name); let best = 1, out = [];
  for (const c of chapters) {
    const tw = titleWords(c.TITLE || ""), shared = ours.filter((w) => tw.includes(w)).length;
    if (shared > best) { best = shared; out = [c]; } else if (shared === best && best > 1) out.push(c);
  }
  return out;
}
// Best recording for each of our items, or nothing when no item there is close enough.
export function matchAudio(items, hisnItems, strict = false) {
  const theirs = hisnItems.map((h) => ({ w: wordsOf(h.ARABIC_TEXT || ""), a: https(h.AUDIO) })).filter((h) => h.a);
  const out = {}, claimed = new Set(), loose = [];
  // First the close matches. A recording that closely fits one of our items is not lent to another item
  // that only appears inside it (that item would play the wrong dhikr).
  for (const it of items) {
    const w = wordsOf(it.t); let best = 0, url = null;
    for (const h of theirs) { const s = matchScore(w, h.w); if (s > best) { best = s; url = h.a; } }
    if (best > 1) { out[it.id] = url; claimed.add(url); } else if (best > 0 && !(strict && (w.length < 6 || best < 0.85 * 0.9))) loose.push([it, w]);
  }
  for (const [it, w] of loose) {
    let best = 0, url = null;
    for (const h of theirs) { if (claimed.has(h.a)) continue; const s = matchScore(w, h.w); if (s > best) { best = s; url = h.a; } }
    if (best > (strict ? 0.85 * 0.9 : 0)) out[it.id] = url;
  }
  return out;
}

export function initAdhkar({ $, t, store, show }) {
  let DATA = null, cat = null, idx = 0, rec = null, listening = false, playing = false;
  let chapters = null, chaptersFailed = false; const audioFor = {}; // item id -> recording URL
  const player = new Audio(); player.preload = "auto";
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const day = () => { const d = store.get("adhkarDay", null); return d && d.date === today() ? d : { date: today(), counts: {}, done: {} }; };
  const saveDay = (d) => store.set("adhkarDay", d);
  const custom = () => store.get("adhkarCounts", {});
  const target = (it) => custom()[it.id] ?? (it.n || 1);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TTS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  let recorder = null;
  // Keep the screen on while the app counts by itself, plays recordings or listens.
  let wake = null, wakeAsk = null;
  function keepAwake() {
    const want = autoRun || playing || listening;
    if (want && !wake && !wakeAsk && navigator.wakeLock?.request) {
      wakeAsk = navigator.wakeLock.request("screen").then((w) => {
        wake = w; wakeAsk = null; w.addEventListener?.("release", () => { wake = null; });
        if (!(autoRun || playing || listening)) { w.release?.().catch?.(() => {}); wake = null; }
      }).catch(() => { wakeAsk = null; });
    } else if (!want && wake) { try { wake.release?.()?.catch?.(() => {}); } catch {} wake = null; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") keepAwake(); });

  async function load() {
    if (DATA) return DATA;
    DATA = await fetch("adhkar.json").then((r) => r.json());
    return DATA;
  }

  function renderHome() {
    const d = day();
    $("azMorningDone").textContent = d.done[MORNING] ? "✓" : "";
    $("azEveningDone").textContent = d.done[EVENING] ? "✓" : "";
    $("azPicks").replaceChildren(...PICKS.map((p) => { const b = document.createElement("button"); b.lang = "ar"; b.dir = "rtl"; b.className = "pick"; b.textContent = p; b.addEventListener("click", () => openFree(p)); return b; }));
    renderGroups(); renderCats();
    show("adhkar"); $("azHome").classList.remove("hidden"); $("azView").classList.add("hidden"); $("azListView").classList.add("hidden");
  }
  // ---- the chapters, grouped by subject, with today's progress ----
  let group = "all";
  function renderGroups() {
    const ids = ["all", ...SHOW_ORDER].filter((g) => g === "all" || DATA.cats.some((c) => groupOf(c.name)[0] === g));
    $("azGroups").replaceChildren(...ids.map((g) => {
      const b = document.createElement("button"); b.textContent = t("azG_" + g); b.className = g === group ? "on" : "";
      b.addEventListener("click", () => { group = g; renderGroups(); renderCats(); }); return b;
    }));
  }
  function renderCats() {
    const d = day(), q = norm($("azSearch").value || ""), box = $("azCatList"), out = [];
    let lastG = null, n = 0;
    const order = DATA.cats.map((c, i) => ({ c, i, g: groupOf(c.name) }));
    const rank = (g) => SHOW_ORDER.indexOf(g[0]);
    if (group === "all" && !q) order.sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i);
    for (const { c, i, g } of order) {
      if (group !== "all" && g[0] !== group) continue;
      if (q && !norm(c.name).includes(q) && !c.items.some((it) => norm(it.t).includes(q))) continue;
      if (group === "all" && !q && g[0] !== lastG) { const h = document.createElement("div"); h.className = "azSec"; h.textContent = t("azG_" + g[0]); out.push(h); lastG = g[0]; }
      const done = c.items.filter((it) => (d.counts[it.id] || 0) >= target(it)).length;
      const b = document.createElement("button"); b.className = "azCat" + (done === c.items.length ? " done" : done ? " part" : ""); b.dataset.i = i;
      b.style.animationDelay = Math.min(n++, 12) * 0.03 + "s";
      const ico = document.createElement("span"); ico.className = "ico ic-" + g[1];
      const nm = document.createElement("span"); nm.className = "nm"; nm.lang = "ar"; nm.dir = "rtl"; nm.textContent = c.name;
      const meta = document.createElement("span"); meta.className = "meta"; meta.textContent = done === c.items.length ? "✓ " + c.items.length : done ? `${done}/${c.items.length}` : String(c.items.length);
      b.append(ico, nm, meta); b.addEventListener("click", () => openCat(i));
      out.push(b);
    }
    if (!out.length) { const e = document.createElement("p"); e.className = "azEmpty"; e.textContent = t("azNoMatch"); out.push(e); }
    box.replaceChildren(...out);
  }
  // ---- one chapter: its adhkar as a list, with today's count for each ----
  function renderList() {
    if (!cat || cat.free) return;
    const d = day();
    $("azHome").classList.add("hidden"); $("azView").classList.add("hidden"); $("azListView").classList.remove("hidden"); show("adhkar");
    $("azListName").textContent = cat.name;
    const done = cat.items.filter((it) => (d.counts[it.id] || 0) >= target(it)).length;
    $("azListProg").textContent = t("azListDone", done, cat.items.length);
    $("azListBar").style.width = (done / cat.items.length) * 100 + "%";
    $("azStart").textContent = t(done === 0 ? "azStart" : done === cat.items.length ? "azStartAgain" : "azContinue");
    $("azItems").replaceChildren(...cat.items.map((it, k) => {
      const n = d.counts[it.id] || 0, tg = target(it), li = document.createElement("li");
      const b = document.createElement("button"); b.className = "azItem" + (n >= tg ? " done" : ""); b.style.animationDelay = Math.min(k, 12) * 0.03 + "s";
      const num = document.createElement("span"); num.className = "num"; num.textContent = n >= tg ? "✓" : String(k + 1);
      const tx = document.createElement("span"); tx.className = "txt"; tx.lang = "ar"; tx.dir = "rtl"; tx.textContent = it.t;
      const side = document.createElement("span"); side.className = "side";
      const cnt = document.createElement("span"); cnt.className = "cnt"; cnt.textContent = `${n}/${tg}`; side.append(cnt);
      if (audioFor[it.id] && withSound()) { const sn = document.createElement("span"); sn.className = "snd"; sn.title = t("azHasSound"); side.append(sn); }
      b.append(num, tx, side); b.addEventListener("click", () => { idx = k; window.scrollTo(0, 0); renderItem(); });
      li.append(b); return li;
    }));
    window.scrollTo?.(0, 0);
  }

  async function loadChapters() {
    if (chapters || chaptersFailed) return chapters;
    try {
      const cached = store.get("hisnChapters", null);
      if (cached) chapters = cached;
      else {
        const r = await fetch(HISN + "husn_ar.json"); const j = await r.json(); const list = Object.values(j || {})[0];
        if (!Array.isArray(list) || !list.length || list[0].ID == null) throw new Error("unexpected chapter list");
        chapters = list; store.set("hisnChapters", chapters);
      }
    } catch (e) { console.warn("hisnmuslim chapters", e); chaptersFailed = true; }
    return chapters;
  }
  // One chapter's items, kept on the phone (only the text and the recording link).
  async function chapterItems(x) {
    let j = store.get("hisn:" + x.ID, null);
    if (!j) {
      const r = await fetch(HISN + x.ID + ".json"); j = Object.values((await r.json()) || {})[0];
      if (!Array.isArray(j)) throw new Error("unexpected chapter");
      j = j.map((h) => ({ ARABIC_TEXT: h.ARABIC_TEXT, AUDIO: h.AUDIO })); store.set("hisn:" + x.ID, j);
    }
    return j;
  }
  // Every item of every chapter (fetched 6 at a time the first time, then kept on the phone).
  let allCache = null;
  async function allItems() {
    if (allCache) return allCache;
    const ch = await loadChapters(); if (!ch) return [];
    const all = [], queue = [...ch];
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (queue.length) { const x = queue.shift(); try { const got = await chapterItems(x); all.push(...got); } catch (e) { console.warn("hisnmuslim chapter", x.ID, e); } }
    }));
    return (allCache = all);
  }
  async function loadAudio(c) {
    // Quran passages play from EveryAyah, ayah by ayah, in the reciter chosen for Quran practice.
    const rc = store.get("settings", {}).reciter || "Alafasy_128kbps";
    for (const it of c.items) {
      const r = QREFS[it.id]; if (!r || audioFor[it.id]) continue;
      const list = []; for (const [s, a, e] of r) for (let k = a; k <= e; k++) list.push(`https://everyayah.com/data/${rc}/${String(s).padStart(3, "0")}${String(k).padStart(3, "0")}.mp3`);
      audioFor[it.id] = { list };
    }
    const ch = await loadChapters();
    if (!ch) return false;
    const list = chaptersFor(c.name, ch);
    let items = [];
    for (const x of list) { try { items = items.concat(await chapterItems(x)); } catch (e) { console.warn("hisnmuslim chapter", x.ID, e); } }
    const found = matchAudio(c.items, items);
    Object.assign(audioFor, found);
    // Nothing found in its own chapter: look through every chapter of Hisn al-Muslim (once; kept on the phone).
    const missing = c.items.filter((it) => !audioFor[it.id]);
    if (!Object.keys(found).length && missing.length) {
      if (cat === c) $("azAudioNote").textContent = t("azAudioSearchAll");
      Object.assign(audioFor, matchAudio(missing, await allItems(), true));
    }
    return true;
  }
  function openCat(i) {
    cat = { ...DATA.cats[i], key: DATA.cats[i].name }; idx = firstUndone(); renderList();
    const c = cat;
    $("azAudioNote").textContent = $("azListNote").textContent = t("azAudioLoading");
    loadAudio(c).then((ok) => {
      if (cat !== c) return;
      const found = c.items.filter((it) => audioFor[it.id]).length;
      $("azAudioNote").textContent = $("azListNote").textContent = !ok && !found ? t("azAudioFail") : found < c.items.length ? t("azAudioSome", found, c.items.length) : "";
      if (!$("azListView").classList.contains("hidden")) renderList(); else renderItem();
    });
  }
  // Tasbih: a Hisn al-Muslim recording of exactly these words if there is one, else the learner's own
  // recorded voice, else the phone's Arabic voice when it has one.
  const myVoices = () => store.get("adhkarMyVoice", {});
  const arVoice = () => (TTS?.getVoices?.() || []).find((x) => /^ar/i.test(x.lang));
  function freeNote() {
    if (!cat?.free) return;
    const id = cat.items[0].id, src = audioFor[id];
    $("azAudioNote").textContent = myVoices()[id] ? t("azMyVoiceNote") : typeof src === "string" ? "" : src?.tts ? t("azTtsNote") : t("azNoFreeRec");
  }
  function openFree(text) {
    const id = "free:" + text;
    cat = { name: t("azFree"), key: id, free: true, items: [{ id, t: text, n: 33 }] }; idx = 0;
    const mine = myVoices()[id];
    if (mine) audioFor[id] = mine;
    else if (typeof audioFor[id] !== "string") { if (arVoice()) audioFor[id] = { tts: text }; else delete audioFor[id]; }
    renderItem(); freeNote();
    if (!mine && typeof audioFor[id] !== "string") findFreeRecording(cat);
  }
  async function findFreeRecording(c) {
    const id = c.items[0].id, known = store.get("freeRec", {});
    let url = known[id];
    if (url === undefined) {
      $("azAudioNote").textContent = t("azAudioLoading");
      const want = wordsOf(c.items[0].t).join(" ");
      const all = await allItems();
      const hit = all.find((h) => h.AUDIO && wordsOf(h.ARABIC_TEXT || "").join(" ") === want);
      url = hit ? https(hit.AUDIO) : "";
      if (all.length) { known[id] = url; store.set("freeRec", known); }
    }
    if (url && !myVoices()[id]) audioFor[id] = url;
    if (cat === c) { renderItem(); freeNote(); }
  }
  TTS?.addEventListener?.("voiceschanged", () => { if (cat?.free && !audioFor[cat.items[0].id] && arVoice()) { audioFor[cat.items[0].id] = { tts: cat.items[0].t }; renderItem(); freeNote(); } });

  // Record a tasbih in your own voice (up to 12 seconds), kept on this phone.
  async function toggleRecord() {
    if (recorder) { try { recorder.stop(); } catch {} return; }
    if (!cat?.free || !window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) { $("azAudioNote").textContent = t("azRecNo"); return; }
    if (playing) stopPlaying();
    const c = cat, id = c.items[0].id;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { $("azAudioNote").textContent = t("azMicBlocked"); return; }
    const chunks = []; recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((x) => x.stop()); clearTimeout(recorder?._limit); recorder = null;
      const blob = new Blob(chunks, { type: chunks[0]?.type || "audio/webm" });
      const fr = new FileReader();
      fr.onload = () => {
        const all = myVoices(); all[id] = fr.result;
        try { localStorage.setItem("subcis.adhkarMyVoice", JSON.stringify(all)); } catch { $("azAudioNote").textContent = t("azRecFull"); renderItem(); return; }
        const tr = store.get("adhkarTrims", {}); delete tr[id]; store.set("adhkarTrims", tr);
        audioFor[id] = fr.result;
        if (cat === c) { renderItem(); freeNote(); $("azAudioNote").textContent = t("azRecSaved"); }
      };
      fr.readAsDataURL(blob);
    };
    recorder.start(); recorder._limit = setTimeout(() => { try { recorder?.stop(); } catch {} }, 12000);
    renderItem(); $("azAudioNote").textContent = t("azRecording");
  }
  function firstUndone() { const d = day(); const i = cat.items.findIndex((it) => (d.counts[it.id] || 0) < target(it)); return i < 0 ? 0 : i; }

  function renderItem() {
    const it = cat.items[idx], d = day(), n = d.counts[it.id] || 0, tg = target(it);
    keepAwake();
    $("azHome").classList.add("hidden"); $("azListView").classList.add("hidden"); $("azView").classList.remove("hidden");
    $("azCatName").textContent = cat.name;
    $("azPos").textContent = cat.free ? "" : t("azPos", idx + 1, cat.items.length);
    $("azText").textContent = it.t;
    $("azRef").textContent = it.r ? it.r : "";
    $("azTarget").textContent = tg;
    $("azCount").textContent = n;
    $("azBar").style.width = Math.min(100, (n / tg) * 100) + "%";
    $("azCard").classList.toggle("full", n >= tg);
    $("azPrev").disabled = idx === 0; $("azNext").disabled = idx >= cat.items.length - 1;
    $("azHeard").textContent = "";
    const snd = withSound() && !!audioFor[it.id] && !editing;
    $("azPlay").classList.toggle("hidden", !snd);
    $("azCutBtn").classList.toggle("hidden", !snd || typeof audioFor[it.id] !== "string"); // only a single recording can be cut
    $("azCutBtn").textContent = t(trimOf(it.id) ? "azCutEdit" : "azCut");
    $("azSndOn").checked = withSound(); $("azSndOff").checked = !withSound();
    $("azAutoBox").classList.toggle("hidden", withSound() && !!audioFor[it.id]);
    $("azAuto").textContent = t(autoRun ? "azAutoStop" : "azAuto");
    $("azAuto").classList.toggle("primary", !autoRun);
    $("azPace").textContent = t("azPaceV", paceOf(it).toFixed(1));
    $("azPlay").textContent = t(playing ? "azStopPlay" : "azPlay");
    $("azRecBtn").classList.toggle("hidden", !(cat.free && withSound()));
    $("azRecBtn").textContent = t(recorder ? "azRecStop" : myVoices()[it.id] ? "azRecAgain" : "azRecMine");
    $("azRecBtn").classList.toggle("on", !!recorder);
    $("azRecDel").classList.toggle("hidden", !(cat.free && myVoices()[it.id] && !recorder));
    if (document.activeElement !== $("azRepIn")) $("azRepIn").value = tg;
  }

  function bump(by = 1) {
    if (!cat) return;
    const it = cat.items[idx], d = day(), tg = target(it);
    const before = d.counts[it.id] || 0;
    d.counts[it.id] = before + by; saveDay(d);
    try { navigator.vibrate?.(d.counts[it.id] >= tg && before < tg ? [60, 60, 120] : 25); } catch {}
    renderItem();
    pop($("azTap")); if (before < tg && d.counts[it.id] >= tg) pop($("azCard"), "glow");
    if (before < tg && d.counts[it.id] >= tg) {
      if (!cat.free && cat.items.every((x) => (d.counts[x.id] || 0) >= target(x))) {
        d.done[cat.key] = true; saveDay(d);
        $("azHeard").textContent = t("azCatDone"); celebrate();
      } else if (!cat.free && !playing && !autoRun && idx < cat.items.length - 1) setTimeout(() => { if (cat && cat.items[idx] === it) { idx++; renderItem(); } }, 700);
    }
  }

  function setTarget(delta) {
    const it = cat.items[idx], c = custom();
    const v = Math.max(1, Math.min(10000, target(it) + delta));
    c[it.id] = v; store.set("adhkarCounts", c); renderItem();
  }

  // ---- playing the recording and counting each time it ends ----
  // Cuts the learner made: { [item id]: { s, e } } in seconds, kept on this phone.
  const trims = () => store.get("adhkarTrims", {});
  const trimOf = (id) => trims()[id] || null;
  const withSound = () => store.get("adhkarSound", true);
  let endTimer = null, editing = false, edit = null;
  function seekTo(sec) {
    if (player.readyState >= 1) player.currentTime = sec;
    else player.addEventListener?.("loadedmetadata", () => { player.currentTime = sec; }, { once: true });
  }
  function watchEnd(e, done) {
    clearInterval(endTimer);
    if (e == null) return;
    endTimer = setInterval(() => { if (player.currentTime >= e) { clearInterval(endTimer); try { player.pause(); } catch {} done(); } }, 60);
  }
  // A dhikr's sound is one recording (a link), several ayah files played in turn ({ list }), or the phone's voice ({ tts }).
  let piece = null;
  function playOnce() {
    const it = cat.items[idx], src = audioFor[it.id];
    if (!src) { stopPlaying(); return; }
    if (src.tts) { piece = null; return speak(src.tts); }
    const one = typeof src === "string";
    piece = { list: one ? [src] : src.list, k: 0 };
    playFile(piece.list[0], one ? trimOf(it.id) : null);
  }
  function playFile(url, tr) {
    if (player.src !== url) player.src = url;
    seekTo(tr ? tr.s : 0);
    player.play().catch(() => { stopPlaying(); $("azAudioNote").textContent = t("azPlayFail"); });
    watchEnd(tr ? tr.e : null, onPieceEnd);
  }
  function speak(text) {
    try {
      TTS.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = "ar-SA"; u.rate = 0.85;
      const v = (TTS.getVoices?.() || []).find((x) => /^ar/i.test(x.lang)); if (v) u.voice = v;
      u.onend = () => { if (playing) setTimeout(onPieceEnd, 300); };
      u.onerror = (e) => { if (playing && e.error !== "interrupted" && e.error !== "canceled") { stopPlaying(); $("azAudioNote").textContent = t("azTtsFail"); } };
      TTS.speak(u);
    } catch { stopPlaying(); $("azAudioNote").textContent = t("azTtsFail"); }
  }
  function onPieceEnd() {
    if (!playing || !cat) return;
    const it = cat.items[idx], before = day().counts[it.id] || 0, tg = target(it);
    bump(1);
    if (before + 1 < tg) return playOnce();
    // This one is done: move on to the next item that has a recording and still needs counting.
    if (cat.free || idx >= cat.items.length - 1) return stopPlaying();
    setTimeout(() => {
      if (!playing || !cat) return;
      if (cat.items[idx] === it) idx++;
      if (idx >= cat.items.length) { idx = cat.items.length - 1; stopPlaying(); return; }
      // The next one has no recording: stop there, so it can be counted by tapping or by voice.
      if (!audioFor[cat.items[idx].id]) { stopPlaying(); return; }
      renderItem(); playOnce();
    }, 800);
  }
  player.addEventListener?.("ended", () => {
    if (editing) return; clearInterval(endTimer);
    if (playing && piece && piece.k < piece.list.length - 1) { piece.k++; playFile(piece.list[piece.k], null); return; } // next ayah
    onPieceEnd();
  });
  player.addEventListener?.("error", () => { if (playing || editing) { stopPlaying(); $("azAudioNote").textContent = t("azPlayFail"); } });

  // ---- automatic counting: one count every few seconds, at the learner's own pace ----
  let autoRun = false, autoTimer = null;
  const paces = () => store.get("adhkarPace", {});
  const paceOf = (it) => paces()[it.id] ?? Math.max(1, Math.round((wordsOf(it.t).length * 0.45 + 0.6) * 2) / 2);
  function autoTick() {
    if (!autoRun || !cat) return;
    const it = cat.items[idx], d = day();
    if ((d.counts[it.id] || 0) >= target(it)) {
      if (cat.free || idx >= cat.items.length - 1) return stopAuto();
      idx++; renderItem();
    } else bump(1);
    autoTimer = setTimeout(autoTick, paceOf(cat.items[idx]) * 1000);
  }
  function startAuto() { if (listening) stopListening(); if (playing) stopPlaying(); autoRun = true; renderItem(); autoTimer = setTimeout(autoTick, paceOf(cat.items[idx]) * 1000); }
  function stopAuto() { autoRun = false; clearTimeout(autoTimer); keepAwake(); if (cat) renderItem(); }
  function setPace(delta) { const it = cat.items[idx], p = paces(); p[it.id] = Math.max(0.5, Math.min(60, paceOf(it) + delta)); store.set("adhkarPace", p); renderItem(); }

  // ---- cutting a recording: mark where the dhikr starts and ends ----
  const fmt = (x) => (x == null || !isFinite(x) ? "–" : x.toFixed(1) + " s");
  function showEdit() {
    $("azTrStartV").textContent = fmt(edit.s); $("azTrEndV").textContent = fmt(edit.e);
    $("azTrTime").textContent = fmt(player.currentTime || 0) + (isFinite(player.duration) ? " / " + fmt(player.duration) : "");
    if (isFinite(player.duration)) { $("azSeek").max = player.duration; $("azSeek").value = player.currentTime || 0; }
    $("azTrPlay").textContent = player.paused ? "▶" : "⏸";
  }
  function openEdit() {
    const it = cat.items[idx], url = audioFor[it.id]; if (!url) return;
    stopPlaying(); stopListening(); editing = true;
    const tr = trimOf(it.id); edit = { s: tr ? tr.s : 0, e: tr ? tr.e : null };
    if (player.src !== url) player.src = url;
    seekTo(edit.s);
    $("azTrim").classList.remove("hidden"); $("azPlay").classList.add("hidden"); $("azCutBtn").classList.add("hidden");
    showEdit();
  }
  function closeEdit() { editing = false; clearInterval(endTimer); try { player.pause(); } catch {} $("azTrim").classList.add("hidden"); renderItem(); }
  player.addEventListener?.("timeupdate", () => { if (editing) showEdit(); });
  player.addEventListener?.("loadedmetadata", () => { if (editing) showEdit(); });
  $("azTrPlay").addEventListener("click", () => { clearInterval(endTimer); if (player.paused) player.play().catch(() => {}); else player.pause(); setTimeout(showEdit, 50); });
  $("azSeek").addEventListener("input", (e) => { player.currentTime = +e.target.value; showEdit(); });
  $("azBack5").addEventListener("click", () => { player.currentTime = Math.max(0, player.currentTime - 2); showEdit(); });
  $("azFwd5").addEventListener("click", () => { player.currentTime = Math.min(player.duration || 1e9, player.currentTime + 2); showEdit(); });
  $("azTrStart").addEventListener("click", () => { edit.s = Math.max(0, player.currentTime); if (edit.e != null && edit.e <= edit.s) edit.e = null; showEdit(); });
  $("azTrEnd").addEventListener("click", () => { edit.e = player.currentTime; if (edit.e <= edit.s) edit.s = 0; showEdit(); });
  for (const [id, key, d] of [["azTrSm", "s", -0.3], ["azTrSp", "s", 0.3], ["azTrEm", "e", -0.3], ["azTrEp", "e", 0.3]])
    $(id).addEventListener("click", () => { if (edit[key] == null) edit[key] = player.duration || 0; edit[key] = Math.max(0, edit[key] + d); showEdit(); });
  $("azTrPreview").addEventListener("click", () => { seekTo(edit.s); player.play().catch(() => {}); watchEnd(edit.e, () => showEdit()); });
  $("azTrSave").addEventListener("click", () => {
    const all = trims(), id = cat.items[idx].id;
    all[id] = { s: edit.s || 0, e: edit.e != null && edit.e > (edit.s || 0) ? edit.e : null };
    store.set("adhkarTrims", all); closeEdit(); $("azAudioNote").textContent = t("azCutSaved");
  });
  $("azTrClear").addEventListener("click", () => { const all = trims(); delete all[cat.items[idx].id]; store.set("adhkarTrims", all); closeEdit(); });
  $("azTrClose").addEventListener("click", closeEdit);

  function startPlaying() {
    if (listening) stopListening();
    if (autoRun) stopAuto();
    // Start from this dhikr, or the next one with a recording that still needs counting.
    if (!cat.free) {
      const d = day(); let j = idx;
      while (j < cat.items.length && (d.counts[cat.items[j].id] || 0) >= target(cat.items[j])) j++;
      if (j < cat.items.length && audioFor[cat.items[j].id]) idx = j;
    }
    playing = true; renderItem(); playOnce();
  }
  function stopPlaying() { playing = false; setTimeout(keepAwake, 0); piece = null; clearInterval(endTimer); try { player.pause(); } catch {} try { TTS?.cancel(); } catch {} if (cat) renderItem(); }

  // ---- listening ----
  function startListening() {
    if (!SR || listening) return;
    if (playing) stopPlaying();
    if (autoRun) stopAuto();
    rec = new SR(); rec.lang = "ar-SA"; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { const n = countIn(wordsOf(cat.items[idx].t), wordsOf(r[0].transcript)); if (n) bump(n); }
        else interim += r[0].transcript;
      }
      $("azHeard").textContent = interim;
    };
    rec.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { stopListening(); $("azHeard").textContent = t("azMicBlocked"); } };
    rec.onend = () => { if (listening) { try { rec.start(); } catch {} } }; // Chrome stops after a pause: carry on
    listening = true; keepAwake();
    try { rec.start(); } catch {}
    $("azListen").classList.add("on"); $("azListen").textContent = t("azStopListening");
  }
  function stopListening() {
    listening = false;
    try { rec?.stop(); } catch {}
    rec = null;
    $("azListen").classList.remove("on"); $("azListen").textContent = t("azListen");
    keepAwake();
  }

  // ---- wiring ----
  $("azListen").classList.toggle("hidden", !SR);
  $("azNoMic").classList.toggle("hidden", !!SR);
  $("azMorning").addEventListener("click", () => { cat = null; openCat(DATA.cats.findIndex((c) => c.name === MORNING)); });
  $("azEvening").addEventListener("click", () => { cat = null; openCat(DATA.cats.findIndex((c) => c.name === EVENING)); });
  $("azSearch").addEventListener("input", () => { if (norm($("azSearch").value)) group = "all"; renderGroups(); renderCats(); });
  $("azStart").addEventListener("click", () => { idx = firstUndone(); renderItem(); });
  $("azListBack").addEventListener("click", () => { stopAuto(); stopListening(); stopPlaying(); cat = null; renderHome(); });
  const setRep = () => {
    const v = parseInt($("azRepIn").value, 10); if (!cat) return;
    if (!(v >= 1)) { $("azRepIn").value = target(cat.items[idx]); return; }
    const c = custom(); c[cat.items[idx].id] = Math.min(10000, v); store.set("adhkarCounts", c); renderItem();
  };
  $("azRepIn").addEventListener("change", setRep);
  $("azRepIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("azRepIn").blur(); setRep(); } });
  $("azRepIn").addEventListener("focus", () => $("azRepIn").select?.());
  $("azRecDel").addEventListener("click", () => {
    if (!cat?.free) return; const id = cat.items[0].id;
    if (!window.confirm(t("azRecDelQ"))) return;
    if (playing) stopPlaying();
    const all = myVoices(); delete all[id]; store.set("adhkarMyVoice", all);
    const tr = store.get("adhkarTrims", {}); delete tr[id]; store.set("adhkarTrims", tr);
    delete audioFor[id]; const text = cat.items[0].t; openFree(text);
    $("azAudioNote").textContent = t("azRecDeleted");
  });
  $("azTap").addEventListener("click", () => bump(1));
  $("azUndo").addEventListener("click", () => { const it = cat.items[idx], d = day(); d.counts[it.id] = Math.max(0, (d.counts[it.id] || 0) - 1); saveDay(d); renderItem(); });
  $("azReset").addEventListener("click", () => { const it = cat.items[idx], d = day(); d.counts[it.id] = 0; saveDay(d); renderItem(); });
  $("azMinus").addEventListener("click", () => setTarget(-1));
  $("azPlus").addEventListener("click", () => setTarget(1));
  $("azPrev").addEventListener("click", () => { if (autoRun) stopAuto(); if (idx > 0) { idx--; if (playing) { renderItem(); playOnce(); } else renderItem(); } });
  $("azNext").addEventListener("click", () => { if (autoRun) stopAuto(); if (idx < cat.items.length - 1) { idx++; if (playing) { renderItem(); if (audioFor[cat.items[idx].id]) playOnce(); else stopPlaying(); } else renderItem(); } });
  $("azBack").addEventListener("click", () => {
    if (editing) closeEdit(); stopAuto(); stopListening(); stopPlaying();
    if (cat && !cat.free) return renderList(); // back to the chapter's list
    cat = null; $("azAudioNote").textContent = ""; renderHome();
  });
  $("azPlay").addEventListener("click", () => (playing ? stopPlaying() : startPlaying()));
  $("azCutBtn").addEventListener("click", openEdit);
  $("azRecBtn").addEventListener("click", toggleRecord);
  $("azAuto").addEventListener("click", () => (autoRun ? stopAuto() : startAuto()));
  $("azPaceM").addEventListener("click", () => setPace(-0.5));
  $("azPaceP").addEventListener("click", () => setPace(0.5));
  $("azSndOn").addEventListener("change", () => { store.set("adhkarSound", true); stopAuto(); if (cat) renderItem(); });
  $("azSndOff").addEventListener("change", () => { store.set("adhkarSound", false); stopPlaying(); if (cat) renderItem(); });
  $("azListen").addEventListener("click", () => (listening ? stopListening() : startListening()));

  return {
    async open() { try { await load(); renderHome(); } catch { show("adhkar"); $("azHome").classList.remove("hidden"); $("azText").textContent = t("azLoadFail"); } },
    close() { if (editing) closeEdit(); stopAuto(); stopListening(); stopPlaying(); },
  };
}
