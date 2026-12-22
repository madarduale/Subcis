// What the Learn lessons teach: the 28 letters and where each comes from, the harakat, and the tajweed rules.
// Each text is in English (en), Somali (so) and Arabic (ar). The Quran examples are in learn-ex.json.

// The places of articulation (makharij), in the order they're taught: throat, tongue, lips, nose.
export const PLACES = {
  jawf: { area: "jawf", en: "The empty space of the mouth and throat. The long vowels flow out without touching anything.", so: "Godka afka iyo cunaha. Shaqallada dheer way soo baxaan iyagoo aan waxba taaban.", ar: "الجوف: الفراغ الذي في الفم والحلق، وتخرج منه حروف المد." },
  halq_deep: { area: "halq", en: "The deepest part of the throat, nearest the chest.", so: "Qaybta ugu hoosaysa cunaha, xagga laabta.", ar: "أقصى الحلق، أي أبعده مما يلي الصدر." },
  halq_mid: { area: "halq", en: "The middle of the throat.", so: "Bartamaha cunaha.", ar: "وسط الحلق." },
  halq_top: { area: "halq", en: "The top of the throat, nearest the mouth.", so: "Qaybta ugu sarreysa cunaha, xagga afka.", ar: "أدنى الحلق، أي أقربه إلى الفم." },
  qaf: { area: "lisan", en: "The very back of the tongue rises to the soft palate.", so: "Dabada carrabka ayaa kor ugu kacda saqafka jilicsan.", ar: "أقصى اللسان مع ما يحاذيه من الحنك الأعلى." },
  kaf: { area: "lisan", en: "The back of the tongue, a little forward from qaf, touches the palate.", so: "Dabada carrabka, wax yar ka horraysa meesha qaafka, ayaa taabata saqafka.", ar: "أقصى اللسان أسفل مخرج القاف قليلًا مع ما يحاذيه من الحنك." },
  mid: { area: "lisan", en: "The middle of the tongue rises to the hard palate above it.", so: "Bartamaha carrabka ayaa kor ugu kaca saqafka adag ee ka sarreeya.", ar: "وسط اللسان مع ما يحاذيه من الحنك الأعلى." },
  dad: { area: "lisan", en: "One side of the tongue (or both) presses on the upper back teeth.", so: "Hal dhinac oo carrabka ah (ama labadaba) ayaa ku cadaadiya ilkaha gadaale ee sare.", ar: "إحدى حافتي اللسان أو كلتاهما مع ما يحاذيهما من الأضراس العليا." },
  lam: { area: "lisan", en: "The front edges of the tongue touch the gum above the upper front teeth.", so: "Geesaha hore ee carrabka ayaa taabta cirridka ka sarreeya ilkaha hore ee sare.", ar: "أدنى حافتي اللسان إلى منتهى طرفه مع ما يحاذيها من لثة الأسنان العليا." },
  nun: { area: "lisan", en: "The tip of the tongue touches the gum, just under lam's place, and the sound also goes through the nose.", so: "Caarada carrabka ayaa taabta cirridka, wax yar ka hooseeya meesha laamka, codkuna sanka ayuu sidoo kale ka baxaa.", ar: "طرف اللسان مع ما يحاذيه من لثة الأسنان العليا تحت مخرج اللام قليلًا، مع غنة من الخيشوم." },
  ra: { area: "lisan", en: "The tip of the tongue with a little of its top, close to nun's place.", so: "Caarada carrabka iyo wax yar oo dushiisa ah, meel u dhow meesha nuunka.", ar: "طرف اللسان مع ظهره قريبًا من مخرج النون." },
  tdt: { area: "lisan", en: "The tip of the tongue touches the roots of the upper front teeth.", so: "Caarada carrabka ayaa taabta xididdada ilkaha hore ee sare.", ar: "طرف اللسان مع أصول الثنايا العليا." },
  ssz: { area: "lisan", en: "The tip of the tongue stays just behind the front teeth, and the air whistles out.", so: "Caarada carrabka waxay joogtaa ilkaha hore gadaashooda, hawaduna way ka foodhisaa.", ar: "طرف اللسان مع ما بين الثنايا، فيخرج الصوت بصفير." },
  thz: { area: "lisan", en: "The tip of the tongue touches the edges of the upper front teeth, showing a little.", so: "Caarada carrabka ayaa taabta afafka ilkaha hore ee sare, wax yarna way soo muuqataa.", ar: "طرف اللسان مع أطراف الثنايا العليا." },
  fa: { area: "shafa", en: "The inside of the lower lip touches the edges of the upper front teeth.", so: "Gudaha bushinta hoose ayaa taabta afafka ilkaha hore ee sare.", ar: "بطن الشفة السفلى مع أطراف الثنايا العليا." },
  lips: { area: "shafa", en: "Both lips: closed for ب and م.", so: "Labada bushimood: way isku xirmaan ب iyo م.", ar: "الشفتان بانطباقهما: للباء والميم." },
  waw: { area: "shafa", en: "Both lips round and come forward, without closing.", so: "Labada bushimood way wareegaan oo hore u soo baxaan, iyagoon is xirin.", ar: "الشفتان بانفتاحهما مع الاستدارة: للواو." },
  nose: { area: "khayshum", en: "The nose: the ghunnah, the humming sound of nun and mim.", so: "Sanka: ghunnada, codka sanka ah ee nuun iyo miim.", ar: "الخيشوم: مخرج الغنة في النون والميم." },
};
export const AREAS = [
  ["halq", { en: "The throat", so: "Cunaha", ar: "الحلق" }],
  ["lisan", { en: "The tongue", so: "Carrabka", ar: "اللسان" }],
  ["shafa", { en: "The lips", so: "Bushimaha", ar: "الشفتان" }],
  ["jawf", { en: "The empty space", so: "Godka afka", ar: "الجوف" }],
  ["khayshum", { en: "The nose", so: "Sanka", ar: "الخيشوم" }],
];

// The letters: [letter, English name, Arabic name, place, qualities]
// h heavy, q qalqalah, w whistle, g ghunnah, r heavy or light (ra), l light except in Allah (lam)
export const LETTERS = [
  ["ء", "Hamza", "همزة", "halq_deep", ""], ["ه", "Ha", "هاء", "halq_deep", ""],
  ["ع", "Ayn", "عين", "halq_mid", ""], ["ح", "Ḥa", "حاء", "halq_mid", ""],
  ["غ", "Ghayn", "غين", "halq_top", "h"], ["خ", "Kha", "خاء", "halq_top", "h"],
  ["ق", "Qaf", "قاف", "qaf", "hq"], ["ك", "Kaf", "كاف", "kaf", ""],
  ["ج", "Jim", "جيم", "mid", "q"], ["ش", "Shin", "شين", "mid", ""], ["ي", "Ya", "ياء", "mid", ""],
  ["ض", "Ḍad", "ضاد", "dad", "h"], ["ل", "Lam", "لام", "lam", "l"], ["ن", "Nun", "نون", "nun", "g"], ["ر", "Ra", "راء", "ra", "r"],
  ["ت", "Ta", "تاء", "tdt", ""], ["د", "Dal", "دال", "tdt", "q"], ["ط", "Ṭa", "طاء", "tdt", "hq"],
  ["ص", "Ṣad", "صاد", "ssz", "hw"], ["س", "Sin", "سين", "ssz", "w"], ["ز", "Zay", "زاي", "ssz", "w"],
  ["ث", "Tha", "ثاء", "thz", ""], ["ذ", "Dhal", "ذال", "thz", ""], ["ظ", "Ẓa", "ظاء", "thz", "h"],
  ["ف", "Fa", "فاء", "fa", ""], ["ب", "Ba", "باء", "lips", "q"], ["م", "Mim", "ميم", "lips", "g"], ["و", "Waw", "واو", "waw", ""],
].map(([l, en, ar, place, q]) => ({ l, en, ar, place, q }));
export const QUAL = {
  h: { en: "Heavy (tafkheem)", so: "Culus (tafkhiim)", ar: "مفخّم" },
  q: { en: "Bounce (qalqalah)", so: "Bood (qalqala)", ar: "قلقلة" },
  w: { en: "Whistle (safeer)", so: "Foodhi (safiir)", ar: "صفير" },
  g: { en: "Nasal (ghunnah)", so: "Sanka (ghunna)", ar: "غنّة" },
  r: { en: "Heavy or light", so: "Culus ama fudud", ar: "يُفخَّم ويُرقَّق" },
  l: { en: "Light, heavy in Allah", so: "Fudud, culus magaca Allah", ar: "مرقّق، ويُفخّم في لفظ الجلالة" },
  light: { en: "Light", so: "Fudud", ar: "مرقّق" },
};

// Letters that sound close: how to tell them apart. Keys match the listening check's own names.
export const PAIRS = {
  consonant_h_ha: ["ه", "ح", { en: "ه is a light breath from the deepest part of the throat. ح comes from the middle of the throat, a tighter, stronger breath.", so: "ه waa neef fudud oo ka timaada qaybta ugu hoosaysa cunaha. ح waxay ka timaadaa bartamaha cunaha, neef ka cidhiidhsan oo ka xoog badan.", ar: "الهاء نفَس خفيف من أقصى الحلق، والحاء من وسط الحلق بنفَس أضيق وأقوى." }],
  consonant_ain_hamza: ["ع", "ء", { en: "ء is a short catch deep in the throat. ع comes from the middle of the throat, with the voice squeezed.", so: "ء waa joogsi gaaban oo cunaha hoose ah. ع waxay ka timaadaa bartamaha cunaha, iyadoo codka la cadaadiyo.", ar: "الهمزة نبرة قصيرة من أقصى الحلق، والعين من وسط الحلق مع تضييق الصوت." }],
  consonant_sad_sin: ["ص", "س", { en: "Both whistle at the tip of the tongue. For ص, raise the back of the tongue so the sound is full and heavy. س stays light.", so: "Labaduba waxay ku foodhiyaan caarada carrabka. ص dabada carrabka kor u qaad si codku u buuxsamo oo u culusaado. س way fududdahay.", ar: "كلاهما بصفير من طرف اللسان، لكن الصاد مفخمة باستعلاء أقصى اللسان، والسين مرققة." }],
  consonant_dad_dal: ["ض", "د", { en: "د is the tongue tip on the gum. ض is the side of the tongue on the upper back teeth, heavy and drawn out.", so: "د waa caarada carrabka oo taabata cirridka. ض waa dhinaca carrabka oo saaran ilkaha gadaale ee sare, culus oo la fidiyo.", ar: "الدال من طرف اللسان وأصول الثنايا، والضاد من حافة اللسان مع الأضراس، مفخمة مستطيلة." }],
  consonant_ta_ta: ["ط", "ت", { en: "Same place at the tongue tip. ط is heavy, with the back of the tongue raised and a bounce. ت is light, with breath.", so: "Isla meesha caarada carrabka. ط way culus tahay, dabada carrabka kor ayaa loo qaadaa, bood bayna leedahay. ت way fududdahay, neefna leedahay.", ar: "المخرج واحد، لكن الطاء مفخمة مطبقة مقلقلة، والتاء مرققة مهموسة." }],
  consonant_qaf_kaf: ["ق", "ك", { en: "ق is further back, where the tongue meets the soft palate, heavy with a bounce. ك is a little forward, light, with breath.", so: "ق way ka sii dambaysaa, halka carrabku la kulmo saqafka jilicsan, culus oo bood leh. ك wax yar ayay ka horraysaa, fudud oo neef leh.", ar: "القاف من أقصى اللسان مع ما فوقه من الحنك، مفخمة مقلقلة، والكاف أسفل منها قليلًا، مرققة مهموسة." }],
  consonant_dhal_zay: ["ذ", "ز", { en: "ذ puts the tongue tip on the edges of the upper teeth. ز keeps the tongue behind the teeth and whistles.", so: "ذ caarada carrabka waxay saartaa afafka ilkaha sare. ز carrabka waxay ku haysaa ilkaha gadaashooda, wayna foodhisaa.", ar: "الذال طرف اللسان مع أطراف الثنايا العليا، والزاي طرف اللسان خلف الثنايا بصفير." }],
  consonant_tha_sin: ["ث", "س", { en: "ث: the tongue tip touches the edges of the upper teeth, with soft air. س: the tongue stays behind the teeth, with a sharp whistle.", so: "ث: caarada carrabka ayaa taabata afafka ilkaha sare, hawo jilicsan. س: carrabku ilkaha gadaashooda ayuu joogaa, foodhi af leh.", ar: "الثاء طرف اللسان مع أطراف الثنايا بنفَس رخو، والسين خلف الثنايا بصفير." }],
  consonant_zha_dhal: ["ظ", "ذ", { en: "Same place. ظ is heavy, with the back of the tongue raised. ذ is light.", so: "Isla meesha. ظ way culus tahay, dabada carrabka kor ayaa loo qaadaa. ذ way fududdahay.", ar: "المخرج واحد، لكن الظاء مفخمة مطبقة، والذال مرققة." }],
  consonant_kha_ha: ["خ", "ح", { en: "خ is at the top of the throat, a rough, heavy sound. ح is lower, in the middle of the throat, smooth and light.", so: "خ waxay ka timaadaa qaybta sare ee cunaha, cod qallafsan oo culus. ح way ka hoosaysaa, bartamaha cunaha, jilicsan oo fudud.", ar: "الخاء من أدنى الحلق مفخمة، والحاء من وسط الحلق مرققة." }],
  consonant_shin_sin: ["ش", "س", { en: "ش spreads the air out from the middle of the tongue. س is a thin whistle at the tongue tip.", so: "ش hawada waxay ku faafisaa bartamaha carrabka. س waa foodhi khafiif ah oo caarada carrabka ah.", ar: "الشين من وسط اللسان مع التفشي، والسين من طرفه بصفير." }],
};

// The harakat. lips: the front view's shape. ex: the examples' key.
export const HARAKAT = [
  { id: "fatha", mark: "بَ", lips: "fatha", en: ["Fatha", "A short a. Open the mouth a little, with the jaw going down."], so: ["Fatxa", "A gaaban. Afka wax yar fur, daankuna hoos ha u dhaco."], ar: ["الفتحة", "صوت قصير بفتح الفم قليلًا ونزول الفك."] },
  { id: "kasra", mark: "بِ", lips: "kasra", en: ["Kasra", "A short i. The lower jaw drops a little and the lips spread."], so: ["Kasra", "I gaaban. Daanka hoose wax yar ayuu hoos u dhacaa, bushimuhuna way kala fidaan."], ar: ["الكسرة", "صوت قصير بانخفاض الفك السفلي قليلًا."] },
  { id: "damma", mark: "بُ", lips: "damma", en: ["Damma", "A short u. Round the lips and bring them forward."], so: ["Dumma", "U gaaban. Bushimaha wareeji oo hore u soo saar."], ar: ["الضمة", "صوت قصير بضم الشفتين إلى الأمام."] },
  { id: "sukun", mark: "بْ", lips: "sukun", en: ["Sukun", "No vowel. Stop on the letter and say it clearly."], so: ["Sukuun", "Shaqal ma leh. Ku joogso xarafka oo si cad u sheeg."], ar: ["السكون", "خلو الحرف من الحركة، فيُنطق ساكنًا واضحًا."] },
  { id: "shadda", mark: "بّ", lips: "closed", en: ["Shadda", "The letter is doubled. Hold it a moment, then say its vowel."], so: ["Shadda", "Xarafku waa labanlaab. Wax yar hay, kadib shaqalkiisa dheh."], ar: ["الشدّة", "حرفان: الأول ساكن والثاني متحرك، فيُضغط على الحرف."] },
  { id: "tanween", mark: "بًا بٍ بٌ", lips: "fatha", en: ["Tanween", "A short n sound at the end of a word: -an, -in, -un."], so: ["Tanwiin", "Cod n gaaban oo dhammaadka erayga ah: -an, -in, -un."], ar: ["التنوين", "نون ساكنة زائدة في آخر الاسم تُلفظ ولا تُكتب."] },
  { id: "madd", mark: "بَا بِي بُو", lips: "long_a", en: ["Madd", "A long vowel: ا after fatha, ي after kasra, و after damma. Hold it for 2 counts."], so: ["Madd", "Shaqal dheer: ا fatxa ka dib, ي kasra ka dib, و dumma ka dib. Hay 2 tiro."], ar: ["المدّ", "إطالة الصوت بحرف المد: الألف بعد فتح، والياء بعد كسر، والواو بعد ضم، بمقدار حركتين."] },
];

// The tajweed rules, in groups. place: where the mouth drawing glows. ex: the examples' keys.
export const RULE_GROUPS = [
  { id: "nun", en: "Nun sakinah and tanween", so: "Nuun sakin iyo tanwiin", ar: "أحكام النون الساكنة والتنوين", rules: ["izhar", "idgham_g", "idgham", "iqlab", "ikhfa"] },
  { id: "mim", en: "Mim sakinah", so: "Miim sakin", ar: "أحكام الميم الساكنة", rules: ["ikhfa_shafawi", "idgham_shafawi", "izhar_shafawi"] },
  { id: "gq", en: "Ghunnah and qalqalah", so: "Ghunna iyo qalqala", ar: "الغنة والقلقلة", rules: ["ghunnah", "qalqalah", "qalqalah_kubra"] },
  { id: "madd", en: "Madd (long vowels)", so: "Madd (shaqallada dheer)", ar: "أحكام المدود", rules: ["madd_tabii", "madd_muttasil", "madd_munfasil", "madd_lazim", "madd_arid"] },
  { id: "heavy", en: "Heavy and light", so: "Culus iyo fudud", ar: "التفخيم والترقيق", rules: ["tafkheem", "ra", "allah"] },
];
export const RULES = {
  izhar: { place: "halq_mid", ex: ["izhar"], en: ["Izhar (clear)", "When nun with sukun or tanween comes before a throat letter (ء ه ع ح غ خ), say the nun clearly, with no ghunnah."], so: ["Idhaar (cad)", "Marka nuun sukuun leh ama tanwiin ay ka horreyso xaraf cunaha ka yimaada (ء ه ع ح غ خ), nuunka si cad u sheeg, ghunna la'aan."], ar: ["الإظهار الحلقي", "إذا وقع بعد النون الساكنة أو التنوين حرف من حروف الحلق (ء هـ ع ح غ خ) أُظهرت النون بلا غنة."] },
  idgham_g: { place: "nose", ex: ["idgham_g"], en: ["Idgham with ghunnah", "Before ي ن م و, the nun or tanween merges into the next letter, with ghunnah for 2 counts."], so: ["Idqaam ghunna leh", "Ka hor ي ن م و, nuunka ama tanwiinku wuxuu ku milmaa xarafka xiga, isagoo ghunna leh 2 tiro."], ar: ["الإدغام بغنة", "إذا جاء بعد النون الساكنة أو التنوين أحد حروف (ينمو) أُدغمت فيه مع غنة بمقدار حركتين."] },
  idgham: { place: "lam", ex: ["idgham"], en: ["Idgham without ghunnah", "Before ل and ر, the nun or tanween merges fully into the next letter, with no ghunnah."], so: ["Idqaam ghunna la'aan", "Ka hor ل iyo ر, nuunka ama tanwiinku si buuxda ayuu ugu milmaa xarafka xiga, ghunna la'aan."], ar: ["الإدغام بلا غنة", "إذا جاء بعدها اللام أو الراء أُدغمت فيهما إدغامًا كاملًا بلا غنة."] },
  iqlab: { place: "lips", ex: ["iqlab"], en: ["Iqlab (turning)", "Before ب, the nun or tanween turns into a hidden mim with ghunnah. The lips close gently. A small م above the nun shows it."], so: ["Iqlaab (beddel)", "Ka hor ب, nuunka ama tanwiinku wuxuu isu beddelaa miim qarsoon oo ghunna leh. Bushimuhu si tartiib ah ayay u xirmaan. م yar oo nuunka dul saaran ayaa muujisa."], ar: ["الإقلاب", "إذا جاء بعدها الباء قُلبت ميمًا مخفاة مع الغنة، وتدل عليه الميم الصغيرة."] },
  ikhfa: { place: "nose", ex: ["ikhfa"], en: ["Ikhfa (hiding)", "Before the other 15 letters, hide the nun: the tongue doesn't press, and the sound goes through the nose for 2 counts."], so: ["Ikhfaa (qarin)", "Ka hor 15-ka xaraf ee kale, nuunka qari: carrabku ma cadaadiyo, codkuna sanka ayuu ka baxaa 2 tiro."], ar: ["الإخفاء الحقيقي", "عند باقي الحروف الخمسة عشر تُخفى النون مع الغنة بمقدار حركتين."] },
  ikhfa_shafawi: { place: "lips", ex: ["ikhfa_shafawi"], en: ["Hidden mim", "Mim with sukun before ب: the lips touch lightly and the ghunnah sounds."], so: ["Miim qarsoon", "Miim sukuun leh oo ka horreysa ب: bushimuhu si fudud ayay isu taabtaan, ghunnaduna way dhawaaqdaa."], ar: ["الإخفاء الشفوي", "إذا وقع بعد الميم الساكنة باء أُخفيت مع الغنة."] },
  idgham_shafawi: { place: "lips", ex: ["idgham_shafawi"], en: ["Merged mim", "Mim with sukun before another mim: they join into one held mim, with ghunnah."], so: ["Miim la milay", "Miim sukuun leh oo ka horreysa miim kale: waxay noqdaan hal miim oo la hayo, ghunna leh."], ar: ["الإدغام الشفوي", "إذا وقع بعد الميم الساكنة ميم أُدغمت فيها مع الغنة."] },
  izhar_shafawi: { place: "lips", ex: ["izhar_shafawi"], en: ["Clear mim", "Mim with sukun before any other letter: close the lips and say it clearly, with no extra ghunnah."], so: ["Miim cad", "Miim sukuun leh oo ka horreysa xaraf kale: bushimaha xir oo si cad u sheeg, ghunna dheeri ah la'aan."], ar: ["الإظهار الشفوي", "عند باقي الحروف تُظهر الميم الساكنة بلا غنة زائدة."] },
  ghunnah: { place: "nose", ex: ["ghunnah"], en: ["Ghunnah", "Nun and mim with shadda always have a ghunnah: a humming sound in the nose, held for 2 counts."], so: ["Ghunna", "Nuun iyo miim shadda leh had iyo jeer waxay leeyihiin ghunna: cod sanka ah oo 2 tiro la hayo."], ar: ["الغنة", "صوت يخرج من الخيشوم، ويلزم في النون والميم المشددتين بمقدار حركتين."] },
  qalqalah: { place: "qaf", ex: ["qalqalah"], en: ["Qalqalah (bounce)", "The letters ق ط ب ج د bounce when they have sukun. Let the sound echo a little."], so: ["Qalqala (bood)", "Xarfaha ق ط ب ج د way boodaan marka ay sukuun leeyihiin. Codka wax yar ha ku celceliyo."], ar: ["القلقلة", "اضطراب الصوت عند النطق بأحد حروف (قطب جد) ساكنًا."] },
  qalqalah_kubra: { place: "qaf", ex: ["qalqalah_kubra"], en: ["Strong qalqalah", "When you stop on ق ط ب ج د at the end of an ayah, the bounce is at its strongest."], so: ["Qalqala xoog leh", "Marka aad ku joogsato ق ط ب ج د dhammaadka aayadda, boodku wuxuu noqdaa kan ugu xoogga badan."], ar: ["القلقلة الكبرى", "عند الوقف على حرف القلقلة في آخر الكلمة تكون أقوى."] },
  madd_tabii: { place: "jawf", lips: "long_a", ex: ["madd"], en: ["Natural madd", "ا after fatha, و after damma, ي after kasra: hold the vowel for 2 counts."], so: ["Madd dabiici", "ا fatxa ka dib, و dumma ka dib, ي kasra ka dib: shaqalka hay 2 tiro."], ar: ["المد الطبيعي", "حرف المد بعد حركة تناسبه، يُمد بمقدار حركتين."] },
  madd_muttasil: { place: "jawf", lips: "long_a", ex: ["madd_muttasil"], en: ["Joined madd", "A madd letter with hamza after it in the same word: hold 4 or 5 counts."], so: ["Madd ku xiran", "Xaraf madd ah oo ay hamsa ku xigto isla erayga: hay 4 ama 5 tiro."], ar: ["المد المتصل", "حرف مد بعده همزة في كلمة واحدة، يُمد أربع أو خمس حركات."] },
  madd_munfasil: { place: "jawf", lips: "long_a", ex: ["madd_munfasil"], en: ["Separated madd", "A madd letter ends one word and hamza starts the next: 4 or 5 counts (2 is also read)."], so: ["Madd kala go'an", "Xaraf madd ah ayaa ku dhammaada eray, hamsaduna waxay bilawdaa kan xiga: 4 ama 5 tiro (2 sidoo kale waa la akhriyaa)."], ar: ["المد المنفصل", "حرف مد في آخر كلمة وهمزة في أول التي تليها، يُمد أربعًا أو خمسًا، ويجوز القصر."] },
  madd_lazim: { place: "jawf", lips: "long_a", ex: ["madd_lazim"], en: ["Necessary madd", "A madd letter followed by shadda, or a sukun that never changes: always 6 counts."], so: ["Madd lagama maarmaan", "Xaraf madd ah oo ay ku xigto shadda, ama sukuun aan isbeddelin: had iyo jeer 6 tiro."], ar: ["المد اللازم", "حرف مد بعده سكون أصلي أو شدة، يُمد ست حركات."] },
  madd_arid: { place: "jawf", lips: "long_i", ex: ["madd_arid"], en: ["Madd when stopping", "When you stop at the end of an ayah just after a madd letter: 2, 4 or 6 counts."], so: ["Madd joogsi", "Marka aad ku joogsato dhammaadka aayadda, xaraf madd ah ka dib: 2, 4 ama 6 tiro."], ar: ["المد العارض للسكون", "عند الوقف على كلمة قبل آخرها حرف مد، يُمد حركتين أو أربعًا أو ستًا."] },
  tafkheem: { place: "qaf", heavy: true, ex: ["tafkheem"], en: ["Heavy letters", "خ ص ض غ ط ق ظ are always heavy: raise the back of the tongue so the sound is full. Most other letters are light."], so: ["Xarfaha culus", "خ ص ض غ ط ق ظ had iyo jeer way culus yihiin: dabada carrabka kor u qaad si codku u buuxsamo. Xarfaha kale intooda badan way fudud yihiin."], ar: ["التفخيم", "حروف الاستعلاء (خص ضغط قظ) تُفخم دائمًا، وأكثر الحروف الأخرى مرققة."] },
  ra: { place: "ra", ex: ["ra_heavy", "ra_light"], en: ["Ra: heavy or light", "Ra is heavy with fatha or damma (first example), and light with kasra (second)."], so: ["Raa': culus ama fudud", "Raa'du way culus tahay marka ay fatxa ama dumma leedahay (tusaalaha hore), way fududdahay marka ay kasra leedahay (kan labaad)."], ar: ["تفخيم الراء وترقيقها", "تُفخم الراء المفتوحة والمضمومة (المثال الأول)، وتُرقق المكسورة (الثاني)."] },
  allah: { place: "lam", ex: ["allah_heavy", "allah_light"], en: ["Lam in the name of Allah", "The lam of Allah is heavy after fatha or damma (first example), and light after kasra (second)."], so: ["Laamka magaca Allah", "Laamka magaca Allah wuu culus yahay fatxa ama dumma ka dib (tusaalaha hore), wuu fudud yahay kasra ka dib (kan labaad)."], ar: ["لام لفظ الجلالة", "تُفخم بعد فتح أو ضم (المثال الأول)، وتُرقق بعد كسر (الثاني)."] },
};

// After 3 wrong tries: which lesson fits each kind of mistake the listening check names.
export function lessonFor(cls) {
  if (!cls) return null;
  if (PAIRS[cls]) return { kind: "pair", id: cls };
  if (cls === "short_vowel") return { kind: "vowels" };
  if (["long_vowel", "vowel_length", "madd_natural", "madd_count"].includes(cls)) return { kind: "rule", id: "madd_tabii" };
  if (cls === "missing_shadda") return { kind: "haraka", id: "shadda" };
  if (cls === "ghunna") return { kind: "rule", id: "ghunnah" };
  if (cls === "qalqalah") return { kind: "rule", id: "qalqalah" };
  if (cls === "tafkheem") return { kind: "rule", id: "tafkheem" };
  return null;
}
