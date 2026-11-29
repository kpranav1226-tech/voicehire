// ============================================================
// VoiceHire — Natural Question Classifier (Answer-First NLU)
// Classifies natural conversational questions across all 13
// languages without requiring rigid exact phrases.
// ============================================================

export type QuestionCategory =
  | 'GET_ANALYTICS_SUMMARY'
  | 'GET_RATING'
  | 'GET_APPLICATION_COUNT'
  | 'GET_PROFILE_VIEWS'
  | 'GET_IMPROVEMENT_TIPS'
  | 'GET_SKILL_PERFORMANCE'
  | 'GET_WORK_LOCATION'
  | 'GET_SELECTED_WORKER_FIELD'
  | 'COMPARE_WORKERS'
  | 'HIRE_SELECTED_WORKER'
  | 'NONE';

export type WorkerAspect =
  | 'summary'
  | 'profession'
  | 'skills'
  | 'experience'
  | 'portfolio'
  | 'reviews'
  | 'rating'
  | 'availability'
  | 'location'
  | 'languages'
  | 'wage'
  | 'suitability'
  | 'missing';

export interface ClassifiedQuestion {
  category: QuestionCategory;
  workerAspect?: WorkerAspect;
  ordinalIndex?: number | null;
  confidence: number;
}

function detectOrdinal(lower: string): number | null {
  if (/\b(second|2nd)\b/.test(lower)) return 1;
  if (/\b(third|3rd)\b/.test(lower)) return 2;
  if (/\b(fourth|4th)\b/.test(lower)) return 3;
  if (/\b(first|1st)\b/.test(lower)) return 0;
  return null;
}

export function classifyConversationalQuestion(rawText: string): ClassifiedQuestion {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  if (!text) return { category: 'NONE', confidence: 0 };

  const ordinalIndex = detectOrdinal(lower);

  // 1. Workplace Location Questions ("Where am I supposed to go?", "Where is my work?")
  if (
    /\b(where am i supposed to go|where is my work|where is the work|where should i go|read (?:the )?work address|workplace location|workplace map|open (?:the )?location in maps|nenu ekkadiki vellali|pani ekkada|mujhe kahan jaana hai|kaam kahan hai|naan enga poganum)\b/i.test(
      lower
    ) ||
    /(?:నేను ఎక్కడికి వెళ్ళాలి|పని ఎక్కడ ఉంది|मुझे कहाँ जाना है|काम कहाँ है|எங்கே போக வேண்டும்|ನಾನು ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು|എവിടെ പോകണം|কোথায় যেতে হবে|कुठे जायचे|ક્યાં જવાનું છે|ਮੈਂ ਕਿੱਥੇ ਜਾਣਾ|କେଉଁଠି ଯିବି|ক'লৈ যাব|مجھے کہاں جانا ہے)/.test(text)
  ) {
    return { category: 'GET_WORK_LOCATION', confidence: 0.95 };
  }

  // 2. Profile Views / Untracked Metrics
  if (
    /\b(how many (?:people )?viewed|profile views|getting more views|who viewed my profile|search appearances|how many people contacted|entha mandhi chusaru|kitne logon ne dekha)\b/i.test(
      lower
    ) ||
    /(?:ఎంతమంది చూశారు|ప్రొఫైల్ వ్యూస్|कितने लोगों ने देखा|எத்தனை பேர் பார்த்தார்கள்|ಎಷ್ಟು ಜನ ನೋಡಿದ್ದಾರೆ)/.test(text)
  ) {
    return { category: 'GET_PROFILE_VIEWS', confidence: 0.95 };
  }

  // 3. Rating & Stars ("How many stars do I have?", "Show my rating", "What do people think about my work?")
  if (
    /\b(how many stars|my rating|average rating|show my rating|show my reviews|what do people think about my work|my reviews|naa rating|mera rating|kitne star|en rating)\b/i.test(
      lower
    ) ||
    /(?:నా రేటింగ్|నక్షత్రాలు|రివ్యూలు|मेरी रेटिंग|कितने स्टार|என் மதிப்பீடு|ನನ್ನ ರೇಟಿಂಗ್|എന്റെ റേറ്റിംഗ്|আমার রেটিং|माझी रेटिंग|મારું રેટિંગ|ਮੇਰੀ ਰੇਟਿੰਗ|ମୋର ରେଟିଂ|মোৰ ৰেটিং|میری ریٹنگ)/.test(text)
  ) {
    return { category: 'GET_RATING', confidence: 0.94 };
  }

  // 4. Application Count ("How many jobs did I apply to?", "How many applications were accepted?")
  if (
    /\b(how many jobs (?:did i|have i) appl|how many applications|applications were accepted|my application count|did i apply|naa bookings enni|meri kitni bookings|enni panulu)\b/i.test(
      lower
    ) ||
    /(?:ఎన్ని ఉద్యోగాలకు దరఖాస్తు|దరఖాస్తులు|कितने कामों के लिए आवेदन|எத்தனை வேலைகள்|ಎಷ್ಟು ಅರ್ಜಿಗಳು|എത്ര അപേക്ഷകൾ|কতগুলো আবেদন|किती अर्ज|કેટલી અરજી|ਕਿੰਨੀਆਂ ਅਰਜ਼ੀਆਂ|କେତେଟି ଆବେଦନ|میری کتنی درخواستیں)/.test(text)
  ) {
    return { category: 'GET_APPLICATION_COUNT', confidence: 0.94 };
  }

  // 5. Skill Performance ("Which skill is performing better?", "Which skills are most useful?")
  if (
    /\b(which skills? (?:is|are) (?:performing|most useful|in demand|best)|best skill)\b/i.test(lower) ||
    /(?:ఏ నైపుణ్యం|कौन सा कौशल|எந்த திறன்|ಯಾವ ಕೌಶಲ್ಯ)/.test(text)
  ) {
    return { category: 'GET_SKILL_PERFORMANCE', confidence: 0.9 };
  }

  // 6. Improvement Tips ("How can I improve?", "What should I improve?")
  if (
    /\b(how can i improve|what should i improve|improve my profile|profile ela improve|profile kaise sudhare)\b/i.test(lower) ||
    /(?:ప్రొఫైల్ మెరుగుపరచ|प्रोफ़ाइल कैसे सुधारें|சுயவிவரத்தை மேம்படுத்த|ಪ್ರೊಫೈಲ್ ಸುಧಾರಿಸ)/.test(text)
  ) {
    return { category: 'GET_IMPROVEMENT_TIPS', confidence: 0.94 };
  }

  // 7. Overall Profile Analytics ("How is my profile doing?", "Show my analytics", "Show my performance")
  if (
    /\b(how is my profile doing|how is my profile performing|show my analytics|my analytics|show my performance|recent performance|am i getting (?:more )?(?:jobs|good responses)|naa profile ela undi|meri profile kaisi hai|en profile epdi irukku)\b/i.test(
      lower
    ) ||
    /(?:నా ప్రొఫైల్ ఎలా ఉంది|అనలిటిక్స్|मेरी प्रोफ़ाइल कैसी चल रही है|என் சுயவிவரம் எப்படி|ನನ್ನ ಪ್ರೊಫೈಲ್ ಹೇಗಿದೆ|എന്റെ പ്രൊഫൈൽ എങ്ങനെയുണ്ട്|আমার প্রোফাইল কেমন|माझी प्रोफाइल कशी आहे|મારી પ્રોફાઇલ કેવી છે|ਮੇਰੀ ਪ੍ਰੋਫਾਈਲ ਕਿਵੇਂ ਹੈ|میرا پروفائل کیسا ہے)/.test(text)
  ) {
    return { category: 'GET_ANALYTICS_SUMMARY', confidence: 0.93 };
  }

  // 8. Worker Comparison ("Which one is more suitable?", "Compare them", "Compare first and second")
  if (
    /\b(compare|which (?:one|worker) is (?:more suitable|better|cheaper|more experienced)|compare him with)\b/i.test(
      lower
    ) ||
    /(?:పోల్చండి|ఎవరు మంచివారు|तुलना करें|कौन बेहतर है)/.test(text)
  ) {
    return { category: 'COMPARE_WORKERS', confidence: 0.92 };
  }

  // 9. Hire Selected Worker ("Can I hire him?", "Hire him", "Book him", "Hire the first worker")
  if (
    /\b(?:can i |i want to )?(?:hire|book)\s+(?:him|her|this (?:worker|person|guy)|that worker|the (?:first|second|third) (?:worker|one))\b/i.test(
      lower
    ) ||
    /(?:అతనిని నియమించ|బుక్ చేయండి|उसे काम पर रख|बुक करें)/.test(text)
  ) {
    return { category: 'HIRE_SELECTED_WORKER', ordinalIndex, confidence: 0.93 };
  }

  // 10. Selected Worker Contextual Questions (pronouns & aspects)
  const hasWorkerRef =
    /\b(this worker|this person|this guy|the guy i selected|selected worker|him|her|he|she|his|the (?:first|second|third|1st|2nd|3rd) (?:one|worker))\b/i.test(
      lower
    ) || /(?:అతను|అతని|ఆమె|वह|उसका|उनका)/.test(text);

  if (hasWorkerRef && !/\b(?:why|matched|match score)\b/i.test(lower)) {
    if (/\b(portfolio|completed work|his work|her work|recent work|done this kind of work|worked on)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'portfolio', ordinalIndex, confidence: 0.93 };
    }
    if (/\b(experience|experienced|years|how long|done this kind of work before)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'experience', ordinalIndex, confidence: 0.93 };
    }
    if (/\b(charge|price|wage|rate|cost|salary|how much)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'wage', ordinalIndex, confidence: 0.93 };
    }
    if (/\b(skill|skills|what can he do|what work does he)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'skills', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(profession|trade|what is his work|what does he do)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'profession', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(available|availability|free|tomorrow|today)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'availability', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(where|located|location|city|area|from)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'location', ordinalIndex, confidence: 0.91 };
    }
    if (/\b(language|languages|speak|speaks)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'languages', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(rating|stars|score)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'rating', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(review|reviews|feedback)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'reviews', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(missing|incomplete)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'missing', ordinalIndex, confidence: 0.92 };
    }
    if (/\b(suitable|good fit|fit for)\b/i.test(lower)) {
      return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'suitability', ordinalIndex, confidence: 0.91 };
    }
    return { category: 'GET_SELECTED_WORKER_FIELD', workerAspect: 'summary', ordinalIndex, confidence: 0.88 };
  }

  return { category: 'NONE', confidence: 0 };
}
