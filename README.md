# Subcis: Quran practice partner

Take turns reciting the Quran, like the Somali practice *subcis*: you recite an ayah, the app listens and
checks it, then a reciter recites the next ayah.

- **Checking:** [Tilawa](https://github.com/yazinsai/tilawa) runs on the phone and marks missed or different words,
  and, in "Words and tajweed" mode, harakat, shadda, madd, ghunna, qalqalah and tafkheem notes.
- **Quran text:** Tanzil Uthmani text from Tilawa's reference (`quran.json`), ayah counts checked against `quran-meta`.
- **Recitation audio:** [EveryAyah](https://everyayah.com).

Open the site in Chrome on Android and choose **Add to Home screen**. The first visit downloads the listening files
(about 60 MB); after that they stay on the phone.

## Files

- `index.html`, `style.css`, `app.js` (bundled), `quran.json`, `surahs.json`, `sw.js`, `manifest.webmanifest`
- `source/app.js` is the readable source. Rebuild with:
  `npm i @tilawa/core@2.5.1 onnxruntime-web@1.30.0 esbuild && npx esbuild source/app.js --bundle --format=esm --target=es2020 --outfile=app.js`
- `source/run.mjs`, `source/run2.mjs` test the turn flow in jsdom with `source/fake-tilawa.js`.

Tilawa is MIT licensed (`TILAWA-LICENSE.txt`, `TILAWA-NOTICE.md`). Amiri Quran font: SIL Open Font License (`fonts/AMIRI-LICENSE.txt`).
The check is a helper between lessons with a teacher, not a replacement for one.
