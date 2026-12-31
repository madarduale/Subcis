// Learn: the letters (huruf), the harakat and the tajweed rules, each with its sound in real Quran words
// and an animated drawing of the mouth. The same lessons show under the correction after 3 wrong tries.
import { sideMouth, frontLips } from "./mouth.js";
import { PLACES, AREAS, LETTERS, QUAL, PAIRS, HARAKAT, RULE_GROUPS, RULES, lessonFor } from "./lessons.js";
import EX from "./learn-ex.json";
import { h } from "./ui.js";
import { rulesForWord } from "./wordrules.js";

const pad = (n) => String(n).padStart(3, "0");
// Word audio (Quran.com, word by word) is used for the first word of an ayah; other examples play the
// whole ayah slowly (al-Husary, teaching) with the example words marked.
export const wordUrl = (s, a) => `https://audio.qurancdn.com/wbw/${pad(s)}_${pad(a)}_001.mp3`;
export const ayahUrl = (s, a) => `https://everyayah.com/data/Husary_Muallim_128kbps/${pad(s)}${pad(a)}.mp3`;

// "2/4/6" -> "2, 4 or 6"
const orList = (c, or) => { const p = String(c).split("/"); return p.length > 1 ? `${p.slice(0, -1).join(", ")} ${or} ${p.at(-1)}` : p[0]; };
const STR = {
  en: { title: "Learn", letters: "Letters", harakat: "Harakat", tajweed: "Tajweed", back: "Back", lettersLead: "Tap a letter to see where it comes from and hear it.", harakatLead: "The marks that tell you how to say each letter.", tajweedLead: "The rules for reciting beautifully, each with examples from the Quran.", showMe: "Show me", listen: "Listen", word: "Word", ayah: "Ayah", compare: (l) => `Compare with ${l}`, prev: "Previous", next: "Next", where: "Where it comes from", example: "Hear an example", open: "Open the lesson", lessonFor: "Lesson for this mistake", vowelsTitle: "Short vowels", vowelsTip: "Check the haraka: fatha opens the mouth, kasra lowers the jaw and spreads the lips, damma rounds the lips.", pairTitle: (a, b) => `${a} or ${b}`, audioFail: "The recording didn't load. Check the internet and try again.", foot: "Mouth drawings made for this app. Word recordings: Quran.com. Ayah recordings: al-Husary (teaching), from EveryAyah.", fatha: "Fatha", kasra: "Kasra", damma: "Damma", sukun: "Sukun", playing: "Playing…", ayahNote: "The whole ayah plays, slowly. Listen for the marked words.", srcIdx: "Madd and qalqalah from Quran Lab's rule index (mfa-quran-hafs); the other rules found by the app from the text. It assumes you stop at the end of the ayah.", wordTitle: "Tajweed in this word", wordNone: "No special tajweed rule in this word. Read each letter with its haraka.", srcRef: "From Quran Lab's tajweed data (quran-tajweed-phonetics), with the app's own reading of the text. It assumes you stop at the end of the ayah.", srcText: "Found by the app from the text, assuming you stop at the end of the ayah. With TajweedFormer on, Quran Lab's tajweed data is used too.", counts: (c) => `Hold for ${orList(c, "or")} counts`, heavy: "Heavy here", light: "Light here", helper: "Automatic help, not a ruling. Check with your teacher." },
  so: { title: "Baro", letters: "Xarfaha", harakat: "Xarakaadka", tajweed: "Tajwiidka", back: "Dib u noqo", lettersLead: "Taabo xaraf si aad u aragto meesha uu ka soo baxo oo aad u maqasho.", harakatLead: "Calaamadaha kuu sheegaya sida xaraf walba loo dhawaaqo.", tajweedLead: "Xeerarka akhrinta quruxda badan, mid walba tusaalayaal Quraan ah leh.", showMe: "I tus", listen: "Dhageyso", word: "Eray", ayah: "Aayad", compare: (l) => `Barbar dhig ${l}`, prev: "Kii hore", next: "Kan xiga", where: "Meesha uu ka soo baxo", example: "Dhageyso tusaale", open: "Fur casharka", lessonFor: "Cashar khaladkan ku saabsan", vowelsTitle: "Shaqallada gaagaaban", vowelsTip: "Hubi xarakada: fatxadu afka way furtaa, kasradu daanka way hoos u dhigtaa oo bushimaha way kala fidisaa, dummaduna bushimaha way wareejisaa.", pairTitle: (a, b) => `${a} ama ${b}`, audioFail: "Duubistu ma soo degin. Hubi internetka oo isku day mar kale.", foot: "Sawirrada afka waxaa loo sameeyay app-kan. Duubista erayada: Quran.com. Duubista aayadaha: al-Xusari (macallin), EveryAyah.", fatha: "Fatxa", kasra: "Kasra", damma: "Dumma", sukun: "Sukuun", playing: "Waa la shidayaa…", ayahNote: "Aayadda oo dhan ayaa si tartiib ah u socota. Dhageyso erayada calaamadsan.", srcIdx: "Madd iyo qalqala waxaa laga soo qaatay liiska xeerarka ee Quran Lab (mfa-quran-hafs); xeerarka kale app-ka ayaa ka helay qoraalka. Waxay u qaadanaysaa inaad ku joogsato dhammaadka aayadda.", wordTitle: "Tajwiidka eraygan", wordNone: "Eraygan ma laha xeer tajwiid oo gaar ah. Xaraf walba ku akhri xarakadiisa.", srcRef: "Waxaa laga soo qaatay xogta tajwiidka ee Quran Lab (quran-tajweed-phonetics), iyo akhrinta app-ka ee qoraalka. Waxay u qaadanaysaa inaad ku joogsato dhammaadka aayadda.", srcText: "App-ka ayaa ka helay qoraalka, isagoo u qaadanaya inaad ku joogsato dhammaadka aayadda. Marka TajweedFormer shidan yahay, xogta tajwiidka ee Quran Lab ayaa sidoo kale la isticmaalaa.", counts: (c) => `Hay ${orList(c, "ama")} tiro`, heavy: "Halkan waa culus", light: "Halkan waa fudud", helper: "Caawimo toos ah, ma aha fatwo. La xaqiiji macallinkaaga." },
  ar: { title: "تعلّم", letters: "الحروف", harakat: "الحركات", tajweed: "التجويد", back: "رجوع", lettersLead: "اضغط على حرف لترى مخرجه وتسمعه.", harakatLead: "العلامات التي تبيّن كيف يُنطق كل حرف.", tajweedLead: "أحكام التلاوة، ولكل حكم أمثلة من القرآن.", showMe: "أرني", listen: "استمع", word: "كلمة", ayah: "آية", compare: (l) => `قارن مع ${l}`, prev: "السابق", next: "التالي", where: "المخرج", example: "استمع إلى مثال", open: "افتح الدرس", lessonFor: "درس لهذا الخطأ", vowelsTitle: "الحركات القصيرة", vowelsTip: "راجع الحركة: الفتحة بفتح الفم، والكسرة بخفض الفك، والضمة بضم الشفتين.", pairTitle: (a, b) => `${a} أم ${b}`, audioFail: "لم يُحمَّل التسجيل. تحقق من الإنترنت وحاول مرة أخرى.", foot: "رسوم الفم صُنعت لهذا التطبيق. تسجيل الكلمات: Quran.com. تسجيل الآيات: الحصري (المعلم) من EveryAyah.", fatha: "الفتحة", kasra: "الكسرة", damma: "الضمة", sukun: "السكون", playing: "جارٍ التشغيل…", ayahNote: "تُتلى الآية كاملة ببطء. انتبه إلى الكلمات المعلّمة.", srcIdx: "المدود والقلقلة من فهرس أحكام Quran Lab ‏(mfa-quran-hafs)، وبقية الأحكام استخرجها التطبيق من النص، على فرض الوقف في آخر الآية.", wordTitle: "التجويد في هذه الكلمة", wordNone: "لا حكم تجويد خاصًا في هذه الكلمة. اقرأ كل حرف بحركته.", srcRef: "من بيانات التجويد لدى Quran Lab ‏(quran-tajweed-phonetics) مع قراءة التطبيق للنص، على فرض الوقف في آخر الآية.", srcText: "استخرجه التطبيق من النص على فرض الوقف في آخر الآية. وعند تشغيل TajweedFormer تُستعمل بيانات Quran Lab أيضًا.", counts: (c) => `يُمد ${orList(c, "أو")} حركات`, heavy: "مفخّمة هنا", light: "مرقّقة هنا", helper: "مساعدة آلية وليست حكمًا شرعيًا. راجع معلّمك." },
};
const HARAKA_MARK = { fatha: "\u064e", kasra: "\u0650", damma: "\u064f", sukun: "\u0652" };
const HAMZA_SEAT = { fatha: "أ", kasra: "إ", damma: "أ", sukun: "أ" };
const lipsFor = { fatha: "fatha", kasra: "kasra", damma: "damma", sukun: "sukun" };
const needsAyah = (ex) => (ex.k || 1) > 1 || ex.n === 2;
const isMark = (c) => /[\u064b-\u0655\u0670\u06d6-\u06ed]/.test(c);

export function initLearn({ $, getLang, getQuran, show, pauseOthers = () => {} }) {
  const L = () => STR[getLang()] || STR.en;
  const tx = (o) => (o ? o[getLang()] || o.en : "");
  const audio = new Audio(); audio.preload = "auto";
  let playingBtn = null, active = [];
  const stopAnims = () => { for (const m of active) m.stop?.(); };
  function stopAudio() { audio.pause(); if (playingBtn) playingBtn.classList.remove("playing"); playingBtn = null; }

  // Play one example: its word, or the whole ayah when the word isn't the first one. The mouth moves with it.
  function play(ex, btn, onStart) {
    pauseOthers(); stopAudio();
    const tryUrls = needsAyah(ex) ? [ayahUrl(ex.s, ex.a)] : [wordUrl(ex.s, ex.a), ayahUrl(ex.s, ex.a)];
    let i = 0;
    playingBtn = btn; btn?.classList.add("playing");
    const go = () => {
      audio.src = tryUrls[i];
      audio.onended = () => { btn?.classList.remove("playing"); if (playingBtn === btn) playingBtn = null; };
      audio.onerror = () => { if (++i < tryUrls.length) go(); else { btn?.classList.remove("playing"); note(btn, L().audioFail); } };
      audio.play().then(() => onStart?.()).catch(() => { btn?.classList.remove("playing"); });
    };
    go();
  }
  function note(btn, msg) {
    const row = btn?.closest(".lnEx"); if (!row) return;
    let n = row.querySelector(".lnErr"); if (!n) { n = h("p", { class: "lnErr hint small" }); row.append(n); }
    n.textContent = msg;
  }
  // The example word, with the letter (and its marks) or the rule's words marked.
  function exText(ex) {
    if (needsAyah(ex)) {
      // Show the ayah with the example words marked.
      const ws = (getQuran()?.[ex.s - 1]?.[ex.a - 1] || ex.w).split(" ");
      const k = ex.k || 1, n = ex.n || 1;
      return h("span", { class: "lnAr", lang: "ar", dir: "rtl" }, ...ws.flatMap((w, i) => [i ? " " : null, i + 1 >= k && i + 1 < k + n ? h("mark", { text: w }) : w]));
    }
    if (ex.i != null) {
      const w = ex.w; let end = ex.i + 1; while (end < w.length && isMark(w[end])) end++;
      return h("span", { class: "lnAr", lang: "ar", dir: "rtl" }, w.slice(0, ex.i), h("mark", { text: w.slice(ex.i, end) }), w.slice(end));
    }
    return h("span", { class: "lnAr", lang: "ar", dir: "rtl" }, h("mark", { text: ex.w }));
  }
  function exRow(ex, mouthMove, label) {
    const ayahPlay = needsAyah(ex);
    const btn = h("button", { class: "lnPlay ic ic-play", "aria-label": L().listen });
    btn.addEventListener("click", () => play(ex, btn, mouthMove));
    return h("div", { class: "lnEx" },
      label ? h("span", { class: "lnExLab" }, label) : null,
      exText(ex),
      h("span", { class: "lnRef" }, `${ex.s}:${ex.a}`),
      btn,
      ayahPlay ? h("p", { class: "hint small lnNote", text: L().ayahNote }) : null);
  }

  // ---------- views ----------
  let tab = "letters";
  const body = () => $("lnBody");
  const fill = (...kids) => body().replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
  function header(title, onBack) {
    $("lnTitle").textContent = title;
    $("lnBack").onclick = onBack;
  }
  function tabs() {
    const bar = $("lnTabs"); bar.replaceChildren(...["letters", "harakat", "tajweed"].map((k) => h("button", { class: tab === k ? "on" : "", onclick: () => { tab = k; home(); } }, L()[k])));
  }
  function open(where) {
    stopAudio(); stopAnims(); show("learn");
    if (where?.letter) return letter(where.letter);
    if (where?.tab) tab = where.tab;
    home();
  }
  function home() {
    stopAudio(); stopAnims(); active = [];
    header(L().title, () => { stopAudio(); show("setup"); });
    $("lnTabs").classList.remove("hidden"); tabs();
    $("lnFoot").textContent = L().foot;
    if (tab === "letters") return lettersView();
    if (tab === "harakat") return harakatView();
    return tajweedView();
  }
  function lettersView() {
    const map = sideMouth({ label: L().letters }); active.push(map);
    const parts = AREAS.filter(([a]) => LETTERS.some((x) => PLACES[x.place].area === a)).map(([area, name]) =>
      h("div", { class: "lnArea" }, h("h3", { class: "azSec" }, tx(name)),
        h("div", { class: "lnGrid" }, ...LETTERS.filter((x) => PLACES[x.place].area === area).map((x) =>
          h("button", { class: "lnTile" + (x.q.includes("h") ? " heavy" : ""), lang: "ar", onclick: () => letter(x.l),
            onpointerenter: () => map.show(x.place, { heavy: x.q.includes("h") }) }, h("b", { text: x.l }), h("small", { text: getLang() === "ar" ? x.ar : x.en }))))));
    fill(h("p", { class: "hint", text: L().lettersLead }), h("div", { class: "lnMapWrap" }, map.el), ...parts);
    map.say("jawf", { times: 1 });
  }
  function qualChips(x) {
    const qs = [...x.q].filter((c) => QUAL[c]); if (!qs.length) qs.push("light");
    return h("div", { class: "lnChips" }, ...qs.map((c) => h("span", { class: "lnChip q-" + c, text: tx(QUAL[c]) })));
  }
  function letter(l) {
    stopAudio(); stopAnims(); active = [];
    const i = LETTERS.findIndex((x) => x.l === l), x = LETTERS[i]; if (!x) return home();
    show("learn"); $("lnTabs").classList.add("hidden");
    header(`${x.l}  ${getLang() === "ar" ? x.ar : x.en}`, () => { tab = "letters"; home(); });
    const heavy = x.q.includes("h");
    const side = sideMouth({ label: tx(PLACES[x.place]) }), lips = frontLips({ label: L().harakat }); active.push(side, lips);
    const ex = EX.letters[l] || {};
    const rows = ["fatha", "kasra", "damma", "sukun"].filter((k) => ex[k]?.length).map((k) => {
      const mark = (l === "ء" ? HAMZA_SEAT[k] : l) + HARAKA_MARK[k];
      return h("div", { class: "lnHk" }, h("div", { class: "lnHkHead" }, h("span", { class: "lnBig", lang: "ar", text: mark }), h("b", { text: L()[k] }),
        h("button", { class: "lnShow", onclick: () => { side.say(x.place, { heavy, times: 1 }); lips.say(lipsFor[k], { times: 1 }); } }, L().showMe)),
        ...ex[k].map((e) => exRow(e, () => { side.say(x.place, { heavy, times: 1, hold: 500 }); lips.say(lipsFor[k], { times: 1, hold: 500 }); })));
    });
    const pairs = Object.values(PAIRS).filter(([a, b]) => a === l || b === l);
    const nav = h("div", { class: "lnNav" },
      i > 0 ? h("button", { onclick: () => letter(LETTERS[i - 1].l) }, `${L().prev}  ${LETTERS[i - 1].l}`) : h("span"),
      i < LETTERS.length - 1 ? h("button", { onclick: () => letter(LETTERS[i + 1].l) }, `${LETTERS[i + 1].l}  ${L().next}`) : h("span"));
    fill(
      h("article", { class: "lnCard" },
        h("div", { class: "lnHero" }, h("span", { class: "lnLetter", lang: "ar", text: x.l }), h("div", { class: "lnViews" }, side.el, lips.el)),
        h("button", { class: "primary ic ic-play lnSay", onclick: () => side.say(x.place, { heavy }) }, L().showMe),
        h("h3", { class: "azSec" }, L().where), h("p", { text: tx(PLACES[x.place]) }), qualChips(x)),
      ...rows,
      pairs.length ? h("div", { class: "lnPairs" }, ...pairs.map(([a, b]) => { const o = a === l ? b : a; const key = Object.keys(PAIRS).find((k) => PAIRS[k][0] === a && PAIRS[k][1] === b); return h("button", { onclick: () => pair(key) }, L().compare(o)); })) : null,
      nav);
    side.say(x.place, { heavy });
    window.scrollTo?.(0, 0);
  }
  function pair(key, into) {
    const [a, b, tip] = PAIRS[key];
    const la = LETTERS.find((x) => x.l === a), lb = LETTERS.find((x) => x.l === b);
    const ma = sideMouth({ small: true, label: a }), mb = sideMouth({ small: true, label: b }); active.push(ma, mb);
    const col = (x, m) => h("div", { class: "lnPairCol" }, h("span", { class: "lnLetter small", lang: "ar", text: x.l }), m.el,
      h("button", { class: "lnShow", onclick: () => m.say(x.place, { heavy: x.q.includes("h"), times: 1 }) }, L().showMe),
      ...(EX.letters[x.l]?.fatha || []).slice(0, 1).map((e) => exRow(e, () => m.say(x.place, { heavy: x.q.includes("h"), times: 1, hold: 500 }))));
    const el = h("article", { class: "lnCard" }, h("div", { class: "lnPair" }, col(la, ma), col(lb, mb)), h("p", { text: tx(tip) }),
      h("div", { class: "lnNav" }, h("button", { onclick: () => letter(a) }, a), h("button", { onclick: () => letter(b) }, b)));
    if (into) return el;
    stopAudio(); show("learn"); $("lnTabs").classList.add("hidden");
    header(L().pairTitle(a, b), () => letter(a));
    fill(el);
    ma.say(la.place, { heavy: la.q.includes("h") }); setTimeout(() => mb.say(lb.place, { heavy: lb.q.includes("h") }), 1500);
  }
  function harakaCard(x, openNow = false) {
    const lips = frontLips({ label: tx({ en: x.en[0], so: x.so[0], ar: x.ar[0] }) }); active.push(lips);
    const exs = EX.rules[x.id] || [];
    const card = h("article", { class: "lnCard lnRuleCard" },
      h("div", { class: "lnRuleHead" }, h("span", { class: "lnBig", lang: "ar", text: x.mark }), h("h3", { text: (x[getLang()] || x.en)[0] })),
      h("div", { class: "lnViews one" }, lips.el),
      h("p", { text: (x[getLang()] || x.en)[1] }),
      h("button", { class: "lnShow", onclick: () => lips.say(x.lips) }, L().showMe),
      ...exs.map((e) => exRow(e, () => lips.say(x.lips, { times: 1, hold: 500 }))));
    if (openNow) lips.say(x.lips);
    return card;
  }
  function harakatView() {
    fill(h("p", { class: "hint", text: L().harakatLead }), ...HARAKAT.map((x) => harakaCard(x)));
  }
  function ruleCard(id, openNow = false) {
    const r = RULES[id]; const tt = r[getLang()] || r.en;
    const side = sideMouth({ label: tt[0] }); active.push(side);
    const lips = r.lips ? frontLips({ label: tt[0] }) : null; if (lips) active.push(lips);
    const move = () => { side.say(r.place, { heavy: !!r.heavy, times: 1 }); lips?.say(r.lips, { times: 1 }); };
    const exs = r.ex.flatMap((k) => (EX.rules[k] || []).slice(0, r.ex.length > 1 ? 2 : 3));
    const card = h("article", { class: "lnCard lnRuleCard" },
      h("h3", { text: tt[0] }),
      h("div", { class: "lnViews" + (lips ? "" : " one") }, side.el, lips?.el),
      h("p", { text: tt[1] }),
      h("button", { class: "lnShow", onclick: move }, L().showMe),
      ...exs.map((e) => exRow(e, () => { side.say(r.place, { heavy: !!r.heavy, times: 1, hold: 600 }); lips?.say(r.lips, { times: 1, hold: 600 }); })));
    if (openNow) move(); else side.show(r.place, { heavy: !!r.heavy });
    return card;
  }
  function tajweedView() {
    fill(h("p", { class: "hint", text: L().tajweedLead }), ...RULE_GROUPS.map((g) => {
      const d = h("details", { class: "lnGroup" }, h("summary", {}, tx(g)));
      d.addEventListener("toggle", () => { if (d.open && d.children.length === 1) d.append(...g.rules.map((id) => ruleCard(id))); }, { once: false });
      return d;
    }));
  }

  // ---------- the lesson under the correction ----------
  // focusCls: for each word to correct, the kinds of mistakes heard. Returns an element, or null.
  function correctionCard(focusCls) {
    const seen = new Set(), lessons = [];
    for (const list of focusCls) for (const c of list) { const ls = lessonFor(c); if (!ls) continue; const key = ls.kind + ":" + (ls.id || ""); if (!seen.has(key)) { seen.add(key); lessons.push(ls); } }
    if (!lessons.length) return null;
    const ls = lessons[0];
    let title = "", tip = "", visual = null, demo = () => {}, ex = null, openIt = () => {};
    if (ls.kind === "pair") {
      const [a, b, t] = PAIRS[ls.id]; title = L().pairTitle(a, b); tip = tx(t);
      const la = LETTERS.find((x) => x.l === a), lb = LETTERS.find((x) => x.l === b);
      const ma = sideMouth({ small: true, label: a }), mb = sideMouth({ small: true, label: b });
      visual = h("div", { class: "lnPair mini" }, h("div", { class: "lnPairCol" }, h("span", { class: "lnLetter small", lang: "ar", text: a }), ma.el), h("div", { class: "lnPairCol" }, h("span", { class: "lnLetter small", lang: "ar", text: b }), mb.el));
      demo = () => { ma.say(la.place, { heavy: la.q.includes("h"), times: 1 }); setTimeout(() => mb.say(lb.place, { heavy: lb.q.includes("h"), times: 1 }), 1300); };
      ex = EX.letters[a]?.fatha?.[0]; openIt = () => sheet(title, pair(ls.id, true));
    } else if (ls.kind === "vowels") {
      title = L().vowelsTitle; tip = L().vowelsTip;
      const ms = ["fatha", "kasra", "damma"].map((k) => [k, frontLips({ small: true, label: L()[k] })]);
      visual = h("div", { class: "lnVowels" }, ...ms.map(([k, m]) => h("div", {}, m.el, h("small", { text: L()[k] }))));
      demo = () => ms.forEach(([k, m], i) => setTimeout(() => m.say(k, { times: 1 }), i * 900));
      ex = EX.rules.fatha?.[0]; openIt = () => { closeSheet(); sheet(L().harakat, h("div", {}, ...HARAKAT.slice(0, 4).map((x) => harakaCard(x)))); };
    } else if (ls.kind === "haraka") {
      const x = HARAKAT.find((y) => y.id === ls.id); const tt = x[getLang()] || x.en; title = tt[0]; tip = tt[1];
      const m = frontLips({ small: true, label: title }); visual = m.el; demo = () => m.say(x.lips); ex = EX.rules[x.id]?.[0];
      openIt = () => sheet(title, harakaCard(x, true));
    } else {
      const r = RULES[ls.id]; const tt = r[getLang()] || r.en; title = tt[0]; tip = tt[1];
      const m = sideMouth({ small: true, label: title }); visual = m.el; demo = () => m.say(r.place, { heavy: !!r.heavy });
      ex = (EX.rules[r.ex[0]] || [])[0]; openIt = () => sheet(title, ruleCard(ls.id, true));
    }
    const exBtn = ex ? h("button", { class: "ic ic-play" }, L().example) : null;
    exBtn?.addEventListener("click", () => { play(ex, exBtn, demo); });
    const card = h("div", { class: "lnFix", role: "group", "aria-label": L().lessonFor },
      h("p", { class: "lnFixHead" }, h("small", { text: L().lessonFor }), h("b", { text: title })),
      h("div", { class: "lnFixBody" }, visual, h("p", { text: tip })),
      ex ? h("div", { class: "lnFixEx" }, exText(ex)) : null,
      h("div", { class: "lnFixBtns" }, exBtn, h("button", { class: "ic ic-book", onclick: () => { pauseOthers(); openIt(); } }, L().open)));
    setTimeout(demo, 400);
    return card;
  }
  function sheet(title, content) {
    $("lnSheetTitle").textContent = title; $("lnSheetBody").replaceChildren(content);
    $("lnSheet").classList.remove("hidden"); document.body.classList.add("pkOpen");
  }
  function closeSheet() { stopAudio(); $("lnSheet").classList.add("hidden"); document.body.classList.remove("pkOpen"); }
  $("lnSheetBg").addEventListener("click", closeSheet); $("lnSheetClose").addEventListener("click", closeSheet);

  // ---------- tap a word: its tajweed rules ----------
  function wordSheet({ ws, k, prevWord, refWord, idxCodes }) {
    const rules = rulesForWord(ws, k, prevWord, refWord, idxCodes);
    const items = rules.map((r) => {
      const src = r.kind === "haraka" ? HARAKAT.find((x) => x.id === r.id) : RULES[r.id]; if (!src) return null;
      const tt = src[getLang()] || src.en;
      const note = r.note === "heavy" ? L().heavy : r.note === "light" ? L().light : r.note ? L().counts(r.note) : null;
      const more = h("div", { class: "lnWordMore" });
      const btn = h("button", { class: "ic ic-book" }, L().open);
      btn.addEventListener("click", () => { btn.remove(); more.append(r.kind === "haraka" ? harakaCard(src, true) : ruleCard(r.id, true)); });
      return h("div", { class: "lnWordRule" }, h("b", { text: tt[0] }), note ? h("span", { class: "lnChip q-h", text: note }) : null, h("p", { text: tt[1] }), btn, more);
    }).filter(Boolean);
    const body = h("div", { class: "lnWordSheet" },
      h("p", { class: "lnWordAr", lang: "ar", dir: "rtl", text: ws[k - 1] }),
      ...(items.length ? items : [h("p", { text: L().wordNone })]),
      h("p", { class: "hint small", text: refWord ? L().srcRef : idxCodes != null ? L().srcIdx : L().srcText }),
      h("p", { class: "hint small", text: L().helper }));
    sheet(L().wordTitle, body);
    return rules;
  }

  return { open, close() { stopAudio(); stopAnims(); }, correctionCard, wordSheet, refresh() { if (!$("learn").classList.contains("hidden")) home(); }, stopAudio };
}
