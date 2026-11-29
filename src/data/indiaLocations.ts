// ============================================================
// VoiceHire — Pan-India States, Union Territories & Cities
// Covers all 28 States + 8 UTs with real coordinates and
// multilingual city/state aliases for voice extraction.
// ============================================================

export interface IndianStateEntry {
  state: string;
  cities: string[];
  aliases?: string[];
}

export const INDIA_STATES_AND_UTS: IndianStateEntry[] = [
  {
    state: 'Andhra Pradesh',
    cities: ['Chittoor', 'Tirupati', 'Vijayawada', 'Visakhapatnam', 'Guntur', 'Kurnool', 'Rajahmundry', 'Nellore', 'Kuppam', 'Madanapalle', 'Palamaner', 'Puttur'],
    aliases: ['andhra', 'ap', 'ఆంధ్రప్రదేశ్', 'आंध्र प्रदेश'],
  },
  {
    state: 'Telangana',
    cities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Khammam'],
    aliases: ['తెలంగాణ', 'तेलंगाना'],
  },
  {
    state: 'Karnataka',
    cities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi', 'Belagavi'],
    aliases: ['bangalore', 'mysore', 'ಕರ್ನಾಟಕ', 'कर्नाटक'],
  },
  {
    state: 'Tamil Nadu',
    cities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
    aliases: ['madras', 'தமிழ்நாடு', 'तमिलनाडु'],
  },
  {
    state: 'Maharashtra',
    cities: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane'],
    aliases: ['bombay', 'महाराष्ट्र'],
  },
  {
    state: 'Delhi',
    cities: ['Delhi', 'New Delhi'],
    aliases: ['delhi ncr', 'ncr', 'दिल्ली', 'దిల్లీ'],
  },
  {
    state: 'West Bengal',
    cities: ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur'],
    aliases: ['calcutta', 'পশ্চিমবঙ্গ', 'पश्चिम बंगाल'],
  },
  {
    state: 'Kerala',
    cities: ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Thrissur'],
    aliases: ['cochin', 'trivandrum', 'കേരളം', 'केरल'],
  },
  {
    state: 'Gujarat',
    cities: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot'],
    aliases: ['ગુજરાત', 'गुजरात'],
  },
  {
    state: 'Rajasthan',
    cities: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota'],
    aliases: ['राजस्थान'],
  },
  {
    state: 'Uttar Pradesh',
    cities: ['Lucknow', 'Varanasi', 'Noida', 'Kanpur', 'Agra', 'Ghaziabad'],
    aliases: ['up', 'उत्तर प्रदेश'],
  },
  {
    state: 'Haryana',
    cities: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala'],
    aliases: ['gurgaon', 'हरियाणा'],
  },
  {
    state: 'Bihar',
    cities: ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur'],
    aliases: ['बिहार'],
  },
  {
    state: 'Madhya Pradesh',
    cities: ['Bhopal', 'Indore', 'Jabalpur', 'Gwalior'],
    aliases: ['mp', 'मध्य प्रदेश'],
  },
  {
    state: 'Odisha',
    cities: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Puri'],
    aliases: ['orissa', 'ଓଡ଼ିଶା', 'ओडिशा'],
  },
  {
    state: 'Punjab',
    cities: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala'],
    aliases: ['ਪੰਜਾਬ', 'पंजाब'],
  },
  {
    state: 'Chandigarh',
    cities: ['Chandigarh'],
    aliases: ['चंडीगढ़'],
  },
  {
    state: 'Assam',
    cities: ['Guwahati', 'Silchar', 'Dibrugarh'],
    aliases: ['অসম', 'असम'],
  },
  {
    state: 'Jharkhand',
    cities: ['Ranchi', 'Jamshedpur', 'Dhanbad'],
  },
  {
    state: 'Chhattisgarh',
    cities: ['Raipur', 'Bilaspur', 'Durg'],
  },
  {
    state: 'Uttarakhand',
    cities: ['Dehradun', 'Haridwar', 'Haldwani'],
  },
  {
    state: 'Himachal Pradesh',
    cities: ['Shimla', 'Dharamshala', 'Solan'],
  },
  {
    state: 'Goa',
    cities: ['Panaji', 'Margao', 'Vasco da Gama'],
  },
  {
    state: 'Tripura',
    cities: ['Agartala'],
  },
  {
    state: 'Meghalaya',
    cities: ['Shillong'],
  },
  {
    state: 'Manipur',
    cities: ['Imphal'],
  },
  {
    state: 'Nagaland',
    cities: ['Kohima', 'Dimapur'],
  },
  {
    state: 'Arunachal Pradesh',
    cities: ['Itanagar'],
  },
  {
    state: 'Mizoram',
    cities: ['Aizawl'],
  },
  {
    state: 'Sikkim',
    cities: ['Gangtok'],
  },
  {
    state: 'Jammu and Kashmir',
    cities: ['Srinagar', 'Jammu'],
  },
  {
    state: 'Ladakh',
    cities: ['Leh', 'Kargil'],
  },
  {
    state: 'Puducherry',
    cities: ['Puducherry', 'Karaikal'],
  },
  {
    state: 'Andaman and Nicobar Islands',
    cities: ['Port Blair'],
  },
  {
    state: 'Dadra and Nagar Haveli and Daman and Diu',
    cities: ['Daman', 'Silvassa'],
  },
  {
    state: 'Lakshadweep',
    cities: ['Kavaratti'],
  },
];

export const POPULAR_INDIAN_CITIES: Array<{ city: string; state: string }> = [
  { city: 'Hyderabad', state: 'Telangana' },
  { city: 'Bengaluru', state: 'Karnataka' },
  { city: 'Chennai', state: 'Tamil Nadu' },
  { city: 'Mumbai', state: 'Maharashtra' },
  { city: 'Delhi', state: 'Delhi' },
  { city: 'Kolkata', state: 'West Bengal' },
  { city: 'Tirupati', state: 'Andhra Pradesh' },
  { city: 'Vijayawada', state: 'Andhra Pradesh' },
  { city: 'Pune', state: 'Maharashtra' },
  { city: 'Ahmedabad', state: 'Gujarat' },
  { city: 'Jaipur', state: 'Rajasthan' },
  { city: 'Kochi', state: 'Kerala' },
];

export const CITY_COORDS: Record<string, { lat: number; lng: number; state: string }> = {
  // Andhra Pradesh
  chittoor: { lat: 13.2172, lng: 79.1003, state: 'Andhra Pradesh' },
  'chittoor town': { lat: 13.2172, lng: 79.1003, state: 'Andhra Pradesh' },
  'tirupati road, chittoor': { lat: 13.235, lng: 79.118, state: 'Andhra Pradesh' },
  tirupati: { lat: 13.6288, lng: 79.4192, state: 'Andhra Pradesh' },
  vijayawada: { lat: 16.5062, lng: 80.648, state: 'Andhra Pradesh' },
  visakhapatnam: { lat: 17.6868, lng: 83.2185, state: 'Andhra Pradesh' },
  guntur: { lat: 16.3067, lng: 80.4365, state: 'Andhra Pradesh' },
  kuppam: { lat: 12.7495, lng: 78.3418, state: 'Andhra Pradesh' },
  palamaner: { lat: 13.2, lng: 78.75, state: 'Andhra Pradesh' },
  puttur: { lat: 13.4419, lng: 79.5531, state: 'Andhra Pradesh' },
  madanapalle: { lat: 13.5503, lng: 78.5029, state: 'Andhra Pradesh' },
  renigunta: { lat: 13.6355, lng: 79.506, state: 'Andhra Pradesh' },
  kurnool: { lat: 15.8281, lng: 78.0373, state: 'Andhra Pradesh' },
  nellore: { lat: 14.4426, lng: 79.9865, state: 'Andhra Pradesh' },
  rajahmundry: { lat: 17.0005, lng: 81.804, state: 'Andhra Pradesh' },
  // Telangana
  hyderabad: { lat: 17.385, lng: 78.4867, state: 'Telangana' },
  warangal: { lat: 17.9689, lng: 79.5941, state: 'Telangana' },
  // Karnataka
  bengaluru: { lat: 12.9716, lng: 77.5946, state: 'Karnataka' },
  mysuru: { lat: 12.2958, lng: 76.6394, state: 'Karnataka' },
  // Tamil Nadu
  chennai: { lat: 13.0827, lng: 80.2707, state: 'Tamil Nadu' },
  coimbatore: { lat: 11.0168, lng: 76.9558, state: 'Tamil Nadu' },
  madurai: { lat: 9.9252, lng: 78.1198, state: 'Tamil Nadu' },
  // Maharashtra
  mumbai: { lat: 19.076, lng: 72.8777, state: 'Maharashtra' },
  pune: { lat: 18.5204, lng: 73.8567, state: 'Maharashtra' },
  nagpur: { lat: 21.1458, lng: 79.0882, state: 'Maharashtra' },
  // Delhi NCR
  delhi: { lat: 28.6139, lng: 77.209, state: 'Delhi' },
  'new delhi': { lat: 28.6139, lng: 77.209, state: 'Delhi' },
  noida: { lat: 28.5355, lng: 77.391, state: 'Uttar Pradesh' },
  gurugram: { lat: 28.4595, lng: 77.0266, state: 'Haryana' },
  // West Bengal
  kolkata: { lat: 22.5726, lng: 88.3639, state: 'West Bengal' },
  // Kerala
  kochi: { lat: 9.9312, lng: 76.2673, state: 'Kerala' },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366, state: 'Kerala' },
  // Gujarat
  ahmedabad: { lat: 23.0225, lng: 72.5714, state: 'Gujarat' },
  // Rajasthan
  jaipur: { lat: 26.9124, lng: 75.7873, state: 'Rajasthan' },
  // Uttar Pradesh
  lucknow: { lat: 26.8467, lng: 80.9462, state: 'Uttar Pradesh' },
  varanasi: { lat: 25.3176, lng: 82.9739, state: 'Uttar Pradesh' },
  // Bihar
  patna: { lat: 25.5941, lng: 85.1376, state: 'Bihar' },
  // Madhya Pradesh
  bhopal: { lat: 23.2599, lng: 77.4126, state: 'Madhya Pradesh' },
  indore: { lat: 22.7196, lng: 75.8577, state: 'Madhya Pradesh' },
  // Odisha
  bhubaneswar: { lat: 20.2961, lng: 85.8245, state: 'Odisha' },
  // Punjab / Chandigarh
  chandigarh: { lat: 30.7333, lng: 76.7794, state: 'Chandigarh' },
  ludhiana: { lat: 30.901, lng: 75.8573, state: 'Punjab' },
  amritsar: { lat: 31.634, lng: 74.8723, state: 'Punjab' },
  // Assam
  guwahati: { lat: 26.1445, lng: 91.7362, state: 'Assam' },
};

const CITY_SYNONYMS: Record<string, string> = {
  bangalore: 'Bengaluru',
  mysore: 'Mysuru',
  bombay: 'Mumbai',
  madras: 'Chennai',
  calcutta: 'Kolkata',
  gurgaon: 'Gurugram',
  trivandrum: 'Thiruvananthapuram',
  cochin: 'Kochi',
  vizag: 'Visakhapatnam',
  hyderabad: 'Hyderabad',
  'హైదరాబాద్': 'Hyderabad',
  'हैदराबाद': 'Hyderabad',
  'బెంగళూరు': 'Bengaluru',
  'बेंगलुरु': 'Bengaluru',
  'చెన్నై': 'Chennai',
  'चेन्नई': 'Chennai',
  'ముంబై': 'Mumbai',
  'मुंबई': 'Mumbai',
  'విజయవాడ': 'Vijayawada',
  'తిరుపతి': 'Tirupati',
  'చిత్తూరు': 'Chittoor',
  'दिल्ली': 'Delhi',
  'कोलकाता': 'Kolkata',
};

export function findStateForCity(city: string): string | undefined {
  const lower = city.toLowerCase().trim();
  if (!lower) return undefined;
  const canonical = CITY_SYNONYMS[lower] ?? city;
  const coordEntry = CITY_COORDS[canonical.toLowerCase()];
  if (coordEntry) return coordEntry.state;
  for (const entry of INDIA_STATES_AND_UTS) {
    if (entry.cities.some((c) => c.toLowerCase() === canonical.toLowerCase())) {
      return entry.state;
    }
  }
  return undefined;
}

export interface ParsedSpeechLocation {
  state?: string;
  city?: string;
  locality?: string;
  isAllIndia?: boolean;
}

export function parseLocationFromSpeech(text: string): ParsedSpeechLocation {
  const lower = text.toLowerCase().trim();
  if (!lower) return {};

  if (
    /\b(across india|all india|anywhere in india|pan india|whole india)\b/i.test(lower) ||
    /భారతదేశం అంతటా|पूरे भारत/i.test(text)
  ) {
    return { isAllIndia: true };
  }

  // Check city synonyms & all cities
  for (const [syn, canonical] of Object.entries(CITY_SYNONYMS)) {
    if (lower.includes(syn.toLowerCase())) {
      return {
        city: canonical,
        state: findStateForCity(canonical),
      };
    }
  }

  for (const entry of INDIA_STATES_AND_UTS) {
    for (const c of entry.cities) {
      if (lower.includes(c.toLowerCase())) {
        return { city: c, state: entry.state };
      }
    }
  }

  // Check state names & aliases
  for (const entry of INDIA_STATES_AND_UTS) {
    if (lower.includes(entry.state.toLowerCase()) || entry.aliases?.some((a) => lower.includes(a.toLowerCase()))) {
      return { state: entry.state };
    }
  }

  // Fallback extraction for "I live in <X>" / "My location is <X>" / "Set my location to <X>" / "I am from <X>"
  const m = text.match(/\b(?:live in|from|location is|location to|jobs in|workers in)\s+([A-Za-z\s]{2,30})/i);
  if (m) {
    const candidate = m[1].trim().replace(/[.!?]+$/, '');
    return { city: candidate, state: findStateForCity(candidate) };
  }

  return {};
}
