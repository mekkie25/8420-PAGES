import type { ProviderProfile, Review, SearchMatchResult, SearchResponse } from '../types';
import { getProviderRatingStats, isProviderLive } from './profileCompleteness';

interface SynonymRule {
  id: string;
  triggers: string[];
  categoryHints: string[];
  expansions: string[];
  label: string;
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'best',
  'can',
  'do',
  'find',
  'for',
  'from',
  'get',
  'good',
  'help',
  'i',
  'im',
  'in',
  'is',
  'it',
  'looking',
  'me',
  'my',
  'near',
  'need',
  'needs',
  'of',
  'on',
  'or',
  'please',
  'someone',
  'that',
  'the',
  'their',
  'this',
  'to',
  'trust',
  'trusted',
  'want',
  'who',
  'with',
]);

const SYNONYM_RULES: SynonymRule[] = [
  {
    id: 'plumbing',
    label: 'plumbing & hot water',
    triggers: [
      'plumber',
      'plumbing',
      'geyser',
      'hot water',
      'water cylinder',
      'pipe',
      'pipes',
      'burst pipe',
      'leak',
      'leaking',
      'drip',
      'dripping',
      'tap',
      'taps',
      'mixer',
      'basin',
      'sink',
      'toilet',
      'cistern',
      'drain',
      'drains',
      'blocked drain',
      'sewer',
      'shower',
      'bathroom',
      'pirb',
      'pressure valve',
    ],
    categoryHints: ['Plumbing'],
    expansions: ['plumbing', 'plumber', 'geyser', 'pipe', 'leak', 'drain', 'tap', 'water'],
  },
  {
    id: 'electrical',
    label: 'electrical & wiring',
    triggers: [
      'electrician',
      'electrical',
      'db board',
      'distribution board',
      'trip',
      'tripping',
      'trip switch',
      'earth leakage',
      'breaker',
      'plug',
      'plugs',
      'socket',
      'outlet',
      'light',
      'lights',
      'lighting',
      'wiring',
      'rewire',
      'power',
      'power out',
      'short circuit',
      'coc',
      'compliance certificate',
      'stove connection',
      'geyser timer',
    ],
    categoryHints: ['Electrical', 'Solar & Backup Power'],
    expansions: ['electrical', 'electrician', 'wiring', 'db board', 'breaker', 'coc', 'power'],
  },
  {
    id: 'solar',
    label: 'solar & backup power',
    triggers: [
      'solar',
      'inverter',
      'inverters',
      'battery',
      'batteries',
      'lithium',
      'backup power',
      'loadshedding',
      'load shedding',
      'blackout',
      'ups',
      'sunsynk',
      'deye',
      'solar panel',
      'panels',
      'generator',
    ],
    categoryHints: ['Solar & Backup Power', 'Electrical'],
    expansions: ['solar', 'inverter', 'battery', 'backup', 'loadshedding', 'panel'],
  },
  {
    id: 'baking',
    label: 'baking & catering',
    triggers: [
      'bake',
      'baker',
      'bakery',
      'baking',
      'cake',
      'cakes',
      'birthday cake',
      'wedding cake',
      'cupcake',
      'cupcakes',
      'muffin',
      'muffins',
      'koeksister',
      'koeksisters',
      'melktert',
      'milk tart',
      'tart',
      'samoosa',
      'samoosas',
      'platter',
      'platters',
      'braai platter',
      'catering',
      'cater',
      'caterer',
      'pastry',
      'pastries',
      'bread',
      'biscuits',
      'spitbraai',
      'food',
      'dessert',
    ],
    categoryHints: ['Baking & Catering'],
    expansions: ['baking', 'bakery', 'cake', 'catering', 'platter', 'cupcake', 'koeksisters'],
  },
  {
    id: 'mechanics',
    label: 'mechanics & vehicle servicing',
    triggers: [
      'mechanic',
      'mechanics',
      'bakkie',
      'car',
      'cars',
      'vehicle',
      'auto',
      'engine',
      'service',
      'car service',
      'bakkie service',
      'brake',
      'brakes',
      'clutch',
      'gearbox',
      'oil',
      'oil change',
      'spark plug',
      'alternator',
      'starter',
      'radiator',
      'diagnostic',
      'breakdown',
      'roadside',
      'won t start',
      'wont start',
      'overheating',
      'suspension',
      'shocks',
      '4x4',
      'diesel',
    ],
    categoryHints: ['Mechanics', 'Auto Body & Tyres'],
    expansions: ['mechanic', 'bakkie', 'vehicle', 'engine', 'service', 'brakes', 'diagnostic'],
  },
  {
    id: 'autobody',
    label: 'tyres, body & windscreens',
    triggers: [
      'tyre',
      'tyres',
      'tire',
      'tires',
      'puncture',
      'flat tyre',
      'wheel',
      'wheels',
      'alignment',
      'balancing',
      'panel beater',
      'panelbeater',
      'dent',
      'scratch',
      'spray paint',
      'bumper',
      'windscreen',
      'tow',
      'towing',
    ],
    categoryHints: ['Auto Body & Tyres', 'Mechanics'],
    expansions: ['tyre', 'tyres', 'wheel', 'alignment', 'panel', 'dent', 'tow'],
  },
  {
    id: 'accounting',
    label: 'tax, SARS & bookkeeping',
    triggers: [
      'tax',
      'tax return',
      'taxes',
      'sars',
      'efiling',
      'e-filing',
      'irp5',
      'bookkeeping',
      'bookkeeper',
      'books',
      'payroll',
      'payslip',
      'uif',
      'paye',
      'vat',
      'cipc',
      'company registration',
      'financial statements',
      'accountant',
      'accounting',
      'auditor',
    ],
    categoryHints: ['Accounting & Tax'],
    expansions: ['tax', 'sars', 'efiling', 'bookkeeping', 'accounting', 'payroll', 'vat', 'cipc'],
  },
  {
    id: 'tutoring',
    label: 'tutoring & extra classes',
    triggers: [
      'tutor',
      'tutoring',
      'extra classes',
      'extra lessons',
      'lessons',
      'maths',
      'math',
      'mathematics',
      'science',
      'physics',
      'chemistry',
      'accounting class',
      'english',
      'afrikaans',
      'matric',
      'grade',
      'homework',
      'study',
      'exam',
      'exams',
      'school',
      'reading',
    ],
    categoryHints: ['Tutoring'],
    expansions: ['tutor', 'tutoring', 'classes', 'maths', 'science', 'matric', 'homework'],
  },
  {
    id: 'beauty',
    label: 'hair, nails & beauty',
    triggers: [
      'hair',
      'hairdresser',
      'stylist',
      'braids',
      'braiding',
      'cornrows',
      'dreadlocks',
      'weave',
      'wig',
      'haircut',
      'fade',
      'barber',
      'salon',
      'nails',
      'gelish',
      'gel',
      'acrylic',
      'manicure',
      'pedicure',
      'makeup',
      'make-up',
      'matric hair',
      'matric farewell',
      'lashes',
      'brows',
      'wax',
      'beauty',
      'facial',
    ],
    categoryHints: ['Beauty & Hair'],
    expansions: ['hair', 'salon', 'braids', 'nails', 'gelish', 'makeup', 'barber', 'beauty'],
  },
  {
    id: 'cleaning',
    label: 'cleaning & laundry',
    triggers: [
      'clean',
      'cleaner',
      'cleaning',
      'red dust',
      'dust',
      'couch',
      'sofa',
      'upholstery',
      'carpet',
      'carpets',
      'mattress',
      'deep clean',
      'spring clean',
      'window',
      'windows',
      'move out',
      'move-out',
      'housekeeping',
      'domestic',
      'maid',
      'ironing',
      'laundry',
      'office clean',
    ],
    categoryHints: ['Cleaning'],
    expansions: ['cleaning', 'clean', 'carpet', 'couch', 'upholstery', 'dust', 'deep clean'],
  },
  {
    id: 'gardening',
    label: 'gardening, trees & irrigation',
    triggers: [
      'garden',
      'gardener',
      'gardening',
      'lawn',
      'grass',
      'mow',
      'mowing',
      'trim',
      'trimming',
      'tree',
      'trees',
      'thorn tree',
      'branch',
      'branches',
      'felling',
      'stump',
      'sprinkler',
      'sprinklers',
      'irrigation',
      'hedge',
      'rubble',
      'garden refuse',
      'yard',
      'landscaping',
      'weed',
      'weeding',
    ],
    categoryHints: ['Gardening'],
    expansions: ['garden', 'gardening', 'lawn', 'tree', 'sprinkler', 'irrigation', 'rubble'],
  },
  {
    id: 'photography',
    label: 'photography & events',
    triggers: [
      'photo',
      'photos',
      'photographer',
      'photography',
      'photoshoot',
      'shoot',
      'wedding photo',
      'matric farewell photo',
      'family portrait',
      'portrait',
      'camera',
      'video',
      'videographer',
    ],
    categoryHints: ['Photography', 'Events, Decor & Sound Hire'],
    expansions: ['photography', 'photographer', 'photoshoot', 'portrait', 'wedding', 'event'],
  },
  {
    id: 'building',
    label: 'building, tiling & renovations',
    triggers: [
      'build',
      'builder',
      'building',
      'brick',
      'bricklayer',
      'plaster',
      'plastering',
      'tiling',
      'tile',
      'tiles',
      'paving',
      'concrete',
      'slab',
      'renovate',
      'renovation',
      'extension',
      'boundary wall',
      'wall',
      'ceiling',
      'drywall',
    ],
    categoryHints: ['Building & Renovations', 'Painting & Waterproofing', 'Roofing & Gutters'],
    expansions: ['building', 'renovation', 'tiling', 'paving', 'brick', 'plaster', 'ceiling'],
  },
  {
    id: 'welding',
    label: 'welding & steelwork',
    triggers: [
      'weld',
      'welder',
      'welding',
      'steel',
      'steelwork',
      'gate',
      'gates',
      'burglar bar',
      'burglar bars',
      'palisade',
      'carport',
      'braai stand',
      'trailer',
      'balustrade',
      'fence',
      'fencing',
    ],
    categoryHints: ['Welding & Steelwork', 'Security, Gates & CCTV'],
    expansions: ['welding', 'steel', 'gate', 'burglar', 'carport', 'palisade', 'fence'],
  },
  {
    id: 'painting',
    label: 'painting & waterproofing',
    triggers: [
      'paint',
      'painter',
      'painting',
      'damp',
      'waterproof',
      'waterproofing',
      'peeling paint',
      'exterior paint',
      'interior paint',
      'roof paint',
      'seal',
    ],
    categoryHints: ['Painting & Waterproofing', 'Roofing & Gutters'],
    expansions: ['painting', 'painter', 'waterproofing', 'damp', 'seal'],
  },
  {
    id: 'carpentry',
    label: 'carpentry & cupboards',
    triggers: [
      'carpenter',
      'carpentry',
      'cupboard',
      'cupboards',
      'wardrobe',
      'kitchen unit',
      'kitchen cabinets',
      'hinge',
      'door',
      'wooden door',
      'shelf',
      'shelves',
      'woodwork',
      'joinery',
      'deck',
    ],
    categoryHints: ['Carpentry & Joinery'],
    expansions: ['carpentry', 'carpenter', 'cupboard', 'door', 'woodwork', 'joinery'],
  },
  {
    id: 'roofing',
    label: 'roofing & gutters',
    triggers: [
      'roof',
      'roofing',
      'roof leak',
      'leaking roof',
      'gutter',
      'gutters',
      'fascia',
      'corrugated',
      'ibr',
      'thatch',
      'tiles roof',
    ],
    categoryHints: ['Roofing & Gutters', 'Painting & Waterproofing'],
    expansions: ['roof', 'roofing', 'gutter', 'gutters', 'leak'],
  },
  {
    id: 'appliances',
    label: 'aircon & appliance repairs',
    triggers: [
      'aircon',
      'air con',
      'air-con',
      'air conditioner',
      'hvac',
      'regas',
      'fridge',
      'freezer',
      'washing machine',
      'tumble dryer',
      'dryer',
      'dishwasher',
      'stove',
      'oven',
      'microwave',
      'appliance',
      'defy',
      'lg',
      'samsung',
      'hisense',
    ],
    categoryHints: ['Aircon & Refrigeration', 'Appliance Repairs'],
    expansions: ['aircon', 'fridge', 'freezer', 'washing machine', 'stove', 'appliance', 'repair'],
  },
  {
    id: 'security',
    label: 'security, gate motors & CCTV',
    triggers: [
      'cctv',
      'camera',
      'cameras',
      'alarm',
      'gate motor',
      'centurion',
      'electric fence',
      'intercom',
      'security',
      'access control',
      'garage door',
    ],
    categoryHints: ['Security, Gates & CCTV', 'Welding & Steelwork'],
    expansions: ['cctv', 'alarm', 'gate motor', 'electric fence', 'security', 'intercom'],
  },
  {
    id: 'it',
    label: 'IT, Wi-Fi & device repairs',
    triggers: [
      'wifi',
      'wi-fi',
      'internet',
      'router',
      'network',
      'laptop',
      'computer',
      'pc',
      'phone screen',
      'iphone',
      'screen repair',
      'printer',
      'it support',
      'software',
    ],
    categoryHints: ['IT, Phones & Wi-Fi'],
    expansions: ['wifi', 'internet', 'laptop', 'computer', 'phone', 'screen', 'printer', 'it'],
  },
  {
    id: 'transport',
    label: 'transport, removals & courier',
    triggers: [
      'move',
      'moving',
      'furniture removal',
      'removals',
      'courier',
      'deliver',
      'delivery',
      'transport',
      'shuttle',
      'bakkie hire',
      'trailer hire',
      'parcel',
      'load',
    ],
    categoryHints: ['Transport, Removals & Courier'],
    expansions: ['transport', 'removals', 'courier', 'delivery', 'moving', 'shuttle'],
  },
  {
    id: 'pest',
    label: 'pest control',
    triggers: [
      'pest',
      'pests',
      'termite',
      'termites',
      'cockroach',
      'cockroaches',
      'ant',
      'ants',
      'rat',
      'rats',
      'mice',
      'scorpion',
      'spider',
      'fumigation',
      'fumigate',
    ],
    categoryHints: ['Pest Control'],
    expansions: ['pest', 'termite', 'cockroach', 'fumigation', 'rat', 'ants'],
  },
  {
    id: 'tailoring',
    label: 'tailoring & alterations',
    triggers: [
      'tailor',
      'alter',
      'alterations',
      'hem',
      'zip',
      'zipper',
      'sew',
      'sewing',
      'dressmaker',
      'curtains',
      'uniform',
      'matric dress',
    ],
    categoryHints: ['Tailoring & Alterations'],
    expansions: ['tailor', 'alterations', 'sewing', 'dressmaker', 'zip', 'curtains'],
  },
  {
    id: 'printing',
    label: 'printing & signage',
    triggers: [
      'print',
      'printing',
      'flyer',
      'flyers',
      'business card',
      'banner',
      'sign',
      'signage',
      'vinyl',
      'sticker',
      'embroidery',
      't-shirt print',
    ],
    categoryHints: ['Printing & Signage'],
    expansions: ['printing', 'signage', 'banner', 'flyer', 'vinyl', 'sticker'],
  },
  {
    id: 'wellness',
    label: 'health, fitness & wellness',
    triggers: [
      'fitness',
      'gym',
      'personal trainer',
      'coach',
      'workout',
      'physio',
      'massage',
      'sports massage',
      'nutrition',
      'wellness',
    ],
    categoryHints: ['Health, Wellness & Fitness'],
    expansions: ['fitness', 'trainer', 'wellness', 'massage', 'health'],
  },
  {
    id: 'care',
    label: 'childcare & eldercare',
    triggers: [
      'babysit',
      'babysitter',
      'nanny',
      'au pair',
      'childcare',
      'creche',
      'daycare',
      'eldercare',
      'caregiver',
      'home care',
    ],
    categoryHints: ['Childcare & Eldercare'],
    expansions: ['babysitter', 'nanny', 'childcare', 'daycare', 'caregiver', 'eldercare'],
  },
  {
    id: 'pets',
    label: 'pet care & grooming',
    triggers: [
      'dog',
      'dogs',
      'cat',
      'pet',
      'pets',
      'pet groom',
      'grooming',
      'dog wash',
      'kennel',
      'pet sit',
      'vet',
    ],
    categoryHints: ['Pet Care & Grooming'],
    expansions: ['pet', 'dog', 'grooming', 'kennel', 'cat'],
  },
  {
    id: 'events',
    label: 'events, decor & sound hire',
    triggers: [
      'tent',
      'marquee',
      'gazebo',
      'chairs',
      'tables',
      'jumping castle',
      'decor',
      'dj',
      'sound',
      'speaker',
      'pa system',
      'party',
      'wedding hire',
    ],
    categoryHints: ['Events, Decor & Sound Hire'],
    expansions: ['events', 'decor', 'sound', 'tent', 'chairs', 'tables', 'dj', 'party'],
  },
  {
    id: 'legal',
    label: 'legal & consulting',
    triggers: [
      'lawyer',
      'attorney',
      'legal',
      'contract',
      'affidavit',
      'notary',
      'will',
      'estate',
      'hr',
      'ccma',
      'consulting',
    ],
    categoryHints: ['Legal & Consulting'],
    expansions: ['legal', 'attorney', 'contract', 'consulting', 'will', 'hr'],
  },
];

const AREA_KEYWORDS = [
  { needle: 'boichoko', label: 'Boichoko' },
  { needle: 'postdene', label: 'Postdene' },
  { needle: 'newton', label: 'Newton' },
  { needle: 'beeshoek', label: 'Beeshoek' },
  { needle: 'groenwater', label: 'Groenwater' },
  { needle: 'industrial', label: 'Industrial' },
  { needle: 'kolomela', label: 'Kolomela' },
  { needle: 'sishen', label: 'Sishen' },
  { needle: 'town', label: 'Postmasburg Town' },
  { needle: 'farm', label: 'surrounding farms' },
  { needle: 'farms', label: 'surrounding farms' },
];

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ers') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('er') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

function extractTokens(normalized: string): string[] {
  return normalized
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function containsWholeOrStem(haystack: string, hayWords: string[], term: string): boolean {
  if (!term) return false;
  if (term.includes(' ')) {
    return haystack.includes(term);
  }
  if (haystack.includes(` ${term} `) || haystack.startsWith(`${term} `) || haystack.endsWith(` ${term}`) || haystack === term) {
    return true;
  }
  const termStem = stemWord(term);
  return hayWords.some((w) => w === term || stemWord(w) === termStem || (term.length >= 4 && w.includes(term)));
}

function hasWeekendHours(workingHours: string): boolean {
  const h = workingHours.toLowerCase();
  return (
    h.includes('sat') ||
    h.includes('sun') ||
    h.includes('weekend') ||
    h.includes('24/7') ||
    h.includes('7 days')
  );
}

function hasEmergencyHours(workingHours: string, description: string): boolean {
  const combined = `${workingHours} ${description}`.toLowerCase();
  return (
    combined.includes('emergency') ||
    combined.includes('24/7') ||
    combined.includes('after hours') ||
    combined.includes('after-hours') ||
    combined.includes('call-out') ||
    combined.includes('callout')
  );
}

export function runSmartLocalSearch(params: {
  query: string;
  providers: ProviderProfile[];
  reviews: Review[];
  categories: string[];
}): SearchResponse {
  const rawQuery = params.query.trim();
  const normalizedQuery = normalizeText(rawQuery);
  const liveProviders = params.providers.filter((p) => isProviderLive(p));

  if (!normalizedQuery || liveProviders.length === 0) {
    return {
      query: rawQuery,
      matches: [],
      noGoodMatch: true,
      helpfulMessage:
        liveProviders.length === 0
          ? 'There are no active, approved providers listed yet. Post a request below so new local businesses can see it.'
          : 'Please type a few words describing what you need help with.',
      suggestedCategory: params.categories[0] || 'General',
      usedAi: false,
    };
  }

  const queryTokens = extractTokens(normalizedQuery);
  const wantsWeekend =
    /\b(weekend|weekends|saturday|sat|sunday|sun)\b/.test(normalizedQuery);
  const wantsEmergency =
    /\b(emergency|urgent|24\/7|after hours|after-hours|tonight|roadside)\b/.test(normalizedQuery);
  const requestedAreas = AREA_KEYWORDS.filter((a) =>
    normalizedQuery.includes(a.needle)
  );

  // Match synonym rules triggered by the user's query
  const matchedRules = SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trigger) => {
      if (trigger.includes(' ')) {
        return normalizedQuery.includes(trigger);
      }
      return queryTokens.some(
        (t) => t === trigger || stemWord(t) === stemWord(trigger)
      );
    })
  );

  const boostedCategoryNames = new Set<string>();
  const expandedTerms = new Set<string>();
  for (const rule of matchedRules) {
    for (const c of rule.categoryHints) boostedCategoryNames.add(c.toLowerCase());
    for (const exp of rule.expansions) expandedTerms.add(exp.toLowerCase());
  }

  // Also check if query directly mentions any directory category name
  const directCategoryHits = new Set<string>();
  for (const cat of params.categories) {
    const catNorm = normalizeText(cat);
    const catWords = extractTokens(catNorm);
    if (
      normalizedQuery.includes(catNorm) ||
      catWords.some((cw) => queryTokens.some((qt) => qt === cw || stemWord(qt) === stemWord(cw)))
    ) {
      directCategoryHits.add(cat.toLowerCase());
    }
  }

  const categoryScoreTotals = new Map<string, number>();

  interface ScoredCandidate {
    provider: ProviderProfile;
    score: number;
    relevanceTier: number;
    reason: string;
    avgRating: number;
    reviewCount: number;
  }

  const candidates: ScoredCandidate[] = [];

  for (const provider of liveProviders) {
    const nameText = normalizeText(provider.businessName);
    const catText = normalizeText(provider.category);
    const descText = normalizeText(provider.description);
    const qualText = normalizeText(provider.qualifications);
    const areaText = normalizeText(provider.serviceArea);
    const hoursText = normalizeText(provider.workingHours);
    const serviceTexts = provider.services.map((s) =>
      normalizeText(`${s.name} ${s.subCategory || ''} ${s.packSummary || ''}`)
    );
    const photoTexts = provider.workPhotos.map((w) =>
      normalizeText(`${w.caption} ${w.subCategory || ''}`)
    );

    const sectionTexts = (provider.profileSections || [])
      .filter((sec) => sec.enabled)
      .map((sec) =>
        normalizeText(
          `${sec.title} ${sec.content || ''} ${(sec.entries || [])
            .map((e) => `${e.heading} ${e.badge || ''} ${e.detail || ''}`)
            .join(' ')}`
        )
      )
      .filter(Boolean);

    const combinedText = [
      nameText,
      catText,
      descText,
      qualText,
      ...serviceTexts,
      ...photoTexts,
      ...sectionTexts,
    ].join(' ');
    const combinedWords = combinedText.split(' ').filter(Boolean);

    let score = 0;
    const matchedPhrases: string[] = [];

    // 1. Direct query token & phrase matching across profile fields
    for (const token of queryTokens) {
      // Skip pure constraint tokens when checking trade relevance
      if (
        ['weekend', 'weekends', 'saturday', 'sunday', 'sat', 'sun', 'works', 'open'].includes(
          token
        )
      ) {
        continue;
      }

      const tokenStem = stemWord(token);
      if (nameText.includes(token) || nameText.split(' ').some((w) => stemWord(w) === tokenStem)) {
        score += 14;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
      if (catText.includes(token) || catText.split(' ').some((w) => stemWord(w) === tokenStem)) {
        score += 14;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
      if (serviceTexts.some((st) => containsWholeOrStem(st, st.split(' '), token))) {
        score += 12;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
      if (containsWholeOrStem(descText, descText.split(' '), token)) {
        score += 7;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
      if (
        containsWholeOrStem(qualText, qualText.split(' '), token) ||
        photoTexts.some((pt) => containsWholeOrStem(pt, pt.split(' '), token)) ||
        sectionTexts.some((st) => containsWholeOrStem(st, st.split(' '), token))
      ) {
        score += 5;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
    }

    // 2. Synonym rule & category concept cross-check
    const provCatLower = provider.category.toLowerCase();
    let ruleBoostApplied = false;
    if (directCategoryHits.has(provCatLower)) {
      score += 16;
      ruleBoostApplied = true;
    }
    if (boostedCategoryNames.has(provCatLower)) {
      score += 16;
      ruleBoostApplied = true;
    }

    let expansionMatches = 0;
    for (const exp of expandedTerms) {
      if (containsWholeOrStem(combinedText, combinedWords, exp)) {
        expansionMatches += 1;
      }
    }
    if (expansionMatches > 0) {
      score += Math.min(18, expansionMatches * 5);
    }

    // Track best category overall for town request suggestion
    categoryScoreTotals.set(
      provider.category,
      (categoryScoreTotals.get(provider.category) || 0) + score
    );

    // Must have genuine topical relevance before applying schedule/area modifiers
    if (score < 8) {
      continue;
    }

    // 3. Schedule & availability constraint checks
    const weekendOk = hasWeekendHours(provider.workingHours);
    const emergencyOk = hasEmergencyHours(provider.workingHours, provider.description);

    if (wantsWeekend) {
      if (weekendOk) {
        score += 12;
      } else {
        // User explicitly asked for weekend availability — down-rank weekday-only providers heavily
        score -= 14;
      }
    }

    if (wantsEmergency) {
      if (emergencyOk) {
        score += 10;
      } else {
        score -= 6;
      }
    }

    // 4. Postmasburg area/suburb constraint checks
    let areaMatchedLabel = '';
    if (requestedAreas.length > 0) {
      const hitArea = requestedAreas.find(
        (a) => areaText.includes(a.needle) || areaText.includes('all postmasburg')
      );
      if (hitArea) {
        score += 8;
        areaMatchedLabel = hitArea.label;
      } else {
        score -= 4;
      }
    }

    if (score < 8) {
      continue;
    }

    const { avgRating, reviewCount } = getProviderRatingStats(provider.id, params.reviews);

    // Determine relevanceTier (3 = direct strong match, 2 = good match, 1 = related option)
    let relevanceTier = 1;
    if (score >= 28 || (ruleBoostApplied && score >= 22 && (!wantsWeekend || weekendOk))) {
      relevanceTier = 3;
    } else if (score >= 16) {
      relevanceTier = 2;
    }

    // Build clear, human-friendly 1-line reason
    const reasonParts: string[] = [];
    if (matchedPhrases.length > 0) {
      const sampleWords = matchedPhrases
        .slice(0, 2)
        .map((w) => `“${w}”`)
        .join(' & ');
      reasonParts.push(`Matches ${sampleWords}`);
    } else if (matchedRules.length > 0) {
      reasonParts.push(`Matches ${matchedRules[0].label}`);
    } else {
      reasonParts.push(`Listed under ${provider.category}`);
    }

    if (wantsWeekend && weekendOk) {
      reasonParts.push('Open weekends');
    } else if (wantsEmergency && emergencyOk) {
      reasonParts.push('Emergency / after-hours');
    } else if (areaMatchedLabel) {
      reasonParts.push(`Covers ${areaMatchedLabel}`);
    } else if (reviewCount > 0 && avgRating >= 4.5) {
      reasonParts.push(`${avgRating.toFixed(1)}★ rated (${reviewCount})`);
    } else if (provider.services[0]?.name) {
      reasonParts.push(provider.services[0].name);
    }

    // Slight tie-breaker boost for higher ratings when scores are close
    const compositeScore = score + (reviewCount > 0 ? avgRating * 0.6 : 0);

    candidates.push({
      provider,
      score: compositeScore,
      relevanceTier,
      reason: reasonParts.slice(0, 2).join(' · ').slice(0, 95),
      avgRating,
      reviewCount,
    });
  }

  candidates.sort((a, b) => {
    if (b.relevanceTier !== a.relevanceTier) return b.relevanceTier - a.relevanceTier;
    if (Math.abs(b.score - a.score) >= 3) return b.score - a.score;
    if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
    return b.reviewCount - a.reviewCount;
  });

  const topMatches: SearchMatchResult[] = candidates.slice(0, 12).map((c) => ({
    provider: c.provider,
    relevanceTier: c.relevanceTier,
    reason: c.reason,
    avgRating: c.avgRating,
    reviewCount: c.reviewCount,
  }));

  // Pick best suggestedCategory
  let suggestedCategory = params.categories[0] || 'Other Services';
  if (matchedRules.length > 0) {
    const hint = matchedRules[0].categoryHints.find((h) =>
      params.categories.some((c) => c.toLowerCase() === h.toLowerCase())
    );
    if (hint) {
      suggestedCategory =
        params.categories.find((c) => c.toLowerCase() === hint.toLowerCase()) || hint;
    }
  } else if (categoryScoreTotals.size > 0) {
    const bestCat = Array.from(categoryScoreTotals.entries()).sort((a, b) => b[1] - a[1])[0];
    if (bestCat && bestCat[1] > 0) suggestedCategory = bestCat[0];
  }

  if (topMatches.length === 0) {
    return {
      query: rawQuery,
      matches: [],
      noGoodMatch: true,
      helpfulMessage: `We could not find a listed business in Postmasburg matching “${rawQuery}” yet. Post your request below so matching local businesses can see it.`,
      suggestedCategory,
      usedAi: false,
    };
  }

  return {
    query: rawQuery,
    matches: topMatches,
    noGoodMatch: false,
    helpfulMessage: '',
    suggestedCategory,
    usedAi: false,
  };
}
