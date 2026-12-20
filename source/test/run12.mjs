import fs from "fs";
import { chaptersFor, matchAudio } from "./match.test.mjs";
const AZ = JSON.parse(fs.readFileSync("site/adhkar.json", "utf8"));
const st = (s) => s.replace(/[\u064B-\u065F\u0670]/g, "");
const cat = (re) => AZ.cats.find((c) => re.test(st(c.name)));
const morning = cat(/^أذكار الصباح$/), evening = cat(/^أذكار المساء$/), rq = cat(/رقية الشرعية من القرآن/), rs = cat(/رقية الشرعية من السنة/);
// chapter titles written with harakat, as a site may do
const chapters = [{ ID: 27, TITLE: "أَذْكارُ الصَّباحِ وَالمَساء" }, { ID: 28, TITLE: "أذكار النوم" }, { ID: 129, TITLE: "الرُّقية الشرعية من القرآن والسنة" }, { ID: 9, TITLE: "دعاء الخروج من المنزل" }];
for (const [c, want] of [[morning, [27]], [evening, [27]], [rq, [129]], [rs, [129]]]) {
  const got = chaptersFor(c.name, chapters).map((x) => x.ID);
  console.log(st(c.name), "->", got.join(","), JSON.stringify(got) === JSON.stringify(want) ? "ok" : "WRONG");
}
// their items: morning and evening wording together, with the hadith around it
const wrap = (t) => "عن النبي صلى الله عليه وسلم أنه كان يقول إذا أصبح: " + t + " وإذا أمسى قال مثل ذلك رواه مسلم";
const hisn27 = morning.items.map((it, i) => ({ ARABIC_TEXT: wrap(st(it.t).replace(/\u0640/g, "")), AUDIO: `http://x/${i}.mp3` }));
const hisn129 = [...rq.items, ...rs.items].map((it, i) => ({ ARABIC_TEXT: "قال: " + st(it.t), AUDIO: `http://y/${i}.mp3` }));
const m = matchAudio(morning.items, hisn27), e = matchAudio(evening.items, hisn27), a = matchAudio(rq.items, hisn129), b = matchAudio(rs.items, hisn129);
const right = morning.items.filter((it, i) => m[it.id] === `https://x/${i}.mp3`).length;
console.log("morning matched", Object.keys(m).length, "/", morning.items.length, "right", right);
console.log("evening matched", Object.keys(e).length, "/", evening.items.length);
console.log("ruqyah quran", Object.keys(a).length, "/", rq.items.length, "| sunnah", Object.keys(b).length, "/", rs.items.length,
  "right sunnah", rs.items.filter((it, i) => b[it.id] === `https://y/${rq.items.length + i}.mp3`).length);
// unrelated text must not match
console.log("no false match:", Object.keys(matchAudio(morning.items.slice(0, 5), [{ ARABIC_TEXT: "اللهم إني أسألك خيرها وخير ما فيها", AUDIO: "http://z.mp3" }])).length === 0);
morning.items.forEach((it, i) => { const u = m[it.id]; if (u !== `https://x/${i}.mp3`) console.log(" morning", i, u || "none", "|", st(it.t).slice(0, 70)); });
evening.items.forEach((it, i) => { if (!e[it.id]) console.log(" evening none |", st(it.t).slice(0, 70)); });
