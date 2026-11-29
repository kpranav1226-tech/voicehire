// ============================================================
// VoiceHire — 13-Language Q&A Response Templates
// Used by intelligence.ts for data-grounded, booking, match,
// and page-aware answers in the user's selected language.
// ============================================================

import type { Language } from '../types/index.ts';

export type QaTemplateKey =
  | 'workerCountResult'
  | 'bestWorkerResult'
  | 'cheapestWorkerResult'
  | 'highestPayJobResult'
  | 'workersBySkillResult'
  | 'workersByLangResult'
  | 'matchReasonResult'
  | 'bookingDetailResult'
  | 'applicantsCountResult'
  | 'wageSummaryResult';

const QA_TEMPLATES: Record<QaTemplateKey, Record<Language, string>> = {
  workerCountResult: {
    english: 'There are {count} {trade} workers available: {names}.',
    telugu: '{count} మంది {trade} పనివారు అందుబాటులో ఉన్నారు: {names}.',
    hindi: '{count} {trade} कामगार उपलब्ध हैं: {names}।',
    tamil: '{count} {trade} தொழிலாளர்கள் உள்ளனர்: {names}.',
    kannada: '{count} {trade} ಕಾರ್ಮಿಕರು ಲಭ್ಯವಿದ್ದಾರೆ: {names}.',
    malayalam: '{count} {trade} തൊഴിലാളികൾ ലഭ്യമാണ്: {names}.',
    bengali: '{count} জন {trade} কর্মী উপলব্ধ আছেন: {names}।',
    marathi: '{count} {trade} कामगार उपलब्ध आहेत: {names}.',
    gujarati: '{count} {trade} કારીગરો ઉપલબ્ધ છે: {names}.',
    punjabi: '{count} {trade} ਕਾਮੇ ਉਪਲਬਧ ਹਨ: {names}।',
    odia: '{count} ଜଣ {trade} କାରିଗର ଉପଲବ୍ଧ ଅଛନ୍ତି: {names}।',
    assamese: '{count} জন {trade} কৰ্মী উপলব্ধ আছে: {names}।',
    urdu: '{count} {trade} کاریگر دستیاب ہیں: {names}۔',
  },
  bestWorkerResult: {
    english: 'Highest rated {trade}: {name} in {location} ({rating}★, {wage} per day).',
    telugu: 'అత్యధిక రేటింగ్ గల {trade}: {location} లో {name} ({rating}★, రోజుకు {wage}).',
    hindi: 'सर्वश्रेष्ठ रेटेड {trade}: {location} में {name} ({rating}★, {wage} प्रति दिन)।',
    tamil: 'சிறந்த மதிப்பீடு {trade}: {location} இல் {name} ({rating}★, {wage}).',
    kannada: 'ಅತ್ಯುತ್ತಮ ರೇಟಿಂಗ್ {trade}: {location} ನಲ್ಲಿ {name} ({rating}★, {wage}).',
    malayalam: 'മികച്ച റേറ്റിംഗ് {trade}: {location} ലെ {name} ({rating}★, {wage}).',
    bengali: 'সেরা রেটিং {trade}: {location}-এ {name} ({rating}★, {wage})।',
    marathi: 'सर्वोत्तम रेटेड {trade}: {location} येथे {name} ({rating}★, {wage}).',
    gujarati: 'શ્રેષ્ઠ રેટેડ {trade}: {location} માં {name} ({rating}★, {wage}).',
    punjabi: 'ਸਭ ਤੋਂ ਵਧੀਆ {trade}: {location} ਵਿੱਚ {name} ({rating}★, {wage})।',
    odia: 'ଶ୍ରେଷ୍ଠ ରେଟିଂ {trade}: {location} ରେ {name} ({rating}★, {wage})।',
    assamese: 'শ্ৰেষ্ঠ ৰেটিং {trade}: {location}-ত {name} ({rating}★, {wage})।',
    urdu: 'بہترین ریٹنگ والے {trade}: {location} میں {name} ({rating}★، {wage} یومیہ)۔',
  },
  cheapestWorkerResult: {
    english: 'Most affordable {trade}: {name} in {location} at {wage} per day.',
    telugu: 'తక్కువ కూలీ {trade}: {location} లో {name}, రోజుకు {wage}.',
    hindi: 'सबसे किफायती {trade}: {location} में {name}, {wage} प्रति दिन।',
    tamil: 'குறைந்த கட்டண {trade}: {location} இல் {name}, {wage}.',
    kannada: 'ಕಡಿಮೆ ದರದ {trade}: {location} ನಲ್ಲಿ {name}, {wage}.',
    malayalam: 'കുറഞ്ഞ നിരക്കുള്ള {trade}: {location} ലെ {name}, {wage}.',
    bengali: 'সবচেয়ে কম মজুরির {trade}: {location}-এ {name}, {wage}।',
    marathi: 'सर्वात स्वस्त {trade}: {location} येथे {name}, {wage}.',
    gujarati: 'સૌથી સસ્તા {trade}: {location} માં {name}, {wage}.',
    punjabi: 'ਸਭ ਤੋਂ ਘੱਟ ਰੇਟ {trade}: {location} ਵਿੱਚ {name}, {wage}।',
    odia: 'ସବୁଠୁ କମ୍ ମଜୁରୀ {trade}: {location} ରେ {name}, {wage}।',
    assamese: 'সৰ্বনিম্ন মজুৰিৰ {trade}: {location}-ত {name}, {wage}।',
    urdu: 'سب سے کم اجرت والے {trade}: {location} میں {name}، {wage} یومیہ۔',
  },
  highestPayJobResult: {
    english: 'Highest paying open job: "{title}" in {location} with budget {budget}.',
    telugu: 'అత్యధిక బడ్జెట్ ఉన్న పని: {location} లో "{title}", బడ్జెట్ {budget}.',
    hindi: 'सबसे अधिक भुगतान वाला काम: {location} में "{title}", बजट {budget}।',
    tamil: 'அதிக சம்பள வேலை: {location} இல் "{title}", பட்ஜெட் {budget}.',
    kannada: 'ಹೆಚ್ಚಿನ ವೇತನದ ಕೆಲಸ: {location} ನಲ್ಲಿ "{title}", ಬಜೆಟ್ {budget}.',
    malayalam: 'ഏറ്റവും ഉയർന്ന പ്രതിഫലമുള്ള ജോലി: {location} ലെ "{title}", ബജറ്റ് {budget}.',
    bengali: 'সর্বোচ্চ বাজেটের কাজ: {location}-এ "{title}", বাজেট {budget}।',
    marathi: 'सर्वाधिक पगाराचे काम: {location} येथे "{title}", बजेट {budget}.',
    gujarati: 'સૌથી વધુ બજેટનું કામ: {location} માં "{title}", બજેટ {budget}.',
    punjabi: 'ਸਭ ਤੋਂ ਵੱਧ ਬਜਟ ਵਾਲਾ ਕੰਮ: {location} ਵਿੱਚ "{title}", ਬਜਟ {budget}।',
    odia: 'ସର୍ବାଧିକ ବଜେଟ୍ କାମ: {location} ରେ "{title}", ବଜେଟ୍ {budget}।',
    assamese: 'সৰ্বাধিক বাজেটৰ কাম: {location}-ত "{title}", বাজেট {budget}।',
    urdu: 'سب سے زیادہ بجٹ والا کام: {location} میں "{title}"، بجٹ {budget}۔',
  },
  workersBySkillResult: {
    english: 'Found {count} workers with {skill}: {names}.',
    telugu: '{skill} నైపుణ్యం ఉన్న {count} మంది పనివారు దొరికారు: {names}.',
    hindi: '{skill} कौशल वाले {count} कामगार मिले: {names}।',
    tamil: '{skill} திறன் கொண்ட {count} தொழிலாளர்கள் உள்ளனர்: {names}.',
    kannada: '{skill} ಕೌಶಲ್ಯವಿರುವ {count} ಕಾರ್ಮಿಕರು ಸಿಕ್ಕಿದ್ದಾರೆ: {names}.',
    malayalam: '{skill} വൈദഗ്ധ്യമുള്ള {count} തൊഴിലാളികളെ കണ്ടെത്തി: {names}.',
    bengali: '{skill} দক্ষতাসম্পন্ন {count} জন কর্মী পাওয়া গেছে: {names}।',
    marathi: '{skill} कौशल्य असलेले {count} कामगार सापडले: {names}.',
    gujarati: '{skill} કુશળતા ધરાવતા {count} કારીગરો મળ્યા: {names}.',
    punjabi: '{skill} ਹੁਨਰ ਵਾਲੇ {count} ਕਾਮੇ ਮਿਲੇ: {names}।',
    odia: '{skill} ଦକ୍ଷତା ଥିବା {count} କାରିଗର ମିଳିଲେ: {names}।',
    assamese: '{skill} দক্ষতা থকা {count} জন কৰ্মী পোৱা গ’ল: {names}।',
    urdu: '{skill} مہارت والے {count} کاریگر ملے: {names}۔',
  },
  workersByLangResult: {
    english: 'Found {count} workers who speak {langName}: {names}.',
    telugu: '{langName} మాట్లాడే {count} మంది పనివారు ఉన్నారు: {names}.',
    hindi: '{langName} बोलने वाले {count} कामगार मिले: {names}।',
    tamil: '{langName} பேசும் {count} தொழிலாளர்கள் உள்ளனர்: {names}.',
    kannada: '{langName} ಮಾತನಾಡುವ {count} ಕಾರ್ಮಿಕರು ಇದ್ದಾರೆ: {names}.',
    malayalam: '{langName} സംസാരിക്കുന്ന {count} തൊഴിലാളികൾ ഉണ്ട്: {names}.',
    bengali: '{langName} বলা {count} জন কর্মী পাওয়া গেছে: {names}।',
    marathi: '{langName} बोलणारे {count} कामगार सापडले: {names}.',
    gujarati: '{langName} બોલતા {count} કારીગરો મળ્યા: {names}.',
    punjabi: '{langName} ਬੋਲਣ ਵਾਲੇ {count} ਕਾਮੇ ਮਿਲੇ: {names}।',
    odia: '{langName} କହୁଥିବା {count} କାରିଗର ମିଳିଲେ: {names}।',
    assamese: '{langName} কোৱা {count} জন কৰ্মী পোৱা গ’ল: {names}।',
    urdu: '{langName} بولنے والے {count} کاریگر ملے: {names}۔',
  },
  matchReasonResult: {
    english: '{name} has a {score}% match based on: {factors}.',
    telugu: '{name} గారికి {score}% మ్యాచ్ ఉంది: {factors}.',
    hindi: '{name} का {score}% मैच स्कोर है: {factors}।',
    tamil: '{name} க்கு {score}% பொருத்தம் உள்ளது: {factors}.',
    kannada: '{name} ಅವರಿಗೆ {score}% ಮ್ಯಾಚ್ ಇದೆ: {factors}.',
    malayalam: '{name} ന് {score}% മാച്ച് ഉണ്ട്: {factors}.',
    bengali: '{name}-এর {score}% ম্যাচ রয়েছে: {factors}।',
    marathi: '{name} यांना {score}% मॅच आहे: {factors}.',
    gujarati: '{name} નો {score}% મેચ સ્કોર છે: {factors}.',
    punjabi: '{name} ਦਾ {score}% ਮੈਚ ਸਕੋਰ ਹੈ: {factors}।',
    odia: '{name}ଙ୍କର {score}% ମ୍ୟାଚ୍ ଅଛି: {factors}।',
    assamese: '{name}-ৰ {score}% মেচ আছে: {factors}।',
    urdu: '{name} کا {score}% میچ اسکور ہے: {factors}۔',
  },
  bookingDetailResult: {
    english: 'Booking {id} for "{title}" is at stage "{status}" (agreed price: {price}).',
    telugu: '"{title}" కోసం బుకింగ్ {id} ప్రస్తుత దశ "{status}" (ధర: {price}).',
    hindi: '"{title}" की बुकिंग {id} "{status}" चरण में है (कीमत: {price})।',
    tamil: '"{title}" முன்பதிவு {id} "{status}" நிலையில் உள்ளது (விலை: {price}).',
    kannada: '"{title}" ಬುಕಿಂಗ್ {id} "{status}" ಹಂತದಲ್ಲಿದೆ (ಬೆಲೆ: {price}).',
    malayalam: '"{title}" ബുക്കിംഗ് {id} "{status}" ഘട്ടത്തിലാണ് (നിരക്ക്: {price}).',
    bengali: '"{title}" বুকিং {id} "{status}" ধাপে আছে (দাম: {price})।',
    marathi: '"{title}" बुकिंग {id} "{status}" टप्प्यावर आहे (किंमत: {price}).',
    gujarati: '"{title}" બુકિંગ {id} "{status}" તબક્કામાં છે (કિંમત: {price}).',
    punjabi: '"{title}" ਬੁਕਿੰਗ {id} "{status}" ਪੜਾਅ ਤੇ ਹੈ (ਕੀਮਤ: {price})।',
    odia: '"{title}" ବୁକିଂ {id} "{status}" ସ୍ତରରେ ଅଛି (ମୂଲ୍ୟ: {price})।',
    assamese: '"{title}" বুকিং {id} "{status}" স্তৰত আছে (দাম: {price})।',
    urdu: '"{title}" کی بکنگ {id} "{status}" مرحلے پر ہے (قیمت: {price})۔',
  },
  applicantsCountResult: {
    english: 'You have {count} active applications/bookings: {names}.',
    telugu: 'మీకు {count} దరఖాస్తులు/బుకింగ్‌లు ఉన్నాయి: {names}.',
    hindi: 'आपके {count} आवेदन/बुकिंग हैं: {names}।',
    tamil: 'உங்களிடம் {count} விண்ணப்பங்கள்/முன்பதிவுகள் உள்ளன: {names}.',
    kannada: 'ನಿಮ್ಮಲ್ಲಿ {count} ಅರ್ಜಿಗಳು/ಬುಕಿಂಗ್‌ಗಳಿವೆ: {names}.',
    malayalam: 'നിങ്ങൾക്ക് {count} അപേക്ഷകൾ/ബുക്കിംഗുകൾ ഉണ്ട്: {names}.',
    bengali: 'আপনার {count}টি আবেদন/বুকিং আছে: {names}।',
    marathi: 'तुमचे {count} अर्ज/बुकिंग आहेत: {names}.',
    gujarati: 'તમારી પાસે {count} અરજીઓ/બુકિંગ છે: {names}.',
    punjabi: 'ਤੁਹਾਡੀਆਂ {count} ਅਰਜ਼ੀਆਂ/ਬੁਕਿੰਗਾਂ ਹਨ: {names}।',
    odia: 'ଆପଣଙ୍କର {count}ଟି ଆବେଦନ/ବୁକିଂ ଅଛି: {names}।',
    assamese: 'আপোনাৰ {count}টা আৱেদন/বুকিং আছে: {names}।',
    urdu: 'آپ کی {count} درخواستیں/بکنگز ہیں: {names}۔',
  },
  wageSummaryResult: {
    english: 'Average daily wage for {trade} is {avgWage}.',
    telugu: '{trade} పనివారి సగటు రోజువారీ కూలీ {avgWage}.',
    hindi: '{trade} की औसत दैनिक मजदूरी {avgWage} है।',
    tamil: '{trade} சராசரி தினசரி கூலி {avgWage}.',
    kannada: '{trade} ಸರಾಸರಿ ದಿನದ ಕೂಲಿ {avgWage}.',
    malayalam: '{trade} ശരാശരി ദിവസക്കൂലി {avgWage}.',
    bengali: '{trade}-এর গড় দৈনিক মজুরি {avgWage}।',
    marathi: '{trade} ची सरासरी रोजची मजुरी {avgWage} आहे.',
    gujarati: '{trade} ની સરેરાશ દૈનિક મજૂરી {avgWage} છે.',
    punjabi: '{trade} ਦੀ ਔਸਤ ਦਿਹਾੜੀ {avgWage} ਹੈ।',
    odia: '{trade} ର ହାରାହାରି ଦୈନିକ ମଜୁରୀ {avgWage}।',
    assamese: '{trade}-ৰ গড় দৈনিক মজুৰি {avgWage}।',
    urdu: '{trade} کی اوسط یومیہ اجرت {avgWage} ہے۔',
  },
};

export function formatQaTemplate(
  lang: Language,
  key: QaTemplateKey,
  vars: Record<string, string | number>
): string {
  let out = QA_TEMPLATES[key][lang] ?? QA_TEMPLATES[key].english;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}
