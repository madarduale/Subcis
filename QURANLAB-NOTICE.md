# Quran Lab notice

Subcis uses two things from Quran Lab (https://quranlab.ai), a non-profit waqf:

- **TajweedFormer** (the extra tajweed check, including the ghunna "maybe" hint), loaded on the learner's phone from Quran Lab, under the Quran-Lab No-Profit License 1.3 (https://sdk.quranlab.ai/licence).
- **Quran Lab's tajweed data** (quran-tajweed-phonetics, https://huggingface.co/datasets/Quran-Lab/quran-tajweed-phonetics), which reaches the phone in TajweedFormer's reference pack and is shown when a word is tapped, under the Quran-Lab No-Profit License 1.2.

These licences don't allow charging for the model, access to it, or any feature it powers. Every feature built on them in Subcis is free and stays free. The data is share-alike: anything derived from it keeps the same licence.

The ghunna hint is the app's own reading of TajweedFormer's raw output. Quran Lab has not validated ghunna thresholds, so the app only says "maybe". Tajweed shown by the app is automatic help, not a religious ruling; check with a teacher.

- **Quran Lab's MFA rule index** (rule_index.jsonl from Quran-Lab/mfa-quran-hafs, Apache-2.0), packed into ruleidx.json by tools/build-ruleidx.py: the madd and qalqalah shown when a word is tapped. Its lengths are prescriptions, not measurements.
