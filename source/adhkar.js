// Adhkar and dua: morning, evening and every other category, with a counter that you tap,
// or that listens and counts as you say the dhikr aloud (Chrome's Arabic speech recognition).
// Texts and counts come from the open "azkar" dataset (Hisn al-Muslim), shown as they are.
import PICKS from "./picks.json";

const MORNING = "أذكار الصباح", EVENING = "أذكار المساء";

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

export function initAdhkar({ $, t, store, show }) {
  let DATA = null, cat = null, idx = 0, rec = null, listening = false, pendingText = "";
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const day = () => { const d = store.get("adhkarDay", null); return d && d.date === today() ? d : { date: today(), counts: {}, done: {} }; };
  const saveDay = (d) => store.set("adhkarDay", d);
  const custom = () => store.get("adhkarCounts", {});
  const target = (it) => custom()[it.id] ?? (it.n || 1);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  async function load() {
    if (DATA) return DATA;
    DATA = await fetch("adhkar.json").then((r) => r.json());
    return DATA;
  }

  function renderHome() {
    const d = day();
    $("azMorningDone").textContent = d.done[MORNING] ? "✓" : "";
    $("azEveningDone").textContent = d.done[EVENING] ? "✓" : "";
    const sel = $("azCats");
    const keep = sel.value;
    sel.replaceChildren(...DATA.cats.map((c, i) => { const o = document.createElement("option"); o.value = i; o.textContent = `${c.name} (${c.items.length})`; return o; }));
    if (keep) sel.value = keep;
    $("azPicks").replaceChildren(...PICKS.map((p) => { const b = document.createElement("button"); b.lang = "ar"; b.dir = "rtl"; b.className = "pick"; b.textContent = p; b.addEventListener("click", () => openFree(p)); return b; }));
    show("adhkar"); $("azHome").classList.remove("hidden"); $("azView").classList.add("hidden");
  }

  function openCat(i) { cat = { ...DATA.cats[i], key: DATA.cats[i].name }; idx = firstUndone(); renderItem(); }
  function openFree(text) { cat = { name: t("azFree"), key: "free:" + text, free: true, items: [{ id: "free:" + text, t: text, n: 33 }] }; idx = 0; renderItem(); }
  function firstUndone() { const d = day(); const i = cat.items.findIndex((it) => (d.counts[it.id] || 0) < target(it)); return i < 0 ? 0 : i; }

  function renderItem() {
    const it = cat.items[idx], d = day(), n = d.counts[it.id] || 0, tg = target(it);
    $("azHome").classList.add("hidden"); $("azView").classList.remove("hidden");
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
  }

  function bump(by = 1) {
    if (!cat) return;
    const it = cat.items[idx], d = day(), tg = target(it);
    const before = d.counts[it.id] || 0;
    d.counts[it.id] = before + by; saveDay(d);
    try { navigator.vibrate?.(d.counts[it.id] >= tg && before < tg ? [60, 60, 120] : 25); } catch {}
    renderItem();
    if (before < tg && d.counts[it.id] >= tg) {
      if (!cat.free && cat.items.every((x) => (d.counts[x.id] || 0) >= target(x))) {
        d.done[cat.key] = true; saveDay(d);
        $("azHeard").textContent = t("azCatDone");
      } else if (!cat.free && idx < cat.items.length - 1) setTimeout(() => { if (cat && cat.items[idx] === it) { idx++; renderItem(); } }, 700);
    }
  }

  function setTarget(delta) {
    const it = cat.items[idx], c = custom();
    const v = Math.max(1, Math.min(10000, target(it) + delta));
    c[it.id] = v; store.set("adhkarCounts", c); renderItem();
  }

  // ---- listening ----
  function startListening() {
    if (!SR || listening) return;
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
    listening = true;
    try { rec.start(); } catch {}
    $("azListen").classList.add("on"); $("azListen").textContent = t("azStopListening");
  }
  function stopListening() {
    listening = false;
    try { rec?.stop(); } catch {}
    rec = null;
    $("azListen").classList.remove("on"); $("azListen").textContent = t("azListen");
  }

  // ---- wiring ----
  $("azListen").classList.toggle("hidden", !SR);
  $("azNoMic").classList.toggle("hidden", !!SR);
  $("azMorning").addEventListener("click", () => { cat = null; openCat(DATA.cats.findIndex((c) => c.name === MORNING)); });
  $("azEvening").addEventListener("click", () => { cat = null; openCat(DATA.cats.findIndex((c) => c.name === EVENING)); });
  $("azOpenCat").addEventListener("click", () => openCat(+$("azCats").value));
  $("azSearch").addEventListener("input", (e) => {
    const q = norm(e.target.value);
    for (const o of $("azCats").options) o.hidden = !!q && !norm(o.textContent).includes(q);
    const first = [...$("azCats").options].find((o) => !o.hidden); if (first) $("azCats").value = first.value;
  });
  $("azTap").addEventListener("click", () => bump(1));
  $("azUndo").addEventListener("click", () => { const it = cat.items[idx], d = day(); d.counts[it.id] = Math.max(0, (d.counts[it.id] || 0) - 1); saveDay(d); renderItem(); });
  $("azReset").addEventListener("click", () => { const it = cat.items[idx], d = day(); d.counts[it.id] = 0; saveDay(d); renderItem(); });
  $("azMinus").addEventListener("click", () => setTarget(-1));
  $("azPlus").addEventListener("click", () => setTarget(1));
  $("azPrev").addEventListener("click", () => { if (idx > 0) { idx--; renderItem(); } });
  $("azNext").addEventListener("click", () => { if (idx < cat.items.length - 1) { idx++; renderItem(); } });
  $("azBack").addEventListener("click", () => { stopListening(); cat = null; renderHome(); });
  $("azListen").addEventListener("click", () => (listening ? stopListening() : startListening()));

  return {
    async open() { try { await load(); renderHome(); } catch { show("adhkar"); $("azHome").classList.remove("hidden"); $("azText").textContent = t("azLoadFail"); } },
    close() { stopListening(); },
  };
}
