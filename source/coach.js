// Voice coach: recite an ayah, then see word by word where your length, pitch and pace differ from a
// reciter's, and hear both. Also an estimate of the maqam. Everything runs on the phone.
import { h } from "./ui.js";
import { features, compare, maqamOf, resample, RATE, HOP, WIN, FRAME_MS, MAQAMAT, median } from "./coach-core.js";
import { hasTimings, timings, follow } from "./follow.js";

const pad = (n) => String(n).padStart(3, "0");
// The same recordings the app plays (EveryAyah). If the browser may not read one for measuring, the copy
// on alquran.cloud's CDN is tried (numbered by ayah across the whole Quran).
const CDN = { Alafasy_128kbps: "ar.alafasy", Husary_128kbps: "ar.husary", Minshawy_Murattal_128kbps: "ar.minshawi", Abdul_Basit_Murattal_192kbps: "ar.abdulbasitmurattal", "Abdurrahmaan_As-Sudais_192kbps": "ar.abdurrahmaansudais" };
export const sources = (reciter, s, a, globalNo) => [
  { url: `https://everyayah.com/data/${reciter}/${pad(s)}${pad(a)}.mp3`, name: "EveryAyah" },
  ...(CDN[reciter] && globalNo ? [{ url: `https://cdn.islamic.network/quran/audio/128/${CDN[reciter]}/${globalNo}.mp3`, name: "alquran.cloud", other: true }] : []),
];
const MADD_COUNTS = { A: "2/4/6", F: "4/5", T: "4/5", P: "4/5/6", L: "6", Y: "2/4/6" };
const orList = (c, or) => { const p = String(c).split("/"); return p.length > 1 ? `${p.slice(0, -1).join(", ")} ${or} ${p.at(-1)}` : p[0]; };
const times = (x) => (x >= 2.75 ? "3" : x >= 2.25 ? "2½" : x >= 1.75 ? "2" : "1½");

const NAMES = {
  en: { bayat: "Bayati", rast: "Rast", hijaz: "Hijaz", saba: "Saba", nahawand: "Nahawand", kurd: "Kurd", ajam: "Ajam", sikah: "Sikah" },
  ar: { bayat: "بياتي", rast: "رست", hijaz: "حجاز", saba: "صبا", nahawand: "نهاوند", kurd: "كرد", ajam: "عجم", sikah: "سيكاه" },
};
const ABOUT = {
  en: { bayat: "Warm and calm. Many reciters open and close with it.", rast: "Bright and steady. Its third note sits between a Western major and minor third.", hijaz: "A wide gap between its second and third notes gives it a longing sound.", saba: "Its low fourth note gives it a tender, sad sound.", nahawand: "Close to the Western minor scale. Soft and gentle.", kurd: "Begins with a small half step. Plain and heartfelt.", ajam: "Close to the Western major scale. Bright and clear.", sikah: "Begins on a note between two piano keys. Often used for short, moving phrases." },
  so: { bayat: "Diiran oo deggan. Akhristayaal badan ayaa ku bilaaba kuna dhammeeya.", rast: "Ifaya oo deggan. Codkiisa saddexaad wuxuu u dhexeeyaa weyn iyo yar.", hijaz: "Farqiga ballaaran ee u dhexeeya codka labaad iyo saddexaad ayaa siiya dareen xiiso iyo tiiraanyo leh.", saba: "Codkiisa afraad oo hooseeya ayaa siiya dhawaaq jilicsan oo murugo leh.", nahawand: "Wuxuu u dhow yahay miisaanka yar ee reer galbeedka. Jilicsan oo degan.", kurd: "Wuxuu ku bilaabmaa tallaabo yar. Fudud oo qalbiga ka imaanaya.", ajam: "Wuxuu u dhow yahay miisaanka weyn ee reer galbeedka. Ifaya oo cad.", sikah: "Wuxuu ku bilaabmaa cod u dhexeeya laba fure. Inta badan erayo gaagaaban oo dareen leh." },
  ar: { bayat: "دافئ هادئ، ويفتتح به كثير من القرّاء ويختمون.", rast: "مشرق ثابت، وثالثته بين الكبيرة والصغيرة.", hijaz: "بُعد واسع بين درجته الثانية والثالثة يعطيه صوت الحنين.", saba: "رابعته المنخفضة تعطيه صوتًا رقيقًا حزينًا.", nahawand: "قريب من السلّم الصغير الغربي، ليّن هادئ.", kurd: "يبدأ بنصف درجة صغيرة، بسيط صادق.", ajam: "قريب من السلّم الكبير الغربي، مشرق واضح.", sikah: "يبدأ من درجة بين مفتاحين، ويُستعمل غالبًا في الجمل القصيرة المؤثرة." },
};

const STR = {
  en: {
    title: "Voice coach", back: "Back", lead: "Recite one ayah, then see word by word where your length, pitch and pace differ from the reciter's. Your voice stays on your phone.",
    surah: "Surah", ayah: "Ayah", reciter: "Compare with", hear: "Hear the reciter", rec: "Record my recitation", stop: "Stop and check", again: "Try again", demo: (n) => `See an example with ${n}'s voice`,
    loading: "Getting the reciter's recording…", measuring: "Measuring…", listening: "Recording. Recite the ayah, then tap Stop and check.",
    noMic: "The microphone didn't start. Allow it for this site and try again.", noLoad: "The reciter's recording couldn't be measured here. Check the internet and try again.",
    tooShort: "That was too short to measure. Recite the whole ayah.", noVoice: "I couldn't hear a clear voice. Recite a little louder, close to the phone, in a quiet place.", noMatch: "Your recitation didn't line up with the reciter's. Check that it's the same ayah.", noTimings: "This ayah has no word times for this reciter yet. Pick another reciter or ayah.",
    tajweed: "Tajweed (right or wrong)", style: "Style (closer to the reciter)", overall: "Overall", none: "Your length, pitch and pace are close to the reciter's on every word I could measure.",
    longer: (x) => `Hold this word longer. The reciter takes about ${x} times as long, after allowing for your pace.`,
    shorter: (x) => `Move through this word faster. You take about ${x} times as long as the reciter.`,
    madd: (c) => `This word has a madd (${c} counts). You held it much shorter than the reciter, so check that you give it its full length.`,
    higher: (a) => `Say this word ${a} higher, compared with the rest of your recitation.`, lower: (a) => `Say this word ${a} lower, compared with the rest of your recitation.`,
    little: "a little", more: "", much: "much",
    steadier: "Keep the note steadier on this word. Your voice wavers more than the reciter's.", fall: "Let your voice come down at the end of the ayah, as the reciter does.",
    fast: "You recited faster than the reciter. Slow down and give each madd its time.", slow: "You recited much slower than the reciter. That's fine while learning; the word notes allow for it.", flat: "The reciter's voice rises and falls more than yours. Let yours move with the words.",
    maybe: "Not sure", hearR: "Reciter", hearMe: "You", chart: "Pitch of each voice, word by word", chartR: "Reciter", chartMe: "You",
    maqam: "Maqam (an estimate)", mqR: (n) => `The reciter's notes fit ${n}.`, mqMe: (n) => `Yours fit ${n}.`, mqSame: "You are in the same maqam as the reciter.", mqOr: (a, b) => `${a} or ${b}`, mqShort: "Too little to tell.", mqHow: "Judged from the notes used and the note the ayah ends on. It can be wrong, above all on short ayahs and when the ayah doesn't end on the main note.",
    mqAbout: "About the maqamat", mqScale: "Hear the scale", mqNote: "Scholars differ on learning recitation by maqamat. Those who allow it set a condition: the letters, harakat and tajweed must never change for the melody. Ask your teacher.",
    src: (n) => `Reciter's recording from ${n}, measured on your phone.`, srcOther: "The word times were made on EveryAyah's copy, so they may be slightly off on this one.",
    helper: "Automatic help, not a ruling. Tajweed notes are checks, not verdicts.", demoNote: (n) => `Example: ${n}'s recitation is shown in place of yours.`,
  },
  so: {
    title: "Tababaraha codka", back: "Dib u noqo", lead: "Akhri hal aayad, kadibna eray eray u arag meesha dhererka, heerka codka iyo xawaaraha aad kaga duwan tahay akhristaha. Codkaagu taleefankaaga ayuu ku jiraa.",
    surah: "Suurad", ayah: "Aayad", reciter: "Barbar dhig", hear: "Dhageyso akhristaha", rec: "Duub akhrintayda", stop: "Jooji oo hubi", again: "Isku day mar kale", demo: (n) => `Tusaale ku arag codka ${n}`,
    loading: "Waxaa la soo qaadayaa duubista akhristaha…", measuring: "Waa la cabbirayaa…", listening: "Waa la duubayaa. Akhri aayadda, kadibna taabo Jooji oo hubi.",
    noMic: "Makarafoonku ma shidmin. U oggolow boggan oo isku day mar kale.", noLoad: "Duubista akhristaha halkan laguma cabbiri karo. Hubi internetka oo isku day mar kale.",
    tooShort: "Aad bay u gaaban tahay in la cabbiro. Akhri aayadda oo dhan.", noVoice: "Cod cad ma maqlin. Si yar kor ugu akhri, taleefanka u dhow, meel deggan.", noMatch: "Akhrintaadu lama jaan qaadin tan akhristaha. Hubi inay tahay isla aayaddii.", noTimings: "Aayaddan weli ma laha waqtiyada erayada ee akhristahan. Dooro akhriste ama aayad kale.",
    tajweed: "Tajwiid (sax ama khalad)", style: "Qaab (si aad ugu dhowaato akhristaha)", overall: "Guud ahaan", none: "Dhererkaaga, heerka codkaaga iyo xawaarahaagu waxay u dhow yihiin kuwa akhristaha eray kasta oo aan cabbiri karay.",
    longer: (x) => `Eraygan dheeree. Akhristuhu qiyaastii ${x} jeer ayuu ka dheeraystaa, marka xawaarahaaga la tixgeliyo.`,
    shorter: (x) => `Eraygan si dhakhso ah u dhaaf. Waxaad qaadataa qiyaastii ${x} jeer inta akhristuhu qaato.`,
    madd: (c) => `Eraygan madd ayuu leeyahay (${c} tiro). Aad ayaad uga gaabisay akhristaha, ee hubi inaad siiso dhererkiisa oo dhan.`,
    higher: (a) => `Eraygan ${a} kor ugu qaad, marka loo eego inta kale ee akhrintaada.`, lower: (a) => `Eraygan ${a} hoos ugu dhig, marka loo eego inta kale ee akhrintaada.`,
    little: "wax yar", more: "", much: "aad",
    steadier: "Eraygan codka ku xasili. Codkaagu wuu ka gariiraa kan akhristaha.", fall: "Codka hoos u dhig dhammaadka aayadda, sida akhristuhu sameeyo.",
    fast: "Waxaad u akhriday si ka dhakhso badan akhristaha. Tartiib u akhri oo madd kasta sii waqtigiisa.", slow: "Aad ayaad uga tartiib badnayd akhristaha. Taasi waa caadi marka la baranayo; faallooyinka erayadu way tixgeliyaan.", flat: "Codka akhristuhu wuu kaa kor iyo hoos badan yahay. Codkaaga u dhaqaaji erayada.",
    maybe: "Lama hubo", hearR: "Akhristaha", hearMe: "Adiga", chart: "Heerka cod kasta, eray eray", chartR: "Akhristaha", chartMe: "Adiga",
    maqam: "Maqaam (qiyaas)", mqR: (n) => `Codadka akhristuhu waxay ku habboon yihiin ${n}.`, mqMe: (n) => `Kuwaaguna waxay ku habboon yihiin ${n}.`, mqSame: "Adiga iyo akhristuhu isku maqaam baad tihiin.", mqOr: (a, b) => `${a} ama ${b}`, mqShort: "Aad bay u yar tahay in la kala sheego.", mqHow: "Waxaa laga qiyaasay codadka la isticmaalay iyo codka aayaddu ku dhammaato. Wuu khaldami karaa, gaar ahaan aayadaha gaagaaban iyo marka aayaddu aanay ku dhammaan codka ugu muhiimsan.",
    mqAbout: "Ku saabsan maqaamaadka", mqScale: "Dhageyso miisaanka", mqNote: "Culimadu way ku kala duwan yihiin barashada akhrinta maqaamaadka. Kuwa oggolaadaa waxay shardi ka dhigaan in xarfaha, xarakaadka iyo tajwiidka aan waligood loo beddelin laxanka. Weydii macallinkaaga.",
    src: (n) => `Duubista akhristaha waxaa laga keenay ${n}, waxaana lagu cabbiray taleefankaaga.`, srcOther: "Waqtiyada erayada waxaa lagu sameeyay nuqulka EveryAyah, markaa waxay noqon karaan kuwo yara khaldan halkan.",
    helper: "Caawimo toos ah, ma aha fatwo. Faallooyinka tajwiidku waa hubin, ma aha go'aan.", demoNote: (n) => `Tusaale: akhrinta ${n} ayaa halkii taada lagu muujiyay.`,
  },
  ar: {
    title: "مدرّب الصوت", back: "رجوع", lead: "اقرأ آية واحدة، ثم انظر كلمةً كلمة أين يختلف طولك وطبقة صوتك وسرعتك عن القارئ. يبقى صوتك على هاتفك.",
    surah: "السورة", ayah: "الآية", reciter: "قارن مع", hear: "استمع إلى القارئ", rec: "سجّل تلاوتي", stop: "أوقف وافحص", again: "حاول مرة أخرى", demo: (n) => `شاهد مثالًا بصوت ${n}`,
    loading: "جارٍ جلب تسجيل القارئ…", measuring: "جارٍ القياس…", listening: "جارٍ التسجيل. اقرأ الآية ثم اضغط أوقف وافحص.",
    noMic: "لم يعمل الميكروفون. اسمح به لهذا الموقع وحاول مرة أخرى.", noLoad: "تعذّر قياس تسجيل القارئ هنا. تحقق من الإنترنت وحاول مرة أخرى.",
    tooShort: "التسجيل أقصر من أن يُقاس. اقرأ الآية كاملة.", noVoice: "لم أسمع صوتًا واضحًا. اقرأ بصوت أعلى قليلًا وقريبًا من الهاتف في مكان هادئ.", noMatch: "لم تتطابق تلاوتك مع تلاوة القارئ. تأكد أنها الآية نفسها.", noTimings: "لا توجد أوقات كلمات لهذه الآية عند هذا القارئ بعد. اختر قارئًا أو آية أخرى.",
    tajweed: "التجويد (صواب أو خطأ)", style: "الأسلوب (للاقتراب من القارئ)", overall: "بشكل عام", none: "طولك وطبقة صوتك وسرعتك قريبة من القارئ في كل كلمة استطعت قياسها.",
    longer: (x) => `أطِل هذه الكلمة. يستغرق القارئ نحو ${x} أضعاف وقتك، بعد مراعاة سرعتك.`,
    shorter: (x) => `أسرِع في هذه الكلمة. تستغرق نحو ${x} أضعاف وقت القارئ.`,
    madd: (c) => `في هذه الكلمة مدّ (${c} حركات). مددته أقصر بكثير من القارئ، فتأكد أنك تعطيه حقه.`,
    higher: (a) => `ارفع صوتك ${a} في هذه الكلمة، مقارنة ببقية تلاوتك.`, lower: (a) => `اخفض صوتك ${a} في هذه الكلمة، مقارنة ببقية تلاوتك.`,
    little: "قليلًا", more: "", much: "كثيرًا",
    steadier: "ثبّت النغمة في هذه الكلمة، فصوتك يهتز أكثر من صوت القارئ.", fall: "اخفض صوتك في آخر الآية كما يفعل القارئ.",
    fast: "قرأت أسرع من القارئ. تمهّل وأعطِ كل مدّ حقه.", slow: "قرأت أبطأ بكثير من القارئ، ولا بأس بذلك أثناء التعلّم، فملاحظات الكلمات تراعيه.", flat: "صوت القارئ يعلو وينخفض أكثر من صوتك. دع صوتك يتحرك مع الكلمات.",
    maybe: "غير مؤكد", hearR: "القارئ", hearMe: "أنت", chart: "طبقة كل صوت، كلمةً كلمة", chartR: "القارئ", chartMe: "أنت",
    maqam: "المقام (تقدير)", mqR: (n) => `نغمات القارئ توافق ${n}.`, mqMe: (n) => `ونغماتك توافق ${n}.`, mqSame: "أنت على مقام القارئ نفسه.", mqOr: (a, b) => `${a} أو ${b}`, mqShort: "القدر أقل من أن يُحكم عليه.", mqHow: "يُقدَّر من النغمات المستعملة ومن النغمة التي تنتهي بها الآية. وقد يخطئ، خاصة في الآيات القصيرة وإذا لم تنتهِ الآية على درجة القرار.",
    mqAbout: "عن المقامات", mqScale: "استمع إلى السلّم", mqNote: "اختلف العلماء في تعلّم التلاوة بالمقامات، ومن أجازه اشترط ألا تتغير الحروف والحركات والتجويد لأجل اللحن. اسأل معلّمك.",
    src: (n) => `تسجيل القارئ من ${n}، ويُقاس على هاتفك.`, srcOther: "صُنعت أوقات الكلمات على نسخة EveryAyah، فقد تنحرف قليلًا في هذه النسخة.",
    helper: "مساعدة آلية وليست حكمًا. ملاحظات التجويد للتنبيه لا للحكم.", demoNote: (n) => `مثال: تُعرض تلاوة ${n} مكان تلاوتك.`,
  },
};

// Decode an audio file to 16 kHz mono.
async function decodeUrl(url) {
  const r = await fetch(url, { mode: "cors" });
  if (!r.ok) throw new Error("http " + r.status);
  const buf = await r.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try { const ab = await ctx.decodeAudioData(buf); return { samples: resample(ab.getChannelData(0), ab.sampleRate), rate: RATE }; } finally { ctx.close?.().catch?.(() => {}); }
}
async function loadReciter(reciter, s, a, globalNo, decode = decodeUrl) {
  let err = null;
  for (const src of sources(reciter, s, a, globalNo)) { try { const d = await decode(src.url); return { ...d, src }; } catch (e) { err = e; } }
  throw err || new Error("no source");
}

export function initCoach({ $, getLang, getQuran, getSurahs, surahName, show, reciterOptions, getRuleIdx, startRecording, pauseOthers = () => {}, decode, backTo = "setup" }) {
  const L = () => STR[getLang()] || STR.en;
  const mqName = (k) => (NAMES[getLang()] || NAMES.en)[k] || k;
  const root = $("coach");
  const player = new Audio(); player.preload = "auto";
  let S = { s: 1, a: 1, reciter: null, demo: null }, rec = null, last = null, stopFollow = null, playCtx = null, tok = 0, stopTimer = 0;
  const cache = new Map(); // reciter audio and features, by reciter/s/a

  const globalNo = (s, a) => { const su = getSurahs(); if (!su) return 0; let n = 0; for (let i = 0; i < s - 1; i++) n += su[i].c; return n + a; };
  const words = () => (getQuran()?.[S.s - 1]?.[S.a - 1] || "").split(" ");
  const recitersWithTimes = () => reciterOptions().filter((o) => hasTimings(o.value));
  const nameOf = (v) => recitersWithTimes().find((o) => o.value === v)?.label || v;

  function stopAll() {
    player.pause(); stopFollow?.(); stopFollow = null; clearTimeout(stopTimer);
    try { playCtx?.close(); } catch {} playCtx = null;
  }
  function close() { stopAll(); rec?.cancel?.(); rec = null; }

  function msg(text, kind = "") { const m = $("coMsg"); m.textContent = text || ""; m.className = "coMsg " + kind; }
  function wordSpans() { return [...$("coAyah").querySelectorAll(".w")]; }
  function drawAyah() {
    $("coAyah").replaceChildren(...words().flatMap((w, k) => [h("span", { class: "w", "data-k": k }, w), " "]));
  }
  function fillPickers() {
    const su = getSurahs() || [];
    $("coSurah").replaceChildren(...su.map((x, i) => h("option", { value: i + 1 }, getLang() === "ar" ? `${i + 1}. ${x.n}` : `${i + 1}. ${x.en} · ${x.n}`)));
    $("coSurah").value = S.s;
    fillAyahs();
    const rs = recitersWithTimes();
    $("coReciter").replaceChildren(...rs.map((o) => h("option", { value: o.value }, o.label)));
    if (!S.reciter || !rs.some((o) => o.value === S.reciter)) S.reciter = rs[0]?.value;
    $("coReciter").value = S.reciter;
    const other = rs.find((o) => o.value !== S.reciter);
    $("coDemo").textContent = L().demo(other?.label || "");
    $("coDemo").dataset.r = other?.value || "";
  }
  function fillAyahs() {
    const n = getSurahs()?.[S.s - 1]?.c || 7;
    $("coAyahNo").replaceChildren(...Array.from({ length: n }, (_, i) => h("option", { value: i + 1 }, String(i + 1))));
    if (S.a > n) S.a = 1;
    $("coAyahNo").value = S.a;
  }
  function labels() {
    const l = L();
    $("coTitle").textContent = l.title; $("coBack").textContent = l.back; $("coLead").textContent = l.lead;
    $("coSurahL").textContent = l.surah; $("coAyahL").textContent = l.ayah; $("coReciterL").textContent = l.reciter;
    $("coHear").textContent = l.hear; $("coRec").textContent = rec ? l.stop : l.rec; $("coHelper").textContent = l.helper;
  }

  async function reciterData(reciter) {
    const key = `${reciter}/${S.s}/${S.a}`;
    if (!cache.has(key)) cache.set(key, (async () => {
      const [segsAll, audio] = await Promise.all([timings(reciter, S.s), loadReciter(reciter, S.s, S.a, globalNo(S.s, S.a), decode)]);
      const F = features(audio.samples);
      let segs = segsAll?.[S.a] || null;
      // If this copy starts at a different place than the one the word times were made on, move the times.
      if (segs && audio.src.other) { const f0 = firstLoud(F); const shift = f0 * FRAME_MS - segs[0][2]; if (Math.abs(shift) > 250) segs = segs.map((g) => [g[0], g[1], g[2] + shift, g[3] + shift]); }
      return { F, segs, samples: audio.samples, src: audio.src };
    })().catch((e) => { cache.delete(key); throw e; }));
    return cache.get(key);
  }
  const firstLoud = (F) => { let f = 0; while (f < F.n && F.db[f] < F.top - 30) f++; return f; };

  function hear() {
    pauseOthers(); stopAll();
    player.src = sources(S.reciter, S.s, S.a, globalNo(S.s, S.a))[0].url;
    player.play().catch(() => {});
    stopFollow = follow(player, S.reciter, S.s, S.a, wordSpans);
  }
  function playReciterWord(seg) {
    pauseOthers(); stopAll();
    const u = sources(S.reciter, S.s, S.a, globalNo(S.s, S.a))[0].url;
    const go = () => { player.currentTime = Math.max(0, seg[2] / 1000 - 0.05); player.play().catch(() => {}); stopTimer = setTimeout(() => player.pause(), seg[3] - seg[2] + 250); };
    if (player.src !== u) { player.src = u; player.addEventListener("loadedmetadata", go, { once: true }); player.load?.(); } else go();
  }
  function playMine(samples, rate, s0, s1) {
    pauseOthers(); stopAll();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    playCtx = new AC();
    const part = samples.subarray(Math.max(0, s0), Math.min(samples.length, s1));
    const b = playCtx.createBuffer(1, Math.max(1, part.length), rate); b.getChannelData(0).set(part);
    const n = playCtx.createBufferSource(); n.buffer = b; n.connect(playCtx.destination); n.start();
  }

  async function toggleRec() {
    if (rec) return finishRec();
    pauseOthers(); stopAll(); S.demo = null;
    try { rec = await startRecording(); } catch { rec = null; msg(L().noMic, "bad"); return; }
    $("coRec").textContent = L().stop; $("coRec").classList.add("on"); $("coResult").replaceChildren(); msg(L().listening);
    reciterData(S.reciter).catch(() => {}); // start fetching while they recite
  }
  async function finishRec() {
    const r = rec; rec = null; $("coRec").textContent = L().rec; $("coRec").classList.remove("on");
    const take = await r.stop();
    await analyse({ samples: resample(take.samples, take.rate), rate: RATE });
  }
  async function demo() {
    const other = $("coDemo").dataset.r; if (!other) return;
    stopAll(); msg(L().loading);
    try { const d = await reciterData(other); S.demo = other; await analyse({ samples: d.samples, rate: RATE }, nameOf(other)); }
    catch { msg(L().noLoad, "bad"); }
  }

  async function analyse(take, demoName = null) {
    const my = ++tok; msg(L().loading);
    let R;
    try { R = await reciterData(S.reciter); } catch { if (my === tok) msg(L().noLoad, "bad"); return; }
    if (my !== tok) return;
    if (!R.segs) { msg(L().noTimings, "bad"); return; }
    msg(L().measuring);
    await new Promise((r) => setTimeout(r, 30));
    const FL = features(take.samples);
    const codes = await getRuleIdx?.(S.s, S.a).catch?.(() => null);
    const madd = {}; for (const c of String(codes || "").split(/\s+/)) { const m = /^(\d+)([A-Z])$/.exec(c); if (m) madd[+m[1]] = m[2]; }
    const res = compare(R.F, R.segs, FL, { nWords: words().length, madd });
    if (my !== tok) return;
    if (!res.ok) { msg(L()[{ too_short: "tooShort", no_voice: "noVoice", no_match: "noMatch", no_timings: "noTimings" }[res.reason]] || L().noMatch, "bad"); return; }
    msg("");
    const mq = { r: maqamOf(R.F, res.spans.r0, res.spans.r1), me: maqamOf(FL, res.spans.l0, res.spans.l1) };
    last = { res, R, FL, take, madd, mq, demoName };
    render();
  }

  // ---- results ----
  function amountWord(d) { const a = Math.abs(d); return a > 7 ? L().much : a > 4 ? L().more : L().little; }
  function noteText(n) {
    const l = L();
    if (n.kind === "longer") return l.longer(times(1 / Math.max(0.2, n.amount)));
    if (n.kind === "shorter") return l.shorter(times(n.amount));
    if (n.kind === "madd") { let c = "2"; for (let q = n.k; q < n.k2; q++) if (last.madd[q + 1] && MADD_COUNTS[last.madd[q + 1]]) c = MADD_COUNTS[last.madd[q + 1]]; return l.madd(orList(c, getLang() === "ar" ? "أو" : getLang() === "so" ? "ama" : "or")); }
    if (n.kind === "higher") return l.higher(amountWord(n.amount)).replace(/\s+/g, " ");
    if (n.kind === "lower") return l.lower(amountWord(n.amount)).replace(/\s+/g, " ");
    if (n.kind === "steadier") return l.steadier;
    if (n.kind === "fall") return l.fall;
    return "";
  }
  function wordOf(n) { const ws = words(); return ws.slice(n.k, n.k2).join(" "); }
  function noteRow(n) {
    const l = L(), { res, take } = last;
    const w = res.words.find((x) => x.k === n.k);
    const seg = [w.k, w.k2, w.r.s * FRAME_MS, (w.r.e + 1) * FRAME_MS];
    const mine = h("button", { class: "coPlay ic ic-mic", type: "button" }, l.hearMe);
    mine.onclick = () => playMine(take.samples, take.rate, w.l.s * HOP, (w.l.e + 1) * HOP + WIN);
    const theirs = h("button", { class: "coPlay ic ic-headphones", type: "button" }, l.hearR);
    theirs.onclick = () => playReciterWord(seg);
    const row = h("div", { class: "coNote" + (n.sure ? "" : " unsure"), "data-kind": n.kind, "data-k": n.k },
      h("div", { class: "coWord", lang: "ar", dir: "rtl" }, wordOf(n)),
      h("p", {}, n.sure ? null : h("b", { class: "coMaybe" }, l.maybe + ": "), noteText(n)),
      h("div", { class: "coBtns" }, theirs, mine));
    row.addEventListener("mouseenter", () => mark(n.k, n.k2));
    return row;
  }
  function mark(k, k2) { wordSpans().forEach((el, i) => el.classList.toggle("coOn", i >= k && i < k2)); }
  function render() {
    if (!last) return;
    const l = L(), { res, mq } = last;
    const taj = res.notes.filter((n) => n.group === "tajweed");
    const sty = res.notes.filter((n) => n.group === "style").slice(0, 5);
    const spans = wordSpans();
    spans.forEach((el) => el.classList.remove("coT", "coS"));
    for (const n of taj) for (let q = n.k; q < n.k2; q++) spans[q]?.classList.add("coT");
    for (const n of sty) for (let q = n.k; q < n.k2; q++) spans[q]?.classList.add("coS");
    const ov = [];
    if (res.overall.fast) ov.push(l.fast); else if (res.overall.slow) ov.push(l.slow);
    if (res.overall.flat) ov.push(l.flat);
    const again = h("button", { class: "ic ic-redo", type: "button", id: "coAgain" }, l.again);
    again.onclick = () => { $("coResult").replaceChildren(); last = null; spans.forEach((el) => el.classList.remove("coT", "coS", "coOn")); toggleRec(); };
    $("coResult").replaceChildren(...[
      last.demoName ? h("p", { class: "hint small coDemoNote" }, l.demoNote(last.demoName)) : null,
      taj.length ? h("h3", {}, l.tajweed) : null, ...taj.map(noteRow),
      sty.length ? h("h3", {}, l.style) : null, ...sty.map(noteRow),
      ov.length ? h("h3", {}, l.overall) : null, ...ov.map((t) => h("p", { class: "coOver" }, t)),
      !taj.length && !sty.length && !ov.length ? h("p", { class: "coGood" }, l.none) : null,
      chart(),
      maqamBox(mq),
      h("p", { class: "hint small" }, l.src(last.R.src.name) + (last.R.src.other ? " " + l.srcOther : "")),
      again,
    ].filter(Boolean));
  }
  // Pitch of both voices on the reciter's time line, each relative to its own middle note.
  function chart() {
    const { res, R, FL } = last, { r0, r1 } = res.spans, W = 320, H = 120, top = 8, rng = 9;
    const x = (f) => ((f - r0) / Math.max(1, r1 - r0)) * W, y = (st) => H / 2 - (Math.max(-rng, Math.min(rng, st)) / rng) * (H / 2 - top);
    const line = (get) => { let d = "", pen = false; for (let f = r0; f <= r1; f += 2) { const v = get(f); if (Number.isNaN(v)) { pen = false; continue; } d += (pen ? "L" : "M") + x(f).toFixed(1) + " " + y(v).toFixed(1); pen = true; } return d; };
    const NS = "http://www.w3.org/2000/svg", el = (t, a) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "coChart", role: "img", "aria-label": L().chart });
    for (const w of res.words) svg.append(el("line", { x1: x(w.r.s), x2: x(w.r.s), y1: 0, y2: H, class: "coGrid" }));
    svg.append(el("path", { d: line((f) => R.F.pitch[f] - res.overall.rMid), class: "coLineR" }));
    svg.append(el("path", { d: line((f) => FL.pitch[res.map[f - r0]] - res.overall.lMid), class: "coLineMe" }));
    return h("figure", { class: "coFig" }, h("figcaption", {}, L().chart, " ", h("span", { class: "coKeyR" }, L().chartR), " ", h("span", { class: "coKeyMe" }, L().chartMe)), svg);
  }
  function maqamBox(mq) {
    const l = L();
    const say = (m) => (!m ? l.mqShort : m.level === "low" ? l.mqOr(mqName(m.name), mqName(m.second)) : mqName(m.name));
    const lines = [h("p", {}, l.mqR(say(mq.r)), " ", mq.me ? l.mqMe(say(mq.me)) : "")];
    if (mq.r && mq.me && mq.r.name === mq.me.name && mq.r.level !== "low" && mq.me.level !== "low") lines.push(h("p", {}, l.mqSame));
    const keys = [...new Set([mq.r?.name, mq.me?.name].filter(Boolean))];
    const tonicMe = mq.me ? 440 * 2 ** (mq.me.tonic / 12) : null, tonicR = mq.r ? 440 * 2 ** (mq.r.tonic / 12) : null;
    const about = h("details", { class: "coAbout" }, h("summary", {}, l.mqAbout),
      ...Object.keys(MAQAMAT).map((k) => {
        const b = h("button", { class: "coPlay ic ic-play", type: "button" }, l.mqScale);
        b.onclick = () => playScale(k, tonicMe || tonicR || 196);
        return h("div", { class: "coMq" + (keys.includes(k) ? " on" : ""), "data-m": k }, h("b", {}, mqName(k)), h("p", {}, (ABOUT[getLang()] || ABOUT.en)[k]), b);
      }),
      h("p", { class: "hint small" }, l.mqNote));
    return h("div", { class: "coMaqam" }, h("h3", {}, l.maqam), ...lines, h("p", { class: "hint small" }, l.mqHow), about);
  }
  function playScale(k, tonicHz) {
    pauseOthers(); stopAll();
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    while (tonicHz > 330) tonicHz /= 2; while (tonicHz < 110) tonicHz *= 2;
    playCtx = new AC(); const c = playCtx, T = [...MAQAMAT[k], 24], t0 = c.currentTime + 0.05;
    T.forEach((q, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.value = tonicHz * 2 ** (q / 24);
      g.gain.setValueAtTime(0, t0 + i * 0.5); g.gain.linearRampToValueAtTime(0.25, t0 + i * 0.5 + 0.04); g.gain.linearRampToValueAtTime(0, t0 + i * 0.5 + 0.48);
      o.connect(g); g.connect(c.destination); o.start(t0 + i * 0.5); o.stop(t0 + i * 0.5 + 0.5);
    });
  }

  function change() { stopAll(); tok++; last = null; $("coResult").replaceChildren(); msg(""); drawAyah(); }
  $("coBack").addEventListener("click", () => { close(); show(backTo); });
  $("coSurah").addEventListener("change", () => { S.s = +$("coSurah").value; S.a = 1; fillAyahs(); change(); });
  $("coAyahNo").addEventListener("change", () => { S.a = +$("coAyahNo").value; change(); });
  $("coReciter").addEventListener("change", () => { S.reciter = $("coReciter").value; fillPickers(); change(); });
  $("coHear").addEventListener("click", hear);
  $("coRec").addEventListener("click", toggleRec);
  $("coDemo").addEventListener("click", demo);

  return {
    open({ s, a, reciter } = {}) {
      if (s) S.s = s; if (a) S.a = a; if (reciter && hasTimings(reciter)) S.reciter = reciter;
      labels(); fillPickers(); change(); show("coach");
    },
    close,
    refresh() { if (root && !root.classList.contains("hidden")) { labels(); fillPickers(); drawAyah(); render(); } },
    _state: () => ({ S, last }),
  };
}
