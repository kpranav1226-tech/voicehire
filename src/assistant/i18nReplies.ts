// ============================================================
// VoiceHire — Multilingual Assistant Speech & Reply Localizer
// Enables the zero-API voice assistant to respond and speak
// naturally across all 13 supported VoiceHire languages.
// ============================================================

import type { Language } from '../types/index.ts';

export type AssistantPhraseKey =
  | 'welcome'
  | 'didNotHear'
  | 'cancelled'
  | 'workflowCancelled'
  | 'openingProfile'
  | 'openingHire'
  | 'openingFindWork'
  | 'openingBookings'
  | 'openingLanguage'
  | 'askName'
  | 'askPhone'
  | 'askTrade'
  | 'askArea'
  | 'askExperience'
  | 'askJobCategory'
  | 'askJobDesc'
  | 'askJobLocation'
  | 'askJobDate'
  | 'askJobBudget'
  | 'noWorkersFound'
  | 'noJobsFound'
  | 'notSignedIn';

const PHRASES: Record<Language, Record<AssistantPhraseKey, string>> = {
  english: {
    welcome: 'Hi! I am your VoiceHire assistant. Ask me anything, search jobs, update your profile, or navigate anywhere.',
    didNotHear: "I didn't hear anything. Tap the mic and try again.",
    cancelled: 'Okay, cancelled.',
    workflowCancelled: 'Workflow cancelled.',
    openingProfile: 'Opening your profile and dashboard.',
    openingHire: 'Opening Hire Workers.',
    openingFindWork: 'Opening Find Work.',
    openingBookings: 'Opening your bookings.',
    openingLanguage: 'Opening language settings.',
    askName: 'What is your full name?',
    askPhone: 'What is your 10-digit mobile number?',
    askTrade: 'What work do you do, like painter, electrician, or plumber?',
    askArea: 'Which city or area do you work in?',
    askExperience: 'How many years of experience do you have?',
    askJobCategory: 'What kind of worker do you need, like an electrician, plumber, or painter?',
    askJobDesc: 'Briefly describe the work you need done.',
    askJobLocation: 'Where is the work located?',
    askJobDate: 'When do you need the work done?',
    askJobBudget: 'What is your budget in rupees?',
    noWorkersFound: 'I could not find matching workers right now.',
    noJobsFound: 'No matching open jobs were found right now.',
    notSignedIn: 'You are not signed in yet. Want me to open Profile?',
  },
  hindi: {
    welcome: 'नमस्ते! मैं आपका VoiceHire सहायक हूँ। आप मुझसे काम खोजने, प्रोफ़ाइल बदलने या जॉब पोस्ट करने के लिए कह सकते हैं।',
    didNotHear: 'मुझे कुछ सुनाई नहीं दिया। माइक दबाकर फिर से बोलें।',
    cancelled: 'ठीक है, रद्द कर दिया गया।',
    workflowCancelled: 'प्रक्रिया रद्द कर दी गई।',
    openingProfile: 'आपकी प्रोफ़ाइल और डैशबोर्ड खोल रहा हूँ।',
    openingHire: 'कामगार खोजने का पेज खोल रहा हूँ।',
    openingFindWork: 'काम खोजने का पेज खोल रहा हूँ।',
    openingBookings: 'आपकी बुकिंग्स खोल रहा हूँ।',
    openingLanguage: 'भाषा सेटिंग्स खोल रहा हूँ।',
    askName: 'आपका पूरा नाम क्या है?',
    askPhone: 'आपका 10 अंकों का मोबाइल नंबर क्या है?',
    askTrade: 'आप कौन सा काम करते हैं, जैसे पेंटर, इलेक्ट्रीशियन या प्लंबर?',
    askArea: 'आप किस शहर या इलाके में काम करते हैं?',
    askExperience: 'आपको कितने वर्षों का अनुभव है?',
    askJobCategory: 'आपको किस तरह के कामगार की ज़रूरत है, जैसे इलेक्ट्रीशियन, प्लंबर या पेंटर?',
    askJobDesc: 'आपको कौन सा काम करवाना है, संक्षेप में बताएं।',
    askJobLocation: 'काम किस जगह पर है?',
    askJobDate: 'आपको यह काम कब करवाना है?',
    askJobBudget: 'आपका बजट कितने रुपये है?',
    noWorkersFound: 'अभी इस खोज के लिए कोई कामगार नहीं मिला।',
    noJobsFound: 'अभी कोई खुला काम नहीं मिला।',
    notSignedIn: 'आपने अभी साइन इन नहीं किया है। क्या मैं प्रोफ़ाइल खोलूँ?',
  },
  telugu: {
    welcome: 'నమస్కారం! నేను మీ VoiceHire సహాయకుడిని. ఉద్యోగాలు వెతకడానికి, ప్రొఫైల్ మార్చడానికి లేదా పని పోస్ట్ చేయడానికి నన్ను అడగండి.',
    didNotHear: 'నాకు ఏమీ వినిపించలేదు. మైక్ నొక్కి మళ్ళీ చెప్పండి.',
    cancelled: 'సరే, రద్దు చేశాను.',
    workflowCancelled: 'ప్రక్రియ రద్దు చేయబడింది.',
    openingProfile: 'మీ ప్రొఫైల్ మరియు డాష్‌బోర్డ్ తెరుస్తున్నాను.',
    openingHire: 'పనివారిని చూసే పేజీ తెరుస్తున్నాను.',
    openingFindWork: 'పని వెతికే పేజీ తెరుస్తున్నాను.',
    openingBookings: 'మీ బుకింగ్‌లు తెరుస్తున్నాను.',
    openingLanguage: 'భాష సెట్టింగ్స్ తెరుస్తున్నాను.',
    askName: 'మీ పూర్తి పేరు ఏమిటి?',
    askPhone: 'మీ 10 అంకెల మొబైల్ నంబర్ చెప్పండి.',
    askTrade: 'మీరు ఏ పని చేస్తారు, ఉదాహరణకు పెయింటర్, ఎలక్ట్రీషియన్ లేదా ప్లంబర్?',
    askArea: 'మీరు ఏ ఊరు లేదా ప్రాంతంలో పని చేస్తారు?',
    askExperience: 'మీకు ఎన్ని సంవత్సరాల అనుభవం ఉంది?',
    askJobCategory: 'మీకు ఏ పనివారు కావాలి, ఉదాహరణకు ఎలక్ట్రీషియన్, ప్లంబర్ లేదా పెయింటర్?',
    askJobDesc: 'చేయాల్సిన పని గురించి క్లుప్తంగా చెప్పండి.',
    askJobLocation: 'పని ఎక్కడ చేయాలి?',
    askJobDate: 'మీకు ఈ పని ఎప్పుడు కావాలి?',
    askJobBudget: 'మీ బడ్జెట్ ఎన్ని రూపాయలు?',
    noWorkersFound: 'ప్రస్తుతం సరిపోయే పనివారు దొరకలేదు.',
    noJobsFound: 'ప్రస్తుతం సరిపోయే ఉద్యోగాలు దొరకలేదు.',
    notSignedIn: 'మీరు ఇంకా సైన్ ఇన్ కాలేదు. ప్రొఫైల్ తెరవాలా?',
  },
  tamil: {
    welcome: 'வணக்கம்! நான் உங்கள் VoiceHire உதவியாளர். வேலை தேட, சுயவிவரத்தை மாற்ற அல்லது வேலை பதிவு செய்ய என்னிடம் கேளுங்கள்.',
    didNotHear: 'எதுவும் கேட்கவில்லை. மைக்கை அழுத்தி மீண்டும் சொல்லுங்கள்.',
    cancelled: 'சரி, ரத்து செய்யப்பட்டது.',
    workflowCancelled: 'செயல்முறை ரத்து செய்யப்பட்டது.',
    openingProfile: 'உங்கள் சுயவிவரத்தைத் திறக்கிறேன்.',
    openingHire: 'தொழிலாளர்கள் பக்கத்தைத் திறக்கிறேன்.',
    openingFindWork: 'வேலை தேடும் பக்கத்தைத் திறக்கிறேன்.',
    openingBookings: 'உங்கள் முன்பதிவுகளைத் திறக்கிறேன்.',
    openingLanguage: 'மொழி அமைப்புகளைத் திறக்கிறேன்.',
    askName: 'உங்கள் முழுப் பெயர் என்ன?',
    askPhone: 'உங்கள் 10 இலக்க கைபேசி எண் என்ன?',
    askTrade: 'நீங்கள் என்ன வேலை செய்கிறீர்கள், பெயிண்டர், எலக்ட்ரீஷியன் அல்லது பிளம்பர்?',
    askArea: 'நீங்கள் எந்த ஊர் அல்லது பகுதியில் வேலை செய்கிறீர்கள்?',
    askExperience: 'உங்களுக்கு எத்தனை ஆண்டுகள் அனுபவம் உள்ளது?',
    askJobCategory: 'உங்களுக்கு எந்தத் தொழிலாளி தேவை?',
    askJobDesc: 'செய்ய வேண்டிய வேலையைச் சுருக்கமாகச் சொல்லுங்கள்.',
    askJobLocation: 'வேலை எங்கே உள்ளது?',
    askJobDate: 'இந்த வேலை எப்போது தேவை?',
    askJobBudget: 'உங்கள் பட்ஜெட் எவ்வளவு ரூபாய்?',
    noWorkersFound: 'தற்போது பொருத்தமான தொழிலாளர்கள் கிடைக்கவில்லை.',
    noJobsFound: 'தற்போது பொருத்தமான வேலைகள் கிடைக்கவில்லை.',
    notSignedIn: 'நீங்கள் இன்னும் உள்நுழையவில்லை. சுயவிவரத்தைத் திறக்கட்டுமா?',
  },
  kannada: {
    welcome: 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ VoiceHire ಸಹಾಯಕ. ಕೆಲಸ ಹುಡುಕಲು, ಪ್ರೊಫೈಲ್ ಬದಲಾಯಿಸಲು ಅಥವಾ ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಲು ನನ್ನನ್ನು ಕೇಳಿ.',
    didNotHear: 'ನನಗೆ ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಹೇಳಿ.',
    cancelled: 'ಸರಿ, ರದ್ದು ಮಾಡಲಾಗಿದೆ.',
    workflowCancelled: 'ಪ್ರಕ್ರಿಯೆಯನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
    openingProfile: 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    openingHire: 'ಕಾರ್ಮಿಕರ ಪುಟವನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    openingFindWork: 'ಕೆಲಸ ಹುಡುಕುವ ಪುಟವನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    openingBookings: 'ನಿಮ್ಮ ಬುಕಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    openingLanguage: 'ಭಾಷೆ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯುತ್ತಿದ್ದೇನೆ.',
    askName: 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಏನು?',
    askPhone: 'ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಹೇಳಿ.',
    askTrade: 'ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?',
    askArea: 'ನೀವು ಯಾವ ಊರು ಅಥವಾ ಪ್ರದೇಶದಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ?',
    askExperience: 'ನಿಮಗೆ ಎಷ್ಟು ವರ್ಷಗಳ ಅನುಭವವಿದೆ?',
    askJobCategory: 'ನಿಮಗೆ ಯಾವ ಕೆಲಸಗಾರರು ಬೇಕು?',
    askJobDesc: 'ಮಾಡಬೇಕಾದ ಕೆಲಸವನ್ನು ಸಂಕ್ಷಿಪ್ತವಾಗಿ ಹೇಳಿ.',
    askJobLocation: 'ಕೆಲಸ ಎಲ್ಲಿ ನಡೆಯಬೇಕು?',
    askJobDate: 'ನಿಮಗೆ ಈ ಕೆಲಸ ಯಾವಾಗ ಬೇಕು?',
    askJobBudget: 'ನಿಮ್ಮ ಬಜೆಟ್ ಎಷ್ಟು ರೂಪಾಯಿ?',
    noWorkersFound: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಕಾರ್ಮಿಕರು ಸಿಗಲಿಲ್ಲ.',
    noJobsFound: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಕೆಲಸಗಳು ಸಿಗಲಿಲ್ಲ.',
    notSignedIn: 'ನೀವು ಇನ್ನೂ ಸೈನ್ ಇನ್ ಆಗಿಲ್ಲ. ಪ್ರೊಫೈಲ್ ತೆರೆಯಲೇ?',
  },
  malayalam: {
    welcome: 'നമസ്കാരം! ഞാൻ നിങ്ങളുടെ VoiceHire സഹായിയാണ്. ജോലി തിരയാനും പ്രൊഫൈൽ മാറ്റാനും എന്നോട് ചോദിക്കൂ.',
    didNotHear: 'ഒന്നും കേട്ടില്ല. മൈക്ക് അമർത്തി വീണ്ടും പറയൂ.',
    cancelled: 'ശരി, റദ്ദാക്കി.',
    workflowCancelled: 'പ്രക്രിയ റദ്ദാക്കി.',
    openingProfile: 'നിങ്ങളുടെ പ്രൊഫൈൽ തുറക്കുന്നു.',
    openingHire: 'തൊഴിലാളികളെ തിരയുന്ന പേജ് തുറക്കുന്നു.',
    openingFindWork: 'ജോലി തിരയുന്ന പേജ് തുറക്കുന്നു.',
    openingBookings: 'നിങ്ങളുടെ ബുക്കിംഗുകൾ തുറക്കുന്നു.',
    openingLanguage: 'ഭാഷാ ക്രമീകരണങ്ങൾ തുറക്കുന്നു.',
    askName: 'നിങ്ങളുടെ മുഴുവൻ പേര് എന്താണ്?',
    askPhone: 'നിങ്ങളുടെ 10 അക്ക മൊബൈൽ നമ്പർ പറയൂ.',
    askTrade: 'നിങ്ങൾ എന്ത് ജോലിയാണ് ചെയ്യുന്നത്?',
    askArea: 'നിങ്ങൾ ഏത് സ്ഥലത്താണ് ജോലി ചെയ്യുന്നത്?',
    askExperience: 'നിങ്ങൾക്ക് എത്ര വർഷത്തെ പരിചയമുണ്ട്?',
    askJobCategory: 'നിങ്ങൾക്ക് ഏത് തരം തൊഴിലാളിയെയാണ് വേണ്ടത്?',
    askJobDesc: 'ചെയ്യേണ്ട ജോലിയെക്കുറിച്ച് ചുരുക്കി പറയൂ.',
    askJobLocation: 'ജോലി എവിടെയാണ്?',
    askJobDate: 'എപ്പോഴാണ് ജോലി വേണ്ടത്?',
    askJobBudget: 'നിങ്ങളുടെ ബജറ്റ് എത്ര രൂപയാണ്?',
    noWorkersFound: 'അനുയോജ്യമായ തൊഴിലാളികളെ കണ്ടെത്താനായില്ല.',
    noJobsFound: 'അനുയോജ്യമായ ജോലികൾ കണ്ടെത്താനായില്ല.',
    notSignedIn: 'നിങ്ങൾ സൈൻ ഇൻ ചെയ്തിട്ടില്ല. പ്രൊഫൈൽ തുറക്കട്ടെ?',
  },
  bengali: {
    welcome: 'নমস্কার! আমি আপনার VoiceHire সহকারী। কাজ খুঁজতে, প্রোফাইল বদলাতে বা কাজ পোস্ট করতে আমাকে বলুন।',
    didNotHear: 'কিছু শুনতে পাইনি। মাইক টিপে আবার বলুন।',
    cancelled: 'ঠিক আছে, বাতিল করা হয়েছে।',
    workflowCancelled: 'প্রক্রিয়া বাতিল করা হয়েছে।',
    openingProfile: 'আপনার প্রোফাইল খুলছি।',
    openingHire: 'কর্মী খোঁজার পেজ খুলছি।',
    openingFindWork: 'কাজ খোঁজার পেজ খুলছি।',
    openingBookings: 'আপনার বুকিং খুলছি।',
    openingLanguage: 'ভাষা সেটিংস খুলছি।',
    askName: 'আপনার পুরো নাম কী?',
    askPhone: 'আপনার ১০ সংখ্যার মোবাইল নম্বর বলুন।',
    askTrade: 'আপনি কী কাজ করেন, যেমন পেইন্টার, ইলেকট্রিশিয়ান বা প্লাম্বার?',
    askArea: 'আপনি কোন এলাকায় কাজ করেন?',
    askExperience: 'আপনার কত বছরের অভিজ্ঞতা আছে?',
    askJobCategory: 'আপনার কোন ধরনের কর্মী প্রয়োজন?',
    askJobDesc: 'কী কাজ করতে হবে সংক্ষেপে বলুন।',
    askJobLocation: 'কাজটি কোথায় হবে?',
    askJobDate: 'কাজটি কবে প্রয়োজন?',
    askJobBudget: 'আপনার বাজেট কত টাকা?',
    noWorkersFound: 'এই মুহূর্তে কোনো কর্মী পাওয়া যায়নি।',
    noJobsFound: 'এই মুহূর্তে কোনো কাজ পাওয়া যায়নি।',
    notSignedIn: 'আপনি এখনো সাইন ইন করেননি। প্রোফাইল খুলব?',
  },
  marathi: {
    welcome: 'नमस्कार! मी तुमचा VoiceHire सहाय्यक आहे. काम शोधण्यासाठी, प्रोफाइल बदलण्यासाठी किंवा काम पोस्ट करण्यासाठी मला सांगा.',
    didNotHear: 'मला काही ऐकू आले नाही. माइक दाबून पुन्हा बोला.',
    cancelled: 'ठीक आहे, रद्द केले.',
    workflowCancelled: 'प्रक्रिया रद्द केली.',
    openingProfile: 'तुमचे प्रोफाइल उघडत आहे.',
    openingHire: 'कामगार शोधण्याचे पान उघडत आहे.',
    openingFindWork: 'काम शोधण्याचे पान उघडत आहे.',
    openingBookings: 'तुमची बुकिंग्स उघडत आहे.',
    openingLanguage: 'भाषा सेटिंग्ज उघडत आहे.',
    askName: 'तुमचे पूर्ण नाव काय आहे?',
    askPhone: 'तुमचा १० अंकी मोबाईल नंबर सांगा.',
    askTrade: 'तुम्ही कोणते काम करता?',
    askArea: 'तुम्ही कोणत्या भागात काम करता?',
    askExperience: 'तुम्हाला किती वर्षांचा अनुभव आहे?',
    askJobCategory: 'तुम्हाला कोणत्या प्रकारचा कामगार हवा आहे?',
    askJobDesc: 'कोणते काम करायचे आहे ते थोडक्यात सांगा.',
    askJobLocation: 'काम कुठे आहे?',
    askJobDate: 'काम केव्हा हवे आहे?',
    askJobBudget: 'तुमचे बजेट किती रुपये आहे?',
    noWorkersFound: 'सध्या योग्य कामगार सापडले नाहीत.',
    noJobsFound: 'सध्या योग्य कामे सापडली नाहीत.',
    notSignedIn: 'तुम्ही अद्याप साइन इन केलेले नाही. प्रोफाइल उघडू का?',
  },
  gujarati: {
    welcome: 'નમસ્તે! હું તમારો VoiceHire સહાયક છું. કામ શોધવા, પ્રોફાઇલ બદલવા અથવા કામ પોસ્ટ કરવા માટે મને કહો.',
    didNotHear: 'કંઈ સંભળાયું નહીં. માઇક દબાવીને ફરી બોલો.',
    cancelled: 'બરાબર, રદ કર્યું.',
    workflowCancelled: 'પ્રક્રિયા રદ કરવામાં આવી.',
    openingProfile: 'તમારી પ્રોફાઇલ ખોલી રહ્યો છું.',
    openingHire: 'કારીગરો શોધવાનું પેજ ખોલી રહ્યો છું.',
    openingFindWork: 'કામ શોધવાનું પેજ ખોલી રહ્યો છું.',
    openingBookings: 'તમારી બુકિંગ્સ ખોલી રહ્યો છું.',
    openingLanguage: 'ભાષા સેટિંગ્સ ખોલી રહ્યો છું.',
    askName: 'તમારું પૂરું નામ શું છે?',
    askPhone: 'તમારો ૧૦ અંકનો મોબાઇલ નંબર જણાવો.',
    askTrade: 'તમે કયું કામ કરો છો?',
    askArea: 'તમે કયા વિસ્તારમાં કામ કરો છો?',
    askExperience: 'તમને કેટલા વર્ષનો અનુભવ છે?',
    askJobCategory: 'તમને કયા પ્રકારના કારીગરની જરૂર છે?',
    askJobDesc: 'શું કામ કરાવવું છે તે ટૂંકમાં જણાવો.',
    askJobLocation: 'કામ ક્યાં કરવાનું છે?',
    askJobDate: 'કામ ક્યારે જોઈએ છે?',
    askJobBudget: 'તમારું બજેટ કેટલા રૂપિયા છે?',
    noWorkersFound: 'હાલમાં કોઈ યોગ્ય કારીગર મળ્યા નથી.',
    noJobsFound: 'હાલમાં કોઈ યોગ્ય કામ મળ્યા નથી.',
    notSignedIn: 'તમે હજી સાઇન ઇન કર્યું નથી. પ્રોફાઇલ ખોલું?',
  },
  punjabi: {
    welcome: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ VoiceHire ਸਹਾਇਕ ਹਾਂ। ਕੰਮ ਲੱਭਣ, ਪ੍ਰੋਫਾਈਲ ਬਦਲਣ ਜਾਂ ਕੰਮ ਪੋਸਟ ਕਰਨ ਲਈ ਮੈਨੂੰ ਦੱਸੋ।',
    didNotHear: 'ਕੁਝ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ। ਮਾਈਕ ਦਬਾ ਕੇ ਦੁਬਾਰਾ ਬੋਲੋ।',
    cancelled: 'ਠੀਕ ਹੈ, ਰੱਦ ਕਰ ਦਿੱਤਾ ਗਿਆ।',
    workflowCancelled: 'ਪ੍ਰਕਿਰਿਆ ਰੱਦ ਕਰ ਦਿੱਤੀ ਗਈ।',
    openingProfile: 'ਤੁਹਾਡੀ ਪ੍ਰੋਫਾਈਲ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    openingHire: 'ਕਾਮੇ ਲੱਭਣ ਵਾਲਾ ਪੰਨਾ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    openingFindWork: 'ਕੰਮ ਲੱਭਣ ਵਾਲਾ ਪੰਨਾ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    openingBookings: 'ਤੁਹਾਡੀਆਂ ਬੁਕਿੰਗਾਂ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    openingLanguage: 'ਭਾਸ਼ਾ ਸੈਟਿੰਗਾਂ ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।',
    askName: 'ਤੁਹਾਡਾ ਪੂਰਾ ਨਾਮ ਕੀ ਹੈ?',
    askPhone: 'ਤੁਹਾਡਾ 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ ਕੀ ਹੈ?',
    askTrade: 'ਤੁਸੀਂ ਕਿਹੜਾ ਕੰਮ ਕਰਦੇ ਹੋ?',
    askArea: 'ਤੁਸੀਂ ਕਿਸ ਇਲਾਕੇ ਵਿੱਚ ਕੰਮ ਕਰਦੇ ਹੋ?',
    askExperience: 'ਤੁਹਾਨੂੰ ਕਿੰਨੇ ਸਾਲਾਂ ਦਾ ਤਜਰਬਾ ਹੈ?',
    askJobCategory: 'ਤੁਹਾਨੂੰ ਕਿਹੋ ਜਿਹਾ ਕਾਮਾ ਚਾਹੀਦਾ ਹੈ?',
    askJobDesc: 'ਕੰਮ ਬਾਰੇ ਸੰਖੇਪ ਵਿੱਚ ਦੱਸੋ।',
    askJobLocation: 'ਕੰਮ ਕਿਸ ਥਾਂ ਤੇ ਹੈ?',
    askJobDate: 'ਕੰਮ ਕਦੋਂ ਚਾਹੀਦਾ ਹੈ?',
    askJobBudget: 'ਤੁਹਾਡਾ ਬਜਟ ਕਿੰਨੇ ਰੁਪਏ ਹੈ?',
    noWorkersFound: 'ਇਸ ਵੇਲੇ ਕੋਈ ਕਾਮਾ ਨਹੀਂ ਮਿਲਿਆ।',
    noJobsFound: 'ਇਸ ਵੇਲੇ ਕੋਈ ਕੰਮ ਨਹੀਂ ਮਿਲਿਆ।',
    notSignedIn: 'ਤੁਸੀਂ ਅਜੇ ਸਾਈਨ ਇਨ ਨਹੀਂ ਕੀਤਾ। ਕੀ ਮੈਂ ਪ੍ਰੋਫਾਈਲ ਖੋਲ੍ਹਾਂ?',
  },
  odia: {
    welcome: 'ନମସ୍କାର! ମୁଁ ଆପଣଙ୍କର VoiceHire ସହାୟକ। କାମ ଖୋଜିବା, ପ୍ରୋଫାଇଲ୍ ବଦଳାଇବା କିମ୍ବା କାମ ପୋଷ୍ଟ କରିବା ପାଇଁ ମୋତେ କୁହନ୍ତୁ।',
    didNotHear: 'କିଛି ଶୁଣାଗଲା ନାହିଁ। ମାଇକ୍ ଦବାଇ ପୁଣି କୁହନ୍ତୁ।',
    cancelled: 'ଠିକ୍ ଅଛି, ବାତିଲ୍ କରାଗଲା।',
    workflowCancelled: 'ପ୍ରକ୍ରିୟା ବାତିଲ୍ କରାଗଲା।',
    openingProfile: 'ଆପଣଙ୍କ ପ୍ରୋଫାଇଲ୍ ଖୋଲୁଛି।',
    openingHire: 'କାରିଗର ଖୋଜିବା ପୃଷ୍ଠା ଖୋଲୁଛି।',
    openingFindWork: 'କାମ ଖୋଜିବା ପୃଷ୍ଠା ଖୋଲୁଛି।',
    openingBookings: 'ଆପଣଙ୍କ ବୁକିଂ ଖୋଲୁଛି।',
    openingLanguage: 'ଭାଷା ସେଟିଂସ୍ ଖୋଲୁଛି।',
    askName: 'ଆପଣଙ୍କ ପୂରା ନାମ କଣ?',
    askPhone: 'ଆପଣଙ୍କ ୧୦ ଅଙ୍କ ବିଶିଷ୍ଟ ମୋବାଇଲ୍ ନମ୍ବର କୁହନ୍ତୁ।',
    askTrade: 'ଆପଣ କେଉଁ କାମ କରନ୍ତି?',
    askArea: 'ଆପଣ କେଉଁ ଅଞ୍ଚଳରେ କାମ କରନ୍ତି?',
    askExperience: 'ଆପଣଙ୍କର କେତେ ବର୍ଷର ଅଭିଜ୍ଞତା ଅଛି?',
    askJobCategory: 'ଆପଣଙ୍କୁ କେଉଁ ପ୍ରକାର କାରିଗର ଦରକାର?',
    askJobDesc: 'କେଉଁ କାମ କରିବାକୁ ହେବ ସଂକ୍ଷେପରେ କୁହନ୍ତୁ।',
    askJobLocation: 'କାମ କେଉଁଠାରେ ଅଛି?',
    askJobDate: 'କାମ କେବେ ଦରକାର?',
    askJobBudget: 'ଆପଣଙ୍କ ବଜେଟ୍ କେତେ ଟଙ୍କା?',
    noWorkersFound: 'ବର୍ତ୍ତମାନ କୌଣସି କାରିଗର ମିଳିଲେ ନାହିଁ।',
    noJobsFound: 'ବର୍ତ୍ତମାନ କୌଣସି କାମ ମିଳିଲା ନାହିଁ।',
    notSignedIn: 'ଆପଣ ସାଇନ୍ ଇନ୍ କରିନାହାନ୍ତି। ପ୍ରୋଫାଇଲ୍ ଖୋଲିବି କି?',
  },
  assamese: {
    welcome: 'নমস্কাৰ! মই আপোনাৰ VoiceHire সহায়ক। কাম বিচাৰিবলৈ, প্ৰ’ফাইল সলনি কৰিবলৈ বা কাম প’ষ্ট কৰিবলৈ মোক কওক।',
    didNotHear: 'একো শুনা নগ’ল। মাইক টিপি আকৌ কওক।',
    cancelled: 'ঠিক আছে, বাতিল কৰা হ’ল।',
    workflowCancelled: 'প্ৰক্ৰিয়া বাতিল কৰা হ’ল।',
    openingProfile: 'আপোনাৰ প্ৰ’ফাইল খুলি আছোঁ।',
    openingHire: 'কৰ্মী বিচৰা পৃষ্ঠা খুলি আছোঁ।',
    openingFindWork: 'কাম বিচৰা পৃষ্ঠা খুলি আছোঁ।',
    openingBookings: 'আপোনাৰ বুকিংসমূহ খুলি আছোঁ।',
    openingLanguage: 'ভাষা ছেটিংছ খুলি আছোঁ।',
    askName: 'আপোনাৰ সম্পূৰ্ণ নাম কি?',
    askPhone: 'আপোনাৰ ১০টা সংখ্যাৰ মোবাইল নম্বৰ কওক।',
    askTrade: 'আপুনি কি কাম কৰে?',
    askArea: 'আপুনি কোন ঠাইত কাম কৰে?',
    askExperience: 'আপোনাৰ কিমান বছৰৰ অভিজ্ঞতা আছে?',
    askJobCategory: 'আপোনাক কেনেকুৱা কৰ্মীৰ প্ৰয়োজন?',
    askJobDesc: 'কি কাম কৰিব লাগিব চমুকৈ কওক।',
    askJobLocation: 'কামটো ক’ত হ’ব?',
    askJobDate: 'কামটো কেতিয়া লাগিব?',
    askJobBudget: 'আপোনাৰ বাজেট কিমান টকা?',
    noWorkersFound: 'বৰ্তমান কোনো উপযুক্ত কৰ্মী পোৱা নগ’ল।',
    noJobsFound: 'বৰ্তমান কোনো উপযুক্ত কাম পোৱা নগ’ল।',
    notSignedIn: 'আপুনি এতিয়াও ছাইন ইন কৰা নাই। প্ৰ’ফাইল খুলিম নেকি?',
  },
  urdu: {
    welcome: 'السلام علیکم! میں آپ کا VoiceHire معاون ہوں۔ کام تلاش کرنے، پروفائل بدلنے یا جاب پوسٹ کرنے کے لیے مجھ سے کہیں۔',
    didNotHear: 'مجھے کچھ سنائی نہیں دیا۔ مائیک دبا کر دوبارہ بولیں۔',
    cancelled: 'ٹھیک ہے، منسوخ کر دیا گیا۔',
    workflowCancelled: 'کارروائی منسوخ کر دی گئی۔',
    openingProfile: 'آپ کی پروفائل اور ڈیش بورڈ کھول رہا ہوں۔',
    openingHire: 'کاریگر تلاش کرنے کا صفحہ کھول رہا ہوں۔',
    openingFindWork: 'کام تلاش کرنے کا صفحہ کھول رہا ہوں۔',
    openingBookings: 'آپ کی بکنگز کھول رہا ہوں۔',
    openingLanguage: 'زبان کی ترتیبات کھول رہا ہوں۔',
    askName: 'آپ کا پورا نام کیا ہے؟',
    askPhone: 'آپ کا 10 ہندسوں کا موبائل نمبر کیا ہے؟',
    askTrade: 'آپ کون سا کام کرتے ہیں، جیسے پینٹر، الیکٹریشن یا پلمبر؟',
    askArea: 'آپ کس شہر یا علاقے میں کام کرتے ہیں؟',
    askExperience: 'آپ کو کتنے سال کا تجربہ ہے؟',
    askJobCategory: 'آپ کو کس قسم کے کاریگر کی ضرورت ہے؟',
    askJobDesc: 'جو کام کروانا ہے مختصراً بتائیں۔',
    askJobLocation: 'کام کس جگہ پر ہے؟',
    askJobDate: 'آپ کو یہ کام کب کروانا ہے؟',
    askJobBudget: 'آپ کا بجٹ کتنے روپے ہے؟',
    noWorkersFound: 'اس وقت کوئی موزوں کاریگر نہیں ملا۔',
    noJobsFound: 'اس وقت کوئی کھلا کام نہیں ملا۔',
    notSignedIn: 'آپ نے ابھی سائن ان نہیں کیا۔ کیا میں پروفائل کھولوں؟',
  },
};

export function getAssistantPhrase(lang: Language, key: AssistantPhraseKey): string {
  return PHRASES[lang]?.[key] ?? PHRASES.english[key];
}

const EXACT_ENGLISH_TO_KEY: Array<[RegExp, AssistantPhraseKey]> = [
  [/^Hi[!,].*VoiceHire assistant/i, 'welcome'],
  [/^I didn't hear anything/i, 'didNotHear'],
  [/^Okay, cancelled\.?$/i, 'cancelled'],
  [/^Workflow cancelled\.?$/i, 'workflowCancelled'],
  [/^Opening your profile/i, 'openingProfile'],
  [/^Opening Hire Workers/i, 'openingHire'],
  [/^Opening Find Work/i, 'openingFindWork'],
  [/^Opening your bookings/i, 'openingBookings'],
  [/^Opening language/i, 'openingLanguage'],
  [/^What is your full name\?$/i, 'askName'],
  [/^What is your 10-digit mobile number\?$/i, 'askPhone'],
  [/^What work do you do/i, 'askTrade'],
  [/^Which city or area do you work in\?$/i, 'askArea'],
  [/^How many years of experience do you have\?$/i, 'askExperience'],
  [/^What kind of worker do you need/i, 'askJobCategory'],
  [/^Briefly describe the work you need done/i, 'askJobDesc'],
  [/^Where is the work located\?$/i, 'askJobLocation'],
  [/^When do you need the work done\?$/i, 'askJobDate'],
  [/^What is your budget in rupees\?$/i, 'askJobBudget'],
  [/^I could not find matching workers/i, 'noWorkersFound'],
  [/^No matching open jobs/i, 'noJobsFound'],
  [/^You are not signed in yet/i, 'notSignedIn'],
];

/**
 * Localizes assistant replies for the active language so both display
 * and native OS speech synthesis speak in the user's selected language.
 */
export function localizeAssistantReply(text: string, lang: Language): string {
  if (lang === 'english' || !text.trim()) return text;

  for (const [rx, key] of EXACT_ENGLISH_TO_KEY) {
    if (rx.test(text.trim())) {
      return getAssistantPhrase(lang, key);
    }
  }

  // Handle "Got it. <Question>" / "Updated. <Question>" prefixes
  const gotItMatch = text.match(/^(Got it\.|Updated\.|I still need a few details\.)\s+(.+)$/i);
  if (gotItMatch) {
    const tailLocalized = localizeAssistantReply(gotItMatch[2], lang);
    if (tailLocalized !== gotItMatch[2]) {
      const ackMap: Partial<Record<Language, string>> = {
        hindi: 'ठीक है।',
        telugu: 'సరే।',
        tamil: 'சரி.',
        kannada: 'ಸರಿ.',
        malayalam: 'ശരി.',
        bengali: 'ঠিক আছে।',
        marathi: 'ठीक आहे.',
        gujarati: 'બરાબર.',
        punjabi: 'ਠੀਕ ਹੈ।',
        odia: 'ଠିକ୍ ଅଛି।',
        assamese: 'ঠিক আছে।',
        urdu: 'ٹھیک ہے۔',
      };
      return `${ackMap[lang] ?? ''} ${tailLocalized}`.trim();
    }
  }

  // Handle "Switching to <lang>."
  const switchMatch = text.match(/^Switching to ([a-z]+)\./i);
  if (switchMatch) {
    return getAssistantPhrase(lang, 'openingLanguage');
  }

  return text;
}
