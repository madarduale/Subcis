// Reasons of revelation (asbab al-nuzul) from al-Wahidi's book, loaded on the phone from Quranpedia's free API.
// Each ayah's answer is kept on the phone, so a surah only has to be looked through once.
const APIS = ["https://api.quranpedia.net/v1", "https://quranpedia.net/api/v1"];
const BOOK = 2919; // أسباب نزول القرآن - الواحدي
const GAP = 550;   // ms between requests: Quranpedia allows 120 a minute

const plain = (html) => {
  const s = String(html ?? "");
  if (!/[<&]/.test(s)) return s.trim();
  try { return new DOMParser().parseFromString(s, "text/html").body.textContent.replace(/\s+\n/g, "\n").trim(); } catch { return s.replace(/<[^>]*>/g, " ").trim(); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function initAsbab({ $, t, store, show, getQuran, getSurahs, surahName, refreshPicker = () => {} }) {
  let scanning = null; // { s, stop }
  let api = 0;
  const key = (s, a) => `asbab:${s}:${a}`;
  const cached = (s, a) => { try { const v = localStorage.getItem("subcis." + key(s, a)); return v == null ? undefined : JSON.parse(v); } catch { return undefined; } };
  const keep = (s, a, v) => { try { localStorage.setItem("subcis." + key(s, a), JSON.stringify(v)); } catch {} };

  // One ayah: [] when the book has nothing for it, or [{ t: text, r: "2:255" or a range }].
  async function fetchAyah(s, a) {
    const have = cached(s, a); if (have !== undefined) return have;
    let lastErr = null;
    for (let k = 0; k < APIS.length; k++) {
      const base = APIS[(api + k) % APIS.length];
      try {
        const r = await fetch(`${base}/ayah/${s}/${a}/book/${BOOK}`, { headers: { Accept: "application/json" } });
        if (r.status === 404) { keep(s, a, []); return []; }
        if (r.status === 429) throw Object.assign(new Error("busy"), { busy: true });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json();
        const content = Array.isArray(j?.content) ? j.content : Array.isArray(j?.data?.content) ? j.data.content : [];
        const out = content.map((c) => ({ t: plain(c?.text), r: String(c?.ayahs || `${s}:${a}`) })).filter((c) => c.t);
        api = (api + k) % APIS.length;
        keep(s, a, out); return out;
      } catch (e) { lastErr = e; if (e.busy) throw e; }
    }
    throw lastErr || new Error("failed");
  }

  const surahVal = () => +$("abSurah").value || 1;
  function fillSurahs() {
    const sel = $("abSurah"), cur = sel.value || store.get("abSurah", 2);
    sel.replaceChildren(...getSurahs().map((x, i) => { const o = document.createElement("option"); o.value = i + 1; o.textContent = `${i + 1}. ${surahName(i + 1)}`; return o; }));
    sel.value = cur; refreshPicker();
    $("abAyah").max = getSurahs()[surahVal() - 1].c;
  }
  function ayahText(s, a) { return getQuran()[s - 1][a - 1]; }

  // Entries found so far in this surah, one card per distinct text, in ayah order.
  function renderFound(s) {
    const c = getSurahs()[s - 1].c, seen = new Map(); let checked = 0;
    for (let a = 1; a <= c; a++) {
      const v = cached(s, a); if (v === undefined) continue; checked++;
      for (const e of v) if (!seen.has(e.t)) seen.set(e.t, { ...e, a });
    }
    const list = [...seen.values()];
    $("abFound").replaceChildren(...list.map(card));
    $("abSummary").textContent = checked === 0 ? "" : checked < c ? t("abChecked", checked, c, list.length) : list.length ? t("abDoneN", list.length) : t("abNone");
    $("abBar").style.width = (checked / c) * 100 + "%";
    $("abScan").textContent = t(scanning?.s === s ? "abStop" : checked && checked < c ? "abResume" : checked === c ? "abRescan" : "abScanBtn");
    $("abScan").classList.toggle("on", scanning?.s === s);
    return { checked, c, n: list.length };
  }
  function card(e) {
    const s = surahVal();
    const box = document.createElement("article"); box.className = "abCard";
    const h = document.createElement("div"); h.className = "abRef"; h.textContent = `${surahName(s)} · ${rangeLabel(e.r, e.a)}`;
    const ay = document.createElement("p"); ay.className = "abAyah"; ay.lang = "ar"; ay.dir = "rtl"; ay.textContent = ayahText(s, e.a);
    const why = document.createElement("p"); why.className = "abText"; why.lang = "ar"; why.dir = "rtl"; why.textContent = e.t;
    box.append(h, ay, why);
    return box;
  }
  function rangeLabel(r, a) {
    const m = String(r).match(/(\d+):(\d+)(?:\s*-\s*(\d+):(\d+))?/);
    if (!m) return t("abAyahN", a);
    return m[3] && (m[3] !== m[1] || m[4] !== m[2]) ? t("abAyahsN", m[2], m[4]) : t("abAyahN", m[2]);
  }

  async function scan() {
    const s = surahVal();
    if (scanning) { scanning.stop = true; if (scanning.s === s) return; }
    const job = { s, stop: false }; scanning = job;
    const c = getSurahs()[s - 1].c; let fails = 0;
    $("abNote").textContent = "";
    renderFound(s);
    for (let a = 1; a <= c && !job.stop; a++) {
      if (cached(s, a) !== undefined) continue;
      try { await fetchAyah(s, a); fails = 0; $("abNote").textContent = ""; }
      catch (e) {
        if (e.busy) { $("abNote").textContent = t("abBusy"); await sleep(20000); a--; continue; }
        if (++fails >= 3) { $("abNote").textContent = t("abFail"); break; }
        await sleep(1500); a--; continue;
      }
      if (surahVal() === s) renderFound(s);
      await sleep(GAP);
    }
    if (scanning === job) scanning = null;
    if (surahVal() === s) renderFound(s);
  }

  async function showOne() {
    const s = surahVal(), c = getSurahs()[s - 1].c, a = Math.min(c, Math.max(1, parseInt($("abAyah").value, 10) || 1));
    $("abAyah").value = a;
    $("abOne").replaceChildren(); $("abNote").textContent = t("abLoading");
    try {
      const v = await fetchAyah(s, a);
      $("abNote").textContent = "";
      if (!v.length) { const p = document.createElement("p"); p.className = "hint"; p.textContent = t("abNoneAyah", a); $("abOne").replaceChildren(p); }
      else $("abOne").replaceChildren(...v.map((e) => card({ ...e, a })));
      renderFound(s);
    } catch (e) { $("abNote").textContent = t(e.busy ? "abBusy" : "abFail"); }
  }

  $("abSurah").addEventListener("change", () => { store.set("abSurah", surahVal()); $("abAyah").max = getSurahs()[surahVal() - 1].c; $("abAyah").value = 1; $("abOne").replaceChildren(); $("abNote").textContent = ""; renderFound(surahVal()); });
  $("abScan").addEventListener("click", () => { if (scanning && scanning.s === surahVal()) { scanning.stop = true; scanning = null; renderFound(surahVal()); } else scan(); });
  $("abShow").addEventListener("click", showOne);
  $("abAyah").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); showOne(); } });

  return {
    open() { fillSurahs(); show("asbab"); renderFound(surahVal()); },
    close() { if (scanning) { scanning.stop = true; scanning = null; } },
    refresh() { if (!$("asbab").classList.contains("hidden")) { fillSurahs(); renderFound(surahVal()); } },
  };
}
