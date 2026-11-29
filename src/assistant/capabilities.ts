// ============================================================
// VoiceHire — Website Capability Registry & Multilingual FAQ Base
// Grounded strictly in actual implemented routes & features
// across all 13 supported VoiceHire languages.
// ============================================================

import type { Language } from '../types/index.ts';

export interface WebsiteRouteCapability {
  path: string;
  name: string;
  description: string;
  roles: ('worker' | 'customer' | 'guest')[];
  voiceTriggers: string[];
}

export const WEBSITE_CAPABILITIES: WebsiteRouteCapability[] = [
  {
    path: '/',
    name: 'Home & Onboarding',
    description: 'Language-first onboarding, quick worker lookup, and voice-driven intent composer.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['home', 'start', 'landing'],
  },
  {
    path: '/find-work',
    name: 'Find Work',
    description: 'Search open jobs by voice or filter, check match breakdowns, read job details, and apply.',
    roles: ['worker', 'guest'],
    voiceTriggers: ['find work', 'jobs', 'find a job', 'nearby jobs'],
  },
  {
    path: '/hire',
    name: 'Hire Workers & Posted Jobs',
    description: 'Browse Chittoor workers by trade/wage/availability, view posted jobs, cancel open jobs, or pick matched workers.',
    roles: ['customer', 'guest'],
    voiceTriggers: ['hire', 'workers', 'posted jobs', 'browse workers'],
  },
  {
    path: '/hire/post-job',
    name: 'Post a Job',
    description: 'Create or edit a job request by voice or form, preview details, and publish to local workers.',
    roles: ['customer', 'guest'],
    voiceTriggers: ['post job', 'create job', 'hire someone'],
  },
  {
    path: '/bookings',
    name: 'Bookings & Applications',
    description: 'Track active applications and bookings across the 8-stage workflow from selection to completion rating.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['bookings', 'applications', 'my work'],
  },
  {
    path: '/profile',
    name: 'Profile & Dashboard',
    description: 'Register or edit worker/customer profile, switch accounts, set availability, or reset demo data.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['profile', 'dashboard', 'account', 'availability'],
  },
  {
    path: '/language',
    name: 'Language & Voice Settings',
    description: 'Choose from 12 Indian languages plus English, switch by voice, and preview assistant voices.',
    roles: ['worker', 'customer', 'guest'],
    voiceTriggers: ['language', 'voice settings', 'translation'],
  },
];

export type FaqId =
  | 'what_is_voicehire'
  | 'what_can_you_do'
  | 'how_it_works'
  | 'how_find_work'
  | 'how_apply'
  | 'how_post_job'
  | 'how_hire'
  | 'how_booking'
  | 'how_profile'
  | 'how_language'
  | 'how_matching'
  | 'switch_account_demo'
  | 'verification'
  | 'report_problem';

export interface KnowledgeEntry {
  id: FaqId;
  patterns: RegExp[];
  answer: string;
  localizedAnswers?: Partial<Record<Language, string>>;
  suggestedRoute?: string;
  suggestedActionLabel?: string;
}

export const WEBSITE_KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'what_is_voicehire',
    patterns: [
      /\b(what is this website|about voicehire|what is voicehire)\b/i,
      /వాయిస్‌హైర్ అంటే|ఈ వెబ్‌సైట్ ఏమిటి|वॉइसहायर क्या है|यह वेबसाइट क्या है/i,
    ],
    answer:
      'VoiceHire is a voice-first local jobs marketplace for skilled workers and households around Chittoor, Andhra Pradesh. You can find work, post jobs, and manage bookings in 12 Indian languages or English.',
    localizedAnswers: {
      telugu: 'VoiceHire అనేది చిత్తూరు ప్రాంతంలో నైపుణ్యం గల పనివారు మరియు గృహ అవసరాల కోసం వాయిస్ ఆధారిత లోకల్ జాబ్ మార్కెట్‌ప్లేస్. మీరు 13 భాషల్లో పని వెతకవచ్చు, పోస్ట్ చేయవచ్చు మరియు బుకింగ్‌లను నిర్వహించవచ్చు.',
      hindi: 'VoiceHire चित्तूर क्षेत्र में कुशल कामगारों और ग्राहकों के लिए एक वॉइस-फर्स्ट स्थानीय जॉब मार्केटप्लेस है। आप 13 भाषाओं में काम खोज सकते हैं, काम पोस्ट कर सकते हैं और बुकिंग प्रबंधित कर सकते हैं।',
      tamil: 'VoiceHire என்பது உள்ளூர் திறமையான தொழிலாளர்களுக்கும் வாடிக்கையாளர்களுக்கும் குரல் வழி வேலை சந்தையாகும். 13 மொழிகளில் வேலை தேடவும் பதிவு செய்யவும் முடியும்.',
      kannada: 'VoiceHire ಸ್ಥಳೀಯ ಕುಶಲ ಕಾರ್ಮಿಕರು ಮತ್ತು ಗ್ರಾಹಕರಿಗೆ ಧ್ವನಿ-ಆಧಾರಿತ ಉದ್ಯೋಗ ವೇದಿಕೆಯಾಗಿದೆ. ನೀವು 13 ಭಾಷೆಗಳಲ್ಲಿ ಕೆಲಸ ಹುಡುಕಬಹುದು ಮತ್ತು ಪೋಸ್ಟ್ ಮಾಡಬಹುದು.',
      malayalam: 'VoiceHire പ്രാദേശിക തൊഴിലാളികൾക്കും ഉപഭോക്താക്കൾക്കുമുള്ള വോയ്സ്-ഫസ്റ്റ് തൊഴിൽ വിപണിയാണ്. 13 ഭാഷകളിൽ ജോലി തിരയാനും പോസ്റ്റ് ചെയ്യാനും സാധിക്കും.',
      bengali: 'VoiceHire স্থানীয় দক্ষ কর্মী ও গ্রাহকদের জন্য একটি ভয়েস-ফার্স্ট কাজের প্ল্যাটফর্ম। আপনি ১৩টি ভাষায় কাজ খুঁজতে ও পোস্ট করতে পারেন।',
      marathi: 'VoiceHire हे स्थानिक कुशल कामगार आणि ग्राहकांसाठी व्हॉइस-फर्स्ट जॉब मार्केटप्लेस आहे. तुम्ही १३ भाषांमध्ये काम शोधू आणि पोस्ट करू शकता.',
      gujarati: 'VoiceHire સ્થાનિક કુશળ કારીગરો અને ગ્રાહકો માટે વોઇસ-ફર્સ્ટ જોબ માર્કેટપ્લેસ છે. તમે ૧૩ ભાષાઓમાં કામ શોધી અને પોસ્ટ કરી શકો છો.',
      punjabi: 'VoiceHire ਸਥਾਨਕ ਹੁਨਰਮੰਦ ਕਾਮਿਆਂ ਅਤੇ ਗਾਹਕਾਂ ਲਈ ਵੌਇਸ-ਫਰਸਟ ਜੌਬ ਮਾਰਕੀਟਪਲੇਸ ਹੈ। ਤੁਸੀਂ 13 ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ ਕੰਮ ਲੱਭ ਅਤੇ ਪੋਸਟ ਕਰ ਸਕਦੇ ਹੋ।',
      odia: 'VoiceHire ସ୍ଥାନୀୟ ଦକ୍ଷ କାରିଗର ଏବଂ ଗ୍ରାହକଙ୍କ ପାଇଁ ଏକ ଭଏସ୍-ଫର୍ଷ୍ଟ କାମ ମାର୍କେଟପ୍ଲେସ୍। ଆପଣ ୧୩ଟି ଭାଷାରେ କାମ ଖୋଜି ଏବଂ ପୋଷ୍ଟ କରିପାରିବେ।',
      assamese: 'VoiceHire স্থানীয় দক্ষ কৰ্মী আৰু গ্ৰাহকসকলৰ বাবে এটা ভয়েচ-ফাৰ্ষ্ট কামৰ প্লেটফৰ্ম। আপুনি ১৩টা ভাষাত কাম বিচাৰিব আৰু প’ষ্ট কৰিব পাৰে।',
      urdu: 'VoiceHire مقامی ہنرمند کاریگروں اور صارفین کے لیے وائس فرسٹ جاب مارکیٹ پلیس ہے۔ آپ 13 زبانوں میں کام تلاش اور پوسٹ کر سکتے ہیں۔',
    },
  },
  {
    id: 'what_can_you_do',
    patterns: [/\b(what can you do|commands|features)\b/i],
    answer:
      'I can navigate anywhere on VoiceHire, create worker or customer profiles, post or edit jobs, search workers or jobs by trade/skill/language, explain match scores, and manage your 8-stage bookings in 13 languages.',
    localizedAnswers: {
      telugu: 'నేను మీ ప్రొఫైల్ సృష్టించగలను, పని పోస్ట్ చేయగలను, పనివారిని లేదా ఉద్యోగాలను వెతకగలను, మ్యాచ్ స్కోర్లు వివరించగలను మరియు మీ బుకింగ్‌లను 13 భాషల్లో నిర్వహించగలను.',
      hindi: 'मैं आपकी प्रोफ़ाइल बना सकता हूँ, काम पोस्ट कर सकता हूँ, कामगार या काम खोज सकता हूँ, मैच स्कोर समझा सकता हूँ और 13 भाषाओं में बुकिंग प्रबंधित कर सकता हूँ।',
      tamil: 'நான் சுயவிவரம் உருவாக்கலாம், வேலை பதிவிடலாம், தொழிலாளர்கள் அல்லது வேலைகளைத் தேடலாம், மற்றும் 13 மொழிகளில் முன்பதிவுகளை நிர்வகிக்கலாம்.',
      kannada: 'ನಾನು ಪ್ರೊಫೈಲ್ ರಚಿಸಬಲ್ಲೆ, ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಬಲ್ಲೆ, ಕಾರ್ಮಿಕರು ಅಥವಾ ಕೆಲಸ ಹುಡುಕಬಲ್ಲೆ ಮತ್ತು 13 ಭಾಷೆಗಳಲ್ಲಿ ಬುಕಿಂಗ್ ನಿರ್ವಹಿಸಬಲ್ಲೆ.',
      malayalam: 'എനിക്ക് പ്രൊഫൈൽ ഉണ്ടാക്കാനും ജോലി പോസ്റ്റ് ചെയ്യാനും തൊഴിലാളികളെ തിരയാനും 13 ഭാഷകളിൽ ബുക്കിംഗുകൾ നിയന്ത്രിക്കാനും കഴിയും.',
      bengali: 'আমি প্রোফাইল তৈরি করতে, কাজ পোস্ট করতে, কর্মী বা কাজ খুঁজতে এবং ১৩টি ভাষায় বুকিং পরিচালনা করতে পারি।',
      marathi: 'मी प्रोफाइल तयार करू शकतो, काम पोस्ट करू शकतो, कामगार किंवा काम शोधू शकतो आणि १३ भाषांमध्ये बुकिंग व्यवस्थापित करू शकतो.',
      gujarati: 'હું પ્રોફાઇલ બનાવી શકું છું, કામ પોસ્ટ કરી શકું છું, કારીગરો શોધી શકું છું અને ૧૩ ભાષાઓમાં બુકિંગ સંભાળી શકું છું.',
      punjabi: 'ਮੈਂ ਪ੍ਰੋਫਾਈਲ ਬਣਾ ਸਕਦਾ ਹਾਂ, ਕੰਮ ਪੋਸਟ ਕਰ ਸਕਦਾ ਹਾਂ, ਕਾਮੇ ਲੱਭ ਸਕਦਾ ਹਾਂ ਅਤੇ 13 ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ ਬੁਕਿੰਗਾਂ ਸੰਭਾਲ ਸਕਦਾ ਹਾਂ।',
      odia: 'ମୁଁ ପ୍ରୋଫାଇଲ୍ ତିଆରି କରିପାରିବି, କାମ ପୋଷ୍ଟ କରିପାରିବି, କାରିଗର ଖୋଜିପାରିବି ଏବଂ ୧୩ଟି ଭାଷାରେ ବୁକିଂ ପରିଚାଳନା କରିପାରିବି।',
      assamese: 'মই প্ৰ’ফাইল বনাব পাৰোঁ, কাম প’ষ্ট কৰিব পাৰোঁ, কৰ্মী বিচাৰিব পাৰোঁ আৰু ১৩টা ভাষাত বুকিং পৰিচালনা কৰিব পাৰোঁ।',
      urdu: 'میں پروفائل بنا سکتا ہوں، کام پوسٹ کر سکتا ہوں، کاریگر یا کام تلاش کر سکتا ہوں اور 13 زبانوں میں بکنگز سنبھال سکتا ہوں۔',
    },
  },
  {
    id: 'how_it_works',
    patterns: [
      /\b(how does (?:this|voicehire) work|how it works)\b/i,
      /ఎలా పనిచేస్తుంది|कैसे काम करता है/i,
    ],
    answer:
      'Workers create a voice profile or search open jobs, and customers post work by voice or text. VoiceHire matches them by trade skills, locality, daily rate, and availability, then tracks scope and completion in Bookings.',
    localizedAnswers: {
      telugu: 'పనివారు వాయిస్ ప్రొఫైల్ సృష్టించి ఉద్యోగాలు వెతుకుతారు, కస్టమర్లు పని పోస్ట్ చేస్తారు. VoiceHire నైపుణ్యం, ప్రాంతం, కూలీ మరియు అందుబాటు ఆధారంగా జత చేస్తుంది, తర్వాత బుకింగ్స్‌లో 8 దశల్లో ట్రాక్ చేస్తుంది.',
      hindi: 'कामगार अपनी वॉइस प्रोफ़ाइल बनाते हैं या काम खोजते हैं, और ग्राहक काम पोस्ट करते हैं। VoiceHire कौशल, स्थान, मजदूरी और उपलब्धता के आधार पर मिलान करता है और बुकिंग्स में 8 चरणों में ट्रैक करता है।',
    },
  },
  {
    id: 'how_find_work',
    patterns: [/\b(how (?:do i|to|can i) find (?:work|jobs?))\b/i],
    answer:
      'You can find jobs in the Find Work section by speaking your trade and area. I can open Find Work for you. Would you like me to?',
    localizedAnswers: {
      telugu: 'మీరు Find Work పేజీలో మీ పని మరియు ప్రాంతం చెప్పి ఉద్యోగాలు వెతకవచ్చు. నేను Find Work తెరవమంటారా?',
      hindi: 'आप Find Work पेज में अपना काम और इलाका बोलकर काम खोज सकते हैं। क्या मैं Find Work खोलूँ?',
    },
    suggestedRoute: '/find-work',
    suggestedActionLabel: 'open Find Work',
  },
  {
    id: 'how_apply',
    patterns: [/\b(how (?:do i|to|can i) apply)\b/i],
    answer:
      'Open any job in Find Work, review its pay and requirements, and tap Accept Job — or tell me "Apply for this job" after selecting one.',
    localizedAnswers: {
      telugu: 'Find Work లో ఏదైనా పనిని తెరిచి, వేతనం మరియు వివరాలు చూసి Accept Job నొక్కండి — లేదా నాతో "Apply for this job" అని చెప్పండి.',
      hindi: 'Find Work में कोई भी काम खोलें, वेतन और विवरण देखें और Accept Job दबाएं — या मुझे "Apply for this job" बोलें।',
    },
    suggestedRoute: '/find-work',
    suggestedActionLabel: 'open Find Work',
  },
  {
    id: 'how_post_job',
    patterns: [/\b(how (?:do i|to|can i) post a job)\b/i],
    answer:
      'You can post a job in the Post Job page by speaking the trade, locality, date, and budget. Would you like me to open Post Job?',
    localizedAnswers: {
      telugu: 'మీరు Post Job పేజీలో పని రకం, ప్రాంతం, తేదీ మరియు బడ్జెట్ చెప్పి పని పోస్ట్ చేయవచ్చు. Post Job తెరవమంటారా?',
      hindi: 'आप Post Job पेज में काम, जगह, तारीख और बजट बोलकर काम पोस्ट कर सकते हैं। क्या मैं Post Job खोलूँ?',
    },
    suggestedRoute: '/hire/post-job',
    suggestedActionLabel: 'open Post Job',
  },
  {
    id: 'how_hire',
    patterns: [/\b(how (?:do i|to|can i) hire)\b/i],
    answer:
      'Browse skilled workers in Hire Workers or post a job to see ranked local matches. Would you like me to open Hire Workers?',
    localizedAnswers: {
      telugu: 'Hire Workers లో నైపుణ్యం గల పనివారిని చూడవచ్చు లేదా పని పోస్ట్ చేసి మ్యాచ్ అయ్యే వారిని ఎంచుకోవచ్చు. Hire Workers తెరవమంటారా?',
      hindi: 'Hire Workers में कामगारों को देखें या काम पोस्ट करके रैंक किए गए मैच देखें। क्या मैं Hire Workers खोलूँ?',
    },
    suggestedRoute: '/hire',
    suggestedActionLabel: 'open Hire Workers',
  },
  {
    id: 'how_booking',
    patterns: [/\b(how (?:does )?booking work|how (?:do i|to) book|8 stages|eight stages|booking stages)\b/i],
    answer:
      'Bookings follow 8 steps in the Bookings page: 1) Job Posted, 2) Worker Selected, 3) Worker Accepted, 4) Scope & Price Confirmed, 5) Booking Confirmed, 6) Work Started, 7) Work Completed, and 8) Completed & Rated.',
    localizedAnswers: {
      telugu: 'బుకింగ్స్ పేజీలో 8 దశలు ఉంటాయి: 1) పని పోస్ట్, 2) పనివారు ఎంపిక, 3) పనివారు అంగీకారం, 4) పని & ధర ఖరారు, 5) బుకింగ్ ఖరారు, 6) పని ప్రారంభం, 7) పని పూర్తి, 8) రేటింగ్ మరియు నిర్ధారణ.',
      hindi: 'बुकिंग्स में 8 चरण होते हैं: 1) काम पोस्ट, 2) कामगार चयन, 3) कामगार स्वीकृति, 4) काम और दाम तय, 5) बुकिंग पक्की, 6) काम शुरू, 7) काम पूरा, और 8) रेटिंग व पुष्टि।',
    },
    suggestedRoute: '/bookings',
    suggestedActionLabel: 'open Bookings',
  },
  {
    id: 'how_matching',
    patterns: [/\b(how (?:does )?matching work|how do you rank|match score)\b/i],
    answer:
      'VoiceHire ranks workers and jobs across 5 real factors: Trade & Skill Fit (40%), Location Distance (25%), Budget/Wage Fit (20%), Availability (10%), and Experience & Rating (5%).',
    localizedAnswers: {
      telugu: 'VoiceHire 5 అంశాల ఆధారంగా ర్యాంక్ ఇస్తుంది: పని & నైపుణ్యం (40%), దూరం (25%), బడ్జెట్/కూలీ (20%), అందుబాటు (10%), అనుభవం & రేటింగ్ (5%).',
      hindi: 'VoiceHire 5 कारकों पर रैंक करता है: काम और कौशल (40%), दूरी (25%), बजट/मजदूरी (20%), उपलब्धता (10%), और अनुभव व रेटिंग (5%)।',
    },
  },
  {
    id: 'switch_account_demo',
    patterns: [/\b(switch account|change account|reset demo|demo data)\b/i],
    answer:
      'Go to Profile to switch between Worker and Customer demo accounts, register a new account, or reset demo data.',
    localizedAnswers: {
      telugu: 'ప్రొఫైల్ పేజీలో మీరు పనివారు లేదా కస్టమర్ అకౌంట్‌కు మారవచ్చు, కొత్త అకౌంట్ సృష్టించవచ్చు లేదా డెమో డేటాను రీసెట్ చేయవచ్చు.',
      hindi: 'प्रोफ़ाइल पेज में आप कामगार या ग्राहक खाते में बदल सकते हैं, नया खाता बना सकते हैं या डेमो डेटा रीसेट कर सकते हैं।',
    },
    suggestedRoute: '/profile',
    suggestedActionLabel: 'open Profile',
  },
  {
    id: 'how_profile',
    patterns: [/\b(how (?:do i|to|can i) (?:change|edit|update) (?:my )?profile)\b/i],
    answer:
      'You can edit your name, location, skills, daily rate, or availability in Profile, or just tell me something like "Change my location to Tirupati."',
    localizedAnswers: {
      telugu: 'మీరు ప్రొఫైల్‌లో లేదా నాకు వాయిస్‌తో చెప్పి పేరు, ప్రాంతం, నైపుణ్యాలు, కూలీ లేదా అందుబాటు స్థితిని మార్చవచ్చు.',
      hindi: 'आप प्रोफ़ाइल में या मुझे बोलकर अपना नाम, स्थान, कौशल, मजदूरी या उपलब्धता बदल सकते हैं।',
    },
    suggestedRoute: '/profile',
    suggestedActionLabel: 'open Profile',
  },
  {
    id: 'how_language',
    patterns: [/\b(how (?:do i|to|can i) change (?:the )?language)\b/i],
    answer:
      'Just say a language like "Speak Telugu" or "Change language to Hindi", or open Language Settings to pick from 12 Indian languages and English.',
    localizedAnswers: {
      telugu: '"తెలుగులో మాట్లాడు" లేదా "Speak Hindi" అని చెప్పండి, లేదా లాంగ్వేజ్ సెట్టింగ్స్‌లో 13 భాషల్లో ఒకదాన్ని ఎంచుకోండి.',
      hindi: '"हिंदी में बोलो" या "Speak Telugu" कहें, या भाषा सेटिंग्स में 13 भाषाओं में से कोई चुनें।',
    },
    suggestedRoute: '/language',
    suggestedActionLabel: 'open Language Settings',
  },
  {
    id: 'verification',
    patterns: [/\b(what does verification mean|verified|is this verified)\b/i],
    answer:
      'Sample listings are labeled Demo and new profiles are saved locally in your browser. VoiceHire does not claim third-party government ID or background verification.',
    localizedAnswers: {
      telugu: 'డెమో ప్రొఫైల్స్ శాంపిల్ కోసం ఉన్నాయి, కొత్త ప్రొఫైల్స్ మీ బ్రౌజర్‌లో సేవ్ అవుతాయి. ఇక్కడ ప్రభుత్వ ఐడీ వెరిఫికేషన్ లేదు.',
      hindi: 'डेमो लिस्टिंग नमूने के लिए हैं और नई प्रोफ़ाइल आपके ब्राउज़र में सेव होती हैं। इसमें सरकारी आईडी सत्यापन शामिल नहीं है।',
    },
  },
  {
    id: 'report_problem',
    patterns: [/\b(report a problem|report issue|support|help desk)\b/i],
    answer:
      'This app runs locally without a live support ticket backend. You can cancel open jobs in Hire Workers, decline a booking in Bookings, or reset demo data in Profile.',
    localizedAnswers: {
      telugu: 'మీరు Hire Workers లో పనిని రద్దు చేయవచ్చు, Bookings లో బుకింగ్ తిరస్కరించవచ్చు లేదా Profile లో డెమో డేటా రీసెట్ చేయవచ్చు.',
      hindi: 'आप Hire Workers में काम रद्द कर सकते हैं, Bookings में बुकिंग अस्वीकार कर सकते हैं, या Profile में डेमो डेटा रीसेट कर सकते हैं।',
    },
  },
];

export function getLocalizedFaqAnswer(entry: KnowledgeEntry, lang: Language): string {
  return entry.localizedAnswers?.[lang] ?? entry.answer;
}

const PAGE_HELP: Record<string, Partial<Record<Language, string>>> = {
  '/': {
    english: 'You are on the Home page. You can pick your language, search for workers or jobs, or tap the mic to start voice onboarding.',
    telugu: 'మీరు హోమ్ పేజీలో ఉన్నారు. ఇక్కడ భాష ఎంచుకోవచ్చు, పనివారిని లేదా ఉద్యోగాలను వెతకవచ్చు, లేదా మైక్ నొక్కి వాయిస్ ద్వారా ప్రారంభించవచ్చు.',
    hindi: 'आप होम पेज पर हैं। यहाँ आप भाषा चुन सकते हैं, कामगार या काम खोज सकते हैं, या माइक दबाकर वॉइस ऑनबोर्डिंग शुरू कर सकते हैं।',
  },
  '/find-work': {
    english: 'You are on Find Work. Browse open local jobs, check match scores, listen to job details, or say "Apply for this job".',
    telugu: 'మీరు Find Work పేజీలో ఉన్నారు. ఓపెన్ ఉద్యోగాలు చూడండి, మ్యాచ్ స్కోర్ తెలుసుకోండి, లేదా "Apply for this job" అని చెప్పండి.',
    hindi: 'आप Find Work पेज पर हैं। खुले काम देखें, मैच स्कोर जानें, या "Apply for this job" कहें।',
  },
  '/hire': {
    english: 'You are on Hire Workers. Filter local workers by trade, availability, or wage, view your posted jobs, or say "Post a job".',
    telugu: 'మీరు Hire Workers పేజీలో ఉన్నారు. పనివారిని ఫిల్టర్ చేయండి, మీ పోస్ట్ చేసిన పనులు చూడండి, లేదా "Post a job" అని చెప్పండి.',
    hindi: 'आप Hire Workers पेज पर हैं। कामगारों को फ़िल्टर करें, अपने पोस्ट किए गए काम देखें, या "Post a job" कहें।',
  },
  '/hire/post-job': {
    english: 'You are on Post a Job. Speak or fill the trade, location, date, and budget to publish a job to local workers.',
    telugu: 'మీరు Post a Job పేజీలో ఉన్నారు. పని రకం, ప్రాంతం, తేదీ మరియు బడ్జెట్ చెప్పి కొత్త పనిని పోస్ట్ చేయండి.',
    hindi: 'आप Post a Job पेज पर हैं। काम, जगह, तारीख और बजट बताकर नया काम पोस्ट करें।',
  },
  '/bookings': {
    english: 'You are on Bookings. Track your 8-stage job progress, confirm or decline bookings, mark work started/completed, and submit ratings.',
    telugu: 'మీరు Bookings పేజీలో ఉన్నారు. మీ 8 దశల పని స్థితిని చూడండి, బుకింగ్ ఖరారు చేయండి లేదా రేటింగ్ ఇవ్వండి.',
    hindi: 'आप Bookings पेज पर हैं। 8-चरण की प्रगति देखें, बुकिंग पक्की करें, या रेटिंग दें।',
  },
  '/profile': {
    english: 'You are on Profile & Dashboard. Create or edit your worker/customer profile, switch demo accounts, or update your availability.',
    telugu: 'మీరు Profile & Dashboard లో ఉన్నారు. మీ ప్రొఫైల్ సృష్టించండి లేదా మార్చండి, అకౌంట్ మారండి, లేదా అందుబాటు స్థితిని మార్చండి.',
    hindi: 'आप Profile & Dashboard पर हैं। अपनी प्रोफ़ाइल बनाएं या बदलें, खाता बदलें, या उपलब्धता अपडेट करें।',
  },
  '/language': {
    english: 'You are on Language & Voice Settings. Choose any of the 13 languages, test your microphone, or pick your preferred speech voice.',
    telugu: 'మీరు Language & Voice Settings లో ఉన్నారు. 13 భాషల్లో ఒకదాన్ని ఎంచుకోండి, మైక్ పరీక్షించండి లేదా వాయిస్ ఎంచుకోండి.',
    hindi: 'आप Language & Voice Settings पर हैं। 13 भाषाओं में से चुनें, माइक टेस्ट करें, या अपनी पसंदीदा आवाज़ चुनें।',
  },
};

export function getPageHelpAnswer(route: string, lang: Language): string {
  const normalized = route.startsWith('/hire/post-job') ? '/hire/post-job' : route;
  const entry = PAGE_HELP[normalized] ?? PAGE_HELP['/'];
  return entry[lang] ?? entry.english ?? WEBSITE_CAPABILITIES[0].description;
}
