// ============================================================
// VoiceHire — 13-Language Rule-Based NLU & Concept Extractor
// Normalizes native-script question words, professions, skills,
// and marketplace concepts across all 13 supported languages.
// Zero paid AI APIs.
// ============================================================

import type { Language, Profession } from '../types/index.ts';

export type QueryConcept =
  | 'HOW_MUCH'
  | 'HOW_MANY'
  | 'HIGHEST_RATED'
  | 'CHEAPEST'
  | 'HIGHEST_PAY'
  | 'SPEAKS_LANG'
  | 'WHY_MATCHED'
  | 'WHO_APPLIED'
  | 'BOOKING_DETAILS'
  | 'EXPLAIN_PAGE'
  | 'SWITCH_ACCOUNT'
  | 'WORKERS'
  | 'JOBS'
  | 'AVAILABLE'
  | 'HELP';

export interface MultilingualQueryAnalysis {
  profession?: Profession;
  spokenLanguageFilter?: Language;
  skillQuery?: string;
  concepts: Set<QueryConcept>;
}

const PROFESSION_KEYWORDS: Record<Profession, string[]> = {
  painter: [
    'painter', 'painting', 'paint', 'whitewash', 'putty',
    'పెయింటర్', 'పెయింట్', 'पेंटर', 'रंग', 'பெயிண்டர்', 'பெயிண்ட்',
    'ಪೇಂಟರ್', 'ಬಣ್ಣ', 'പെയിന്റർ', 'পেন্টার', 'रंगकाम', 'પેઇન્ટર',
    'ਪੇਂਟਰ', 'ରଙ୍ଗ', 'ৰং', 'پینٹر',
  ],
  electrician: [
    'electrician', 'electrical', 'wiring', 'inverter', 'fuse', 'mcb',
    'ఎలక్ట్రీషియన్', 'వైరింగ్', 'కరెంట్', 'इलेक्ट्रीशियन', 'बिजली', 'वायरिंग',
    'எலக்ட்ரீஷியன்', 'மின்சாரம்', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'ವಿದ್ಯುತ್', 'ഇലക്ട്രീഷ്യൻ',
    'ইলেকট্রিশিয়ান', 'इलेक्ट्रिशियन', 'ઇલેક્ટ્રિશિયન', 'ਇਲੈਕਟ੍ਰੀਸ਼ੀਅਨ',
    'ଇଲେକ୍ଟ୍ରିସିଆନ୍', 'ইলেকট্ৰিচিয়ান', 'الیکٹریشن',
  ],
  plumber: [
    'plumber', 'plumbing', 'pipe', 'tap', 'leak', 'sink', 'motor',
    'ప్లంబర్', 'పైపు', 'కుళాయి', 'प्लंबर', 'नल', 'पाइप',
    'பிளம்பர்', 'குழாய்', 'ಪ್ಲಂಬರ್', 'ಪೈಪ್', 'പ്ലംബർ',
    'প্লাম্বার', 'प्लंबर', 'પ્લમ્બર', 'ਪਲੰਬਰ', 'ପ୍ଲମ୍ବର', 'প্লাম্বাৰ', 'پلمبر',
  ],
  carpenter: [
    'carpenter', 'carpentry', 'wood', 'furniture', 'door', 'cupboard',
    'కార్పెంటర్', 'వడ్రంగి', 'చెక్క', 'बढ़ई', 'कारपेंटर', 'लकड़ी',
    'தச்சர்', 'மரவேலை', 'ಬಡಗಿ', 'ಮರಗೆಲಸ', 'ആശാരി',
    'ছুতার', 'सुतार', 'સુથાર', 'ਤਰਖਾਣ', 'ବଢ଼େଇ', 'কাঠমিস্ত্ৰী', 'بڑھئی',
  ],
  decorator: [
    'decorator', 'decoration', 'decor', 'flower', 'mandap', 'stage',
    'డెకరేటర్', 'అలంకరణ', 'डेकोरेटर', 'सजावट', 'அலங்காரம்', 'ಅಲಂಕಾರ',
    'അലങ്കാരം', 'সাজসজ্জা', 'सजावट', 'શણગાર', 'ਸਜਾਵਟ', 'ସଜା', 'সজ্জা', 'سجاوٹ',
  ],
  household_helper: [
    'helper', 'household', 'cleaning', 'cleaner', 'maid', 'cook', 'gardener',
    'సహాయకుడు', 'శుభ్రత', 'हेल्पर', 'सफाई', 'உதவியாளர்', 'சுத்தம்',
    'ಸಹಾಯಕ', 'ಶುಚಿ', 'സഹായി', 'সহায়ক', 'मदतनीस', 'મદદનીશ',
    'ਮਦਦਗਾਰ', 'ସହାୟକ', 'সহায়ক', 'مددگار',
  ],
};

const SKILL_KEYWORDS: Array<{ canonical: string; terms: string[] }> = [
  { canonical: 'Wall Putty', terms: ['wall putty', 'putty', 'వాల్ పుట్టీ', 'పుట్టీ', 'वॉल पुट्टी', 'पुट्टी', 'வால் புட்டி', 'ವಾಲ್ ಪುಟ್ಟಿ'] },
  { canonical: 'House Wiring', terms: ['house wiring', 'wiring', 'హౌస్ వైరింగ్', 'వైరింగ్', 'हाउस वायरिंग', 'वायरिंग', 'வயரிங்', 'ವೈರಿಂಗ್'] },
  { canonical: 'Inverter Setup', terms: ['inverter', 'ఇన్వర్టర్', 'इन्वर्टर', 'இன்வெர்ட்டர்', 'ಇನ್ವರ್ಟರ್'] },
  { canonical: 'MCB & Fuse Repair', terms: ['mcb', 'fuse', 'ఫ్యూజ్', 'फ्यूज'] },
  { canonical: 'Pipe Fitting', terms: ['pipe fitting', 'పైపు ఫిట్టింగ్', 'पाइप फिटिंग'] },
  { canonical: 'Tap & Sink Repair', terms: ['tap', 'sink', 'ట్యాప్', 'సింక్', 'नल', 'सिंक'] },
  { canonical: 'Motor Installation', terms: ['motor', 'మోటార్', 'मोटर'] },
  { canonical: 'Tank Cleaning', terms: ['tank cleaning', 'ట్యాంక్', 'टैंक'] },
  { canonical: 'Waterproofing', terms: ['waterproofing', 'వాటర్‌ప్రూఫింగ్', 'वॉटरप्रूफिंग'] },
  { canonical: 'Wood Polish', terms: ['wood polish', 'polish', 'పాలిష్', 'पॉलिश'] },
  { canonical: 'Furniture Repair', terms: ['furniture', 'ఫర్నిచర్', 'फर्नीचर'] },
  { canonical: 'Deep Cleaning', terms: ['deep cleaning', 'cleaning', 'శుభ్రత', 'सफाई'] },
  { canonical: 'Flower Decoration', terms: ['flower', 'పూల', 'फूलों'] },
];

const LANGUAGE_MENTION_KEYWORDS: Record<Language, string[]> = {
  telugu: ['telugu', 'తెలుగు', 'तेलुगु', 'तेलुगू', 'தெலுங்கு', 'ತೆಲುಗು'],
  hindi: ['hindi', 'హిందీ', 'हिन्दी', 'हिंदी', 'இந்தி', 'ಹಿಂದಿ'],
  tamil: ['tamil', 'తమిళం', 'तमिल', 'தமிழ்', 'ತಮಿಳು'],
  kannada: ['kannada', 'కన్నడ', 'कन्नड़', 'கன்னடம்', 'ಕನ್ನಡ'],
  malayalam: ['malayalam', 'మలయాళం', 'मलयालम', 'മലയാളം'],
  bengali: ['bengali', 'బెంగాలీ', 'बंगाली', 'বাংলা'],
  marathi: ['marathi', 'మరాఠీ', 'मराठी'],
  gujarati: ['gujarati', 'గుజరాతీ', 'गुजराती', 'ગુજરાતી'],
  punjabi: ['punjabi', 'పంజాబీ', 'पंजाबी', 'ਪੰਜਾਬੀ'],
  odia: ['odia', 'oriya', 'ఒడియా', 'उड़िया', 'ଓଡ଼ିଆ'],
  assamese: ['assamese', 'అస్సామీ', 'असमिया', 'অসমীয়া'],
  urdu: ['urdu', 'ఉర్దూ', 'उर्दू', 'اردو'],
  english: ['english', 'ఇంగ్లీష్', 'అంగ్లం', 'अंग्रेजी', 'इंग्लिश', 'ஆங்கிலம்'],
};

const CONCEPT_KEYWORDS: Record<QueryConcept, string[]> = {
  HOW_MUCH: [
    'how much', 'wage', 'rate', 'salary', 'pay', 'cost', 'charge', 'price',
    'ఎంత', 'కూలీ', 'జీతం', 'రేటు', 'ధర', 'कितना', 'कितने रुपये', 'मजदूरी', 'दाम', 'किराया',
    'எவ்வளவு', 'சம்பளம்', 'கூலி', 'ಎಷ್ಟು', 'ಕೂಲಿ', 'ವೇತನ', 'എത്ര', 'കൂലി',
    'কত', 'মজুরি', 'किती', 'मजुरी', 'કેટલા', 'મજૂરી', 'ਕਿੰਨੇ', 'ਦਿਹਾੜੀ',
    'କେତେ', 'ମଜୁରୀ', 'কিমান', 'মজুৰি', 'کتنا', 'اجرت',
  ],
  HOW_MANY: [
    'how many', 'count', 'total', 'number of',
    'ఎంతమంది', 'ఎన్ని', 'మొత్తం', 'कितने', 'कुल', 'எத்தனை', 'மொத்தம்',
    'ಎಷ್ಟು ಜನ', 'ಒಟ್ಟು', 'എത്ര പേർ', 'കണക്ക്', 'কতজন', 'মোট', 'किती जण',
    'કેટલા', 'ਕਿੰਨੇ', 'କେତେ ଜଣ', 'কিমান জন', 'کتنے',
  ],
  HIGHEST_RATED: [
    'highest rated', 'best', 'top rated', 'top', 'rating', 'most experienced',
    'బెస్ట్', 'అత్యుత్తమ', 'రేటింగ్', 'మంచి', 'सबसे अच्छा', 'बेस्ट', 'रेटिंग',
    'சிறந்த', 'ரேட்டிங்', 'ಉತ್ತಮ', 'ರೇಟಿಂಗ್', 'മികച്ച', 'সেরা', 'सर्वोत्तम',
    'શ્રેષ્ઠ', 'ਵਧੀਆ', 'ଶ୍ରେଷ୍ଠ', 'শ্ৰেষ্ঠ', 'بہترین',
  ],
  CHEAPEST: [
    'cheapest', 'lowest', 'affordable', 'less wage', 'low rate', 'minimum wage',
    'తక్కువ', 'చౌక', 'सस्ता', 'कम दाम', 'कम मजदूरी', 'குறைந்த', 'ಕಡಿಮೆ',
    'കുറഞ്ഞ', 'কম দাম', 'स्वस्त', 'ઓછું', 'ਸਸਤਾ', 'କମ୍', 'কম', 'سستا',
  ],
  HIGHEST_PAY: [
    'highest pay', 'most pay', 'highest budget', 'biggest budget', 'best paying', 'max budget',
    'ఎక్కువ బడ్జెట్', 'ఎక్కువ డబ్బు', 'सबसे ज्यादा बजट', 'अधिक भुगतान', 'அதிக சம்பளம்',
  ],
  SPEAKS_LANG: [
    'speaks', 'speak', 'speaking', 'language',
    'మాట్లాడే', 'భాష', 'बोलने', 'भाषा', 'பேசும்', 'மொழி', 'ಮಾತನಾಡುವ', 'ಭಾಷೆ',
    'സംസാരിക്കുന്ന', 'বলা', 'बोलणारे', 'બોલતા', 'ਬੋਲਣ', 'କହୁଥିବା', 'কোৱা', 'بولنے',
  ],
  WHY_MATCHED: [
    'why', 'matched', 'match score', 'match breakdown', 'why this worker', 'why this job',
    'ఎందుకు', 'మ్యాచ్', 'क्यों', 'मैच', 'ஏன்', 'ಯಾಕೆ', 'എന്തുകൊണ്ട്', 'কেন',
    'का', 'કેમ', 'ਕਿਉਂ', 'କାହିଁকি', 'কিয়', 'کیوں',
  ],
  WHO_APPLIED: [
    'who applied', 'applicants', 'applied for my job', 'how many applications',
    'ఎవరు దరఖాస్తు', 'దరఖాస్తులు', 'किसने आवेदन', 'आवेदन', 'யார் விண்ணப்பித்தார்கள்',
    'ಯಾರು ಅರ್ಜಿ', 'ആരാണ് അപേക്ഷിച്ചത്', 'কে আবেদন', 'कोणी अर्ज', 'કોણે અરજી',
  ],
  BOOKING_DETAILS: [
    'booking status', 'booking stage', '8 stages', 'eight stages', 'next step', 'agreed price', 'agreed scope',
    'బుకింగ్ స్థితి', 'తదుపరి', 'దశలు', 'बुकिंग स्थिति', 'अगला कदम', 'चरण',
    'முன்பதிவு நிலை', 'ಬುಕಿಂಗ್ ಸ್ಥಿತಿ', 'ബുക്കിംഗ്', 'বুকিং',
  ],
  EXPLAIN_PAGE: [
    'this page', 'what can i do here', 'explain this page', 'where am i', 'about this page',
    'ఈ పేజీ', 'ఇక్కడ ఏం చేయాలి', 'यह पेज', 'यहाँ क्या कर सकते हैं', 'இந்த பக்கம்',
    'ಈ ಪುಟ', 'ഈ പേജ്', 'এই পেজ', 'हे पेज', 'આ પેજ', 'ਇਹ ਪੰਨਾ', 'ଏହି ପୃଷ୍ଠা', 'এই পৃষ্ঠা', 'یہ صفحہ',
  ],
  SWITCH_ACCOUNT: [
    'switch account', 'change account', 'reset demo', 'demo data', 'sign out', 'logout',
    'అకౌంట్ మార్చు', 'డెమో', 'రీసెట్', 'खाता बदलें', 'डेमो', 'रीसेट',
  ],
  WORKERS: [
    'worker', 'workers', 'పనివారు', 'కార్మికులు', 'कामगार', 'कारीगर', 'தொழிலாளி', 'தொழிலாளர்கள்',
    'ಕಾರ್ಮಿಕ', 'ಕಾರ್ಮಿಕರು', 'തൊഴിലാളി', 'কর্মী', 'कामगार', 'કારીગર', 'ਕਾਮਾ', 'ਕਾਮੇ',
    'କାରିଗର', 'কৰ্মী', 'کاریگر',
  ],
  JOBS: [
    'job', 'jobs', 'work', 'పని', 'ఉద్యోగం', 'ఉద్యోగాలు', 'काम', 'नौकरी', 'வேலை',
    'ಕೆಲಸ', 'ജോലി', 'কাজ', 'કામ', 'ਕੰਮ', 'କାମ', 'কাম', 'کام',
  ],
  AVAILABLE: [
    'available', 'free now', 'ready', 'అందుబాటులో', 'उपलब्ध', 'खाली', 'கிடைக்கும்',
    'ಲಭ್ಯ', 'ലഭ്യമാണ്', 'উপলব্ধ', 'उपलब्ध', 'ઉપલબ્ધ', 'ਉਪਲਬਧ', 'ଉପଲବ୍ଧ', 'উপলব্ধ', 'دستیاب',
  ],
  HELP: [
    'help', 'what can you do', 'commands', 'features', 'సహాయం', 'मदद', 'सहायता',
    'உதவி', 'ಸಹಾಯ', 'സഹായം', 'সাহায্য', 'मदत', 'મદદ', 'ਮਦਦ', 'ସାହାଯ୍ୟ', 'সহায়', 'مدد',
  ],
};

export function analyzeMultilingualQuery(text: string): MultilingualQueryAnalysis {
  const lower = text.toLowerCase().trim();
  const concepts = new Set<QueryConcept>();

  for (const [concept, terms] of Object.entries(CONCEPT_KEYWORDS) as [QueryConcept, string[]][]) {
    if (terms.some((t) => lower.includes(t.toLowerCase()))) {
      concepts.add(concept);
    }
  }

  let profession: Profession | undefined;
  for (const [prof, terms] of Object.entries(PROFESSION_KEYWORDS) as [Profession, string[]][]) {
    if (terms.some((t) => lower.includes(t.toLowerCase()))) {
      profession = prof;
      break;
    }
  }

  let spokenLanguageFilter: Language | undefined;
  if (concepts.has('SPEAKS_LANG')) {
    for (const [lang, terms] of Object.entries(LANGUAGE_MENTION_KEYWORDS) as [Language, string[]][]) {
      if (terms.some((t) => lower.includes(t.toLowerCase()))) {
        spokenLanguageFilter = lang;
        break;
      }
    }
  }

  let skillQuery: string | undefined;
  for (const entry of SKILL_KEYWORDS) {
    if (entry.terms.some((t) => lower.includes(t.toLowerCase()))) {
      skillQuery = entry.canonical;
      break;
    }
  }

  return {
    profession,
    spokenLanguageFilter,
    skillQuery,
    concepts,
  };
}
