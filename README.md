# Subcis: Quran practice partner

Take turns reciting the Quran, like the Somali practice *subcis*: you recite an ayah, the app listens and
checks it, then a reciter recites the next ayah.

- **Checking:** [Tilawa](https://github.com/yazinsai/tilawa) runs on the phone and marks missed or different words,
  and, in "Words and tajweed" mode, harakat, shadda, madd, ghunna, qalqalah and tafkheem notes.
  "Strict" mode lowers Tilawa's thresholds, counts self-corrections and shows uncertain findings as "maybe" notes.
- **TajweedFormer (optional):** a second check for shadda, qalqalah and madd length, using Quran Lab's
  TajweedFormer SDK and the app's own judge (`source/tf.js`, written from Quran Lab's feedback-engine description).
  Each learner pastes their own web key in the app's settings; it is kept only in that browser, never in this repository.
  The key must list this site's origin at sdk.quranlab.ai.
- **Second round:** when a round ends, "Second round: swap the ayahs" starts the same range again with the turns swapped,
  so the learner recites the ayahs the reciter read, as in a full subcis.
- **Adhkar and dua:** morning and evening adhkar and every category of Hisn al-Muslim, with a counter you tap or that
  listens (Chrome's Arabic speech recognition) and counts as you say the dhikr aloud. The repeat count of each dhikr can be
  changed. Texts and counts come unchanged from the open `azkar` npm dataset 1.0.2 by shuruhatik
  (CC BY-NC-ND 4.0, `ADHKAR-LICENSE.txt`), in `adhkar.json`.
  Recordings: when the adhkar open, the browser loads hisnmuslim.com's chapter lists and matches each dhikr to its
  recording by its words; "Play the recording and count" plays it and counts each play. Learners can cut a recording
  (start and end points, kept on their phone) so only the dhikr itself plays, and choose counting with or without sound.
  Quran passages among the adhkar (like the ruqyah from the Quran) play from EveryAyah, ayah by ayah; the ayahs were
  found from the text by `source/tools/quran-refs.mjs`. When a list's own chapter has no recordings, the app looks
  through every chapter of Hisn al-Muslim. The tasbih counter speaks with the phone's Arabic text-to-speech voice.
  Without sound, "Count automatically" counts by itself at a pace the learner sets for each dhikr, then moves on.
- **Similar verses (mutashabihat):** groups of ayahs in different surahs that share 4 or more words in a row, found
  from the Quran text by `source/tools/similar.mjs` (`similar.json`). Study each group with the shared words marked,
  then practise with a quiz (which surah, what comes next, what comes before, answered by tapping or by saying it),
  take a 10 or 20 question exam, and review your mistakes. Works for the whole Quran, a juz or a surah.
- **Reasons of revelation (asbab al-nuzul):** from al-Wahidi's "Asbab al-Nuzul", loaded on the phone from the free
  [Quranpedia.net](https://quranpedia.net) API (book 2919), one ayah at a time within its rate limit, and kept on the phone.
- **Languages:** English, Somali and Arabic (`source/i18n.js`); Arabic reads right to left.
- **Correction:** after the same word is missed three times, the app plays al-Husary's teaching recitation of it
  with the words to fix marked, then asks for one more try.
- **Quran text:** Tanzil Uthmani text from Tilawa's reference (`quran.json`), ayah counts checked against `quran-meta`.
- **Recitation audio:** [EveryAyah](https://everyayah.com).

Open the site in Chrome on Android and press **Install app** at the top (or choose **Add to Home screen**). The first visit downloads the listening files
(about 60 MB); after that they stay on the phone.

## Files

- `index.html`, `style.css`, `app.js` (bundled), `quran.json`, `surahs.json`, `sw.js`, `manifest.webmanifest`
- `source/app.js` is the readable source. Rebuild with:
  `npm i @tilawa/core@2.5.1 onnxruntime-web@1.30.0 esbuild && npx esbuild source/app.js --bundle --format=esm --target=es2020 --outfile=app.js`
- `source/run*.mjs` test the turn flow and languages in jsdom with `source/fake-tilawa.js`; `source/judge.mjs` tests the TajweedFormer judge on made-up model output.

Tilawa is MIT licensed (`TILAWA-LICENSE.txt`, `TILAWA-NOTICE.md`). Amiri Quran font: SIL Open Font License (`fonts/AMIRI-LICENSE.txt`).
The check is a helper between lessons with a teacher, not a replacement for one.
