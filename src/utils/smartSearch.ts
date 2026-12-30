import type {
  MarketplaceProduct,
  ProductSpecs,
  ProductWatchAlert,
  ProviderProfile,
  Review,
  SearchMatchResult,
  SearchResponse,
} from '../types';
import { getProviderRatingStats, isProviderLive } from './profileCompleteness';
import { extractProductSpecsSearchText } from './productSpecs';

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
  // Common Afrikaans / isiXhosa / isiZulu filler words
  'ek',
  'soek',
  'vir',
  'met',
  'die',
  'n',
  'is',
  'het',
  'kan',
  'asseblief',
  'iemand',
  'wat',
  'my',
  'ons',
  'by',
  'van',
  'op',
  'ndi',
  'ndifuna',
  'ngifuna',
  'umntu',
  'umuntu',
  'nga',
  'kwa',
  'na',
  'ye',
  'ya',
  'za',
  'wa',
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
      'cold water',
      'no hot water',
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
      'blocked toilet',
      'drain',
      'drains',
      'blocked drain',
      'sewer',
      'shower',
      'bathroom',
      'pirb',
      'pressure valve',
      // Afrikaans
      'loodgieter',
      'pyp',
      'pype',
      'lek',
      'lekkende',
      'gebarste pyp',
      'kraan',
      'krane',
      'riool',
      'drein',
      'verstopte drein',
      'warm water',
      'stort',
      'badkamer',
      'geiser',
      // isiXhosa & isiZulu
      'amanzi',
      'amanzi ashushu',
      'amanzi abandayo',
      'umbhobho',
      'ipipayipi',
      'ipipi',
      'elivuzayo',
      'iyavuza',
      'ithoyilethi',
      'itoyilethi',
      'isinki',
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
      'electricity',
      'electric',
      'electrics',
      'spark',
      'sparks',
      'sparking',
      'shock',
      'shocking',
      'db board',
      'distribution board',
      'trip',
      'tripping',
      'trip switch',
      'earth leakage',
      'breaker',
      'fuse',
      'plug',
      'plugs',
      'wall plug',
      'socket',
      'outlet',
      'light',
      'lights',
      'lighting',
      'no lights',
      'lights out',
      'power out',
      'no power',
      'wiring',
      'wire',
      'wires',
      'rewire',
      'power',
      'short circuit',
      'coc',
      'compliance certificate',
      'stove connection',
      'geyser timer',
      'prepaid meter',
      // Afrikaans
      'elektrisiteit',
      'elektries',
      'elektriese',
      'elektrisien',
      'krag',
      'krag is af',
      'geen krag',
      'prop',
      'muurprop',
      'skakelaar',
      'lig',
      'ligte',
      'bedrading',
      'draad',
      'kortsluiting',
      // isiXhosa & isiZulu
      'umbane',
      'ugesi',
      'ukukhanya',
      'ucingo',
      'intambo',
      'intambo kagesi',
    ],
    categoryHints: ['Electrical', 'Solar & Backup Power'],
    expansions: ['electrical', 'electrician', 'electricity', 'wiring', 'db board', 'breaker', 'coc', 'power', 'plug', 'light'],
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
      'electricity',
      // Afrikaans
      'beurtkrag',
      'sonkrag',
      'sonpaneel',
      'sonpanele',
      'batterye',
      'omskakelaar',
      'opwekker',
      'kragopwekker',
      // isiXhosa & isiZulu
      'ilanga',
      'umbane welanga',
      'ugesi welanga',
      'ibhetri',
    ],
    categoryHints: ['Solar & Backup Power', 'Electrical'],
    expansions: ['solar', 'inverter', 'battery', 'backup', 'loadshedding', 'panel', 'generator'],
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
      'party food',
      // Afrikaans
      'bak',
      'bakker',
      'bakkery',
      'koek',
      'koeke',
      'verjaarsdagkoek',
      'troukoek',
      'kolwyntjie',
      'kolwyntjies',
      'tert',
      'spyseniering',
      'brood',
      'kos',
      'beskuit',
      // isiXhosa & isiZulu
      'ikhekhe',
      'amaqebelengwane',
      'umbhaki',
      'ukudla',
      'ukutya',
      'isonka',
      'isinkwa',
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
      'vehicles',
      'auto',
      'automotive',
      'motor',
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
      'not starting',
      'overheating',
      'suspension',
      'shocks',
      '4x4',
      'diesel',
      'truck',
      'exhaust',
      'fix car',
      // Afrikaans
      'werktuigkundige',
      'kar',
      'karre',
      'enjin',
      'diens',
      'remme',
      'koppelaar',
      'ratkas',
      'olie',
      'breek',
      'padbystand',
      'wil nie vat nie',
      'maak kar reg',
      // isiXhosa & isiZulu
      'imoto',
      'izimoto',
      'iimoto',
      'injini',
      'umakhi wezimoto',
      'ukhanda imoto',
    ],
    categoryHints: ['Mechanics', 'Auto Body & Tyres'],
    expansions: ['mechanic', 'car', 'bakkie', 'vehicle', 'engine', 'service', 'brakes', 'diagnostic', 'auto'],
  },
  {
    id: 'autobody',
    label: 'tyres, body & windscreens',
    triggers: [
      'car',
      'cars',
      'vehicle',
      'vehicles',
      'auto',
      'bakkie',
      'tyre',
      'tyres',
      'tire',
      'tires',
      'puncture',
      'flat tyre',
      'flat tire',
      'wheel',
      'wheels',
      'rim',
      'rims',
      'alignment',
      'balancing',
      'panel beater',
      'panelbeater',
      'panel',
      'dent',
      'scratch',
      'spray paint',
      'bumper',
      'windscreen',
      'windshield',
      'tow',
      'towing',
      'car wash',
      'valet',
      // Afrikaans
      'band',
      'bande',
      'pap wiel',
      'pap band',
      'wiel',
      'paneelklopper',
      'duik',
      'spuitverf',
      'voorruit',
      'insleep',
      'karwas',
      // isiXhosa & isiZulu
      'imoto',
      'isondo',
      'amasondo',
      'ivili',
      'amavili',
    ],
    categoryHints: ['Auto Body & Tyres', 'Mechanics'],
    expansions: ['tyre', 'tyres', 'tire', 'wheel', 'alignment', 'panel', 'dent', 'tow', 'auto', 'car'],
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
      // Afrikaans
      'belasting',
      'belastingopgawe',
      'boekhouer',
      'boekhouding',
      'salaris',
      'salarisse',
      'maatskappy',
      // isiXhosa & isiZulu
      'irhafu',
      'intela',
      'imali',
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
      'teacher',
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
      // Afrikaans
      'ekstra klasse',
      'wiskunde',
      'wetenskap',
      'huiswerk',
      'eksamen',
      'skool',
      'lees',
      'onderwyser',
      // isiXhosa & isiZulu
      'isikolo',
      'izibalo',
      'ukufunda',
      'utitshala',
      'uthisha',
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
      // Afrikaans
      'hare',
      'haarkapper',
      'naels',
      'grimering',
      'skoonheid',
      // isiXhosa & isiZulu
      'iinwele',
      'izinwele',
      'izinzipho',
      'ubuhle',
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
      'wash clothes',
      // Afrikaans
      'skoonmaak',
      'skoonmaker',
      'stof',
      'rooi stof',
      'mat',
      'matte',
      'bank',
      'venster',
      'vensters',
      'wasgoed',
      'stryk',
      'huiswerker',
      // isiXhosa & isiZulu
      'ukucoca',
      'ukuhlanza',
      'indlu',
      'impahla',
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
      'cut grass',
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
      // Afrikaans
      'tuin',
      'tuinier',
      'tuindienste',
      'gras',
      'grassny',
      'boom',
      'bome',
      'doringboom',
      'besproeiing',
      'tuinvullis',
      'vullis',
      'onkruid',
      // isiXhosa & isiZulu
      'ingadi',
      'utshani',
      'isihlahla',
      'izihlahla',
      'umthi',
      'imithi',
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
      // Afrikaans & local
      'foto',
      'fotos',
      'fotograaf',
      'troue',
      'ifoto',
      'izithombe',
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
      'crack',
      'house repair',
      // Afrikaans
      'bou',
      'bouer',
      'baksteen',
      'bakstene',
      'pleister',
      'teels',
      'teel',
      'plaveisel',
      'beton',
      'muur',
      'plafon',
      'opknapping',
      // isiXhosa & isiZulu
      'umakhi',
      'ukwakha',
      'isitini',
      'izindonga',
      'indlu',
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
      'metal',
      // Afrikaans
      'sweis',
      'sweiser',
      'staal',
      'staalwerk',
      'hek',
      'hekke',
      'diefwering',
      'afdak',
      'heining',
      'braaier',
      // isiXhosa & isiZulu
      'ukushisela',
      'insimbi',
      'isango',
      'ucingo',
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
      // Afrikaans & local
      'verf',
      'verwer',
      'vog',
      'waterdigting',
      'seel',
      'upende',
      'penda',
      'ukufaka upende',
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
      'wood',
      // Afrikaans
      'skrynwerker',
      'houtwerk',
      'kas',
      'kaste',
      'kombuiskas',
      'deur',
      'rak',
      'hout',
      // isiXhosa & isiZulu
      'umbazi',
      'amaplangwe',
      'ikhabethe',
      'icango',
      'umnyango',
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
      // Afrikaans & local
      'dak',
      'lekkende dak',
      'geut',
      'geute',
      'sinkplaat',
      'uphahla',
      'indlu evuzayo',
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
      'cold room',
      // Afrikaans
      'lugversorger',
      'yskas',
      'vrieskas',
      'wasmasjien',
      'tuimeldroer',
      'stoof',
      'oond',
      'mikrogolf',
      'toestel',
      'herstel',
      // isiXhosa & isiZulu
      'ifriji',
      'isitofu',
      'umatshini wokuhlamba',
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
      // Afrikaans & local
      'sekuriteit',
      'kamera',
      'hekmotor',
      'elektriese heining',
      'motorhuisdeur',
      'ukhuselo',
      'ukuphepha',
      'ikhamera',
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
      // Afrikaans & local
      'rekenaar',
      'skootrekenaar',
      'selfoon',
      'skerm',
      'drukker',
      'netwerk',
      'ikhompyutha',
      'ifoni',
      'ucingo',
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
      // Afrikaans & local
      'vervoer',
      'trek',
      'meubelvervoer',
      'koerier',
      'aflewering',
      'pakkie',
      'vrag',
      'ukuthutha',
      'ukuhambisa',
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
      // Afrikaans & local
      'plaag',
      'plae',
      'termiete',
      'miere',
      'kakkerlakke',
      'rotte',
      'muise',
      'skerpioen',
      'beroking',
      'izinambuzane',
      'amagundane',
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
      // Afrikaans & local
      'kleremaker',
      'veranderings',
      'naaldwerk',
      'gordyne',
      'skooldrag',
      'rok',
      'umthungi',
      'ukuthunga',
      'iimpahla',
      'izingubo',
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
      // Afrikaans & local
      'drukwerk',
      'plakkaat',
      'banier',
      'besigheidskaartjie',
      'borduurwerk',
      'plakker',
      'ukushicilela',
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
      // Afrikaans & local
      'fiksheid',
      'gimnasium',
      'massering',
      'gesondheid',
      'afrigter',
      'impilo',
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
      'old age',
      'granny',
      // Afrikaans & local
      'oppasser',
      'kindersorg',
      'bejaardesorg',
      'versorger',
      'kleuterskool',
      'ouma',
      'oupa',
      'abantwana',
      'abantu abadala',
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
      // Afrikaans & local
      'hond',
      'honde',
      'kat',
      'troeteldier',
      'troeteldiere',
      'veearts',
      'inja',
      'ikati',
      'izilwane',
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
      // Afrikaans & local
      'stoele',
      'tafels',
      'springkasteel',
      'klank',
      'partytjie',
      'troue',
      'umshado',
      'itheko',
      'umculo',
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
      // Afrikaans & local
      'prokureur',
      'regsadvies',
      'kontrak',
      'beedigde verklaring',
      'testament',
      'ummeli',
      'umthetho',
    ],
    categoryHints: ['Legal & Consulting'],
    expansions: ['legal', 'attorney', 'contract', 'consulting', 'will', 'hr'],
  },
  {
    id: 'bnb_accommodation',
    label: 'B&Bs & guest houses',
    triggers: [
      'bnb',
      'b&b',
      'bed and breakfast',
      'guest house',
      'guesthouse',
      'accommodation',
      'lodge',
      'hotel',
      'motel',
      'inn',
      'overnight',
      'room',
      'rooms',
      'self catering',
      'self-catering',
      'stay',
      'sleep',
      'booking',
      'booking.com',
      'airbnb',
      'lekkeslaap',
      'nightsbridge',
      'contractor stay',
      // Afrikaans
      'gastehuis',
      'verblyf',
      'oorslaap',
      'kamer',
      'kamers',
      'akkommodasie',
      'losies',
      // isiXhosa & isiZulu
      'indawo yokulala',
      'indlu yeendwendwe',
      'ihotele',
    ],
    categoryHints: ['B&Bs & Guest Houses'],
    expansions: ['bnb', 'guest house', 'accommodation', 'lodge', 'room', 'self catering', 'stay', 'booking'],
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
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemWord(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('icity') && word.length > 6) return word.slice(0, -5);
  if (word.endsWith('ical') && word.length > 6) return word.slice(0, -4);
  if (word.endsWith('ician') && word.length > 6) return word.slice(0, -5);
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('ers') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('er') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function isTypoOrRootMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 6 && b.length >= 6 && a.slice(0, 6) === b.slice(0, 6)) {
    return true;
  }
  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);
  if (minLen < 4) return false;
  if (a[0] !== b[0] && a.slice(0, 2) !== b.slice(0, 2)) {
    // Allow 1-char edit when >= 5 chars even if first letter was mistyped
    if (minLen >= 5 && damerauLevenshtein(a, b) <= 1) return true;
    return false;
  }
  const dist = damerauLevenshtein(a, b);
  if (maxLen <= 6) return dist <= 1;
  return dist <= 2;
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
  return hayWords.some(
    (w) =>
      w === term ||
      stemWord(w) === termStem ||
      (term.length >= 4 && (w.includes(term) || w.startsWith(term))) ||
      isTypoOrRootMatch(w, term)
  );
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

  // Match synonym rules triggered by the user's query (including misspellings & SA languages)
  const matchedRules = SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trigger) => matchRuleTrigger(normalizedQuery, queryTokens, trigger))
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
      catWords.some((cw) =>
        queryTokens.some(
          (qt) => qt === cw || stemWord(qt) === stemWord(cw) || isTypoOrRootMatch(qt, cw)
        )
      )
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
    const ownerText = normalizeText(provider.ownerName || '');
    const catText = normalizeText(provider.category);
    const descText = normalizeText(provider.description);
    const qualText = normalizeText(
      `${provider.qualifications || ''} ${(provider.qualificationsList || [])
        .map((q) => `${q.name} ${q.level} ${q.institution}`)
        .join(' ')}`
    );
    const priceListText = normalizeText(provider.typedPriceList || '');
    const areaText = normalizeText(provider.serviceArea);
    const hoursText = normalizeText(provider.workingHours);
    const serviceTexts = provider.services.map((s) =>
      normalizeText(`${s.name} ${s.subCategory || ''} ${s.packSummary || ''} ${s.description || ''}`)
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
      ownerText,
      catText,
      descText,
      qualText,
      priceListText,
      areaText,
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
      if (
        containsWholeOrStem(nameText, nameText.split(' '), token) ||
        containsWholeOrStem(ownerText, ownerText.split(' '), token)
      ) {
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
        score += 9;
        if (!matchedPhrases.includes(token)) matchedPhrases.push(token);
      }
      if (
        containsWholeOrStem(qualText, qualText.split(' '), token) ||
        containsWholeOrStem(priceListText, priceListText.split(' '), token) ||
        containsWholeOrStem(areaText, areaText.split(' '), token) ||
        photoTexts.some((pt) => containsWholeOrStem(pt, pt.split(' '), token)) ||
        sectionTexts.some((st) => containsWholeOrStem(st, st.split(' '), token))
      ) {
        score += 8;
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

interface ProductSynonymRule {
  id?: string;
  label?: string;
  triggers: string[];
  categoryHints: string[];
  expansions: string[];
}

const PRODUCT_SYNONYM_RULES: ProductSynonymRule[] = [
  {
    id: 'car',
    label: 'vehicles & spares',
    triggers: [
      'car', 'cars', 'bakkie', 'vehicle', 'auto', 'tyre', 'tyres', 'tire', 'tires', 'wheel', 'rim', 'engine', 'trailer', 'towbar', '4x4',
      'sedan', 'hatchback', 'suv', 'diesel', 'petrol', 'manual', 'automatic', 'toyota', 'hilux', 'ford', 'ranger', 'vw', 'polo', 'isuzu', 'nissan',
      'kar', 'motor', 'bande', 'imoto', 'izimoto', 'isondo'
    ],
    categoryHints: ['Vehicles & Parts', 'Tools & Hardware'],
    expansions: ['car', 'bakkie', 'vehicle', 'tyre', 'wheel', 'engine', 'trailer', 'part', 'diesel', 'petrol', 'manual', 'automatic'],
  },
  {
    id: 'property',
    label: 'property & rentals',
    triggers: [
      'house', 'home', 'flat', 'apartment', 'room', 'rooms', 'cottage', 'granny flat', 'townhouse', 'duplex',
      'rent', 'rental', 'to rent', 'for rent', 'lease', 'for sale', 'property', 'estate', 'plot', 'smallholding',
      'commercial', 'warehouse', 'yard', 'bedroom', 'bedrooms', 'furnished', 'unfurnished', 'prepaid',
      // Afrikaans
      'huis', 'woonstel', 'kamer', 'kamers', 'te huur', 'te koop', 'eiendom', 'erf', 'plaas', 'plot',
      // isiXhosa & isiZulu
      'indlu', 'igumbi', 'ukurenta', 'irhanti', 'umhlaba'
    ],
    categoryHints: ['Property & Rentals'],
    expansions: ['house', 'flat', 'room', 'rent', 'for sale', 'property', 'bedroom', 'furnished'],
  },
  {
    id: 'bike',
    label: 'bikes & motorcycles',
    triggers: ['bike', 'bicycle', 'mtb', 'cycle', 'motorbike', 'motorcycle', 'scooter', 'helmet', 'fiets', 'ibhayisikili'],
    categoryHints: ['Bicycles & Motorcycles', 'Sports, Camping & Outdoor'],
    expansions: ['bike', 'bicycle', 'motorcycle', 'helmet'],
  },
  {
    id: 'solar',
    label: 'solar & electronics',
    triggers: ['solar', 'inverter', 'battery', 'lithium', 'loadshedding', 'load shedding', 'ups', 'generator', 'tv', 'speaker', 'sound', 'electronics', 'electricity', 'electrical', 'sonkrag', 'beurtkrag', 'elektrisiteit', 'umbane', 'ugesi'],
    categoryHints: ['Electronics & Solar', 'Phones, Tablets & Computers'],
    expansions: ['solar', 'inverter', 'battery', 'backup', 'tv', 'speaker', 'electronic'],
  },
  {
    id: 'phone',
    label: 'phones & computers',
    triggers: ['phone', 'iphone', 'samsung', 'cellphone', 'tablet', 'ipad', 'laptop', 'computer', 'pc', 'monitor', 'printer', 'wifi', 'router', 'selfoon', 'rekenaar', 'ifoni', 'ikhompyutha'],
    categoryHints: ['Phones, Tablets & Computers', 'Office & Business Equipment'],
    expansions: ['phone', 'laptop', 'computer', 'tablet', 'monitor', 'printer', 'wifi'],
  },
  {
    id: 'furniture',
    label: 'furniture',
    triggers: ['table', 'chair', 'chairs', 'couch', 'sofa', 'bed', 'mattress', 'wardrobe', 'cupboard', 'desk', 'shelf', 'dining', 'furniture', 'tafel', 'stoel', 'bank', 'matras', 'kas', 'meubels', 'itafile', 'isitulo', 'umbhede'],
    categoryHints: ['Furniture', 'Office & Business Equipment'],
    expansions: ['table', 'chair', 'couch', 'sofa', 'bed', 'mattress', 'cupboard', 'desk'],
  },
  {
    id: 'appliances',
    label: 'appliances',
    triggers: ['fridge', 'freezer', 'washing machine', 'washer', 'dryer', 'stove', 'oven', 'microwave', 'dishwasher', 'aircon', 'heater', 'kettle', 'appliance', 'yskas', 'vrieskas', 'wasmasjien', 'stoof', 'ifriji', 'isitofu'],
    categoryHints: ['Home & Appliances', 'Kitchen & Dining'],
    expansions: ['fridge', 'freezer', 'washing machine', 'stove', 'oven', 'microwave', 'appliance'],
  },
  {
    id: 'kitchen',
    label: 'kitchen & dining',
    triggers: ['pot', 'pots', 'pan', 'plates', 'cutlery', 'glass', 'blender', 'mixer', 'airfryer', 'kitchen', 'kombuis', 'potte', 'borde', 'ikhitshi', 'imbiza'],
    categoryHints: ['Kitchen & Dining', 'Home & Appliances'],
    expansions: ['pot', 'pan', 'kitchen', 'plates', 'cutlery', 'airfryer'],
  },
  {
    id: 'tools',
    label: 'tools & hardware',
    triggers: ['drill', 'grinder', 'welder', 'welding', 'saw', 'ladder', 'toolbox', 'tools', 'hammer', 'spanner', 'compressor', 'boor', 'gereedskap', 'sweis', 'hamer', 'amathuluzi'],
    categoryHints: ['Tools & Hardware', 'Building Materials & Fencing'],
    expansions: ['welder', 'drill', 'grinder', 'tool', 'tools', 'ladder', 'hardware'],
  },
  {
    id: 'building',
    label: 'building materials',
    triggers: ['brick', 'cement', 'roof', 'ibr', 'zinc', 'tile', 'tiles', 'gate', 'fence', 'palisade', 'wire', 'wood', 'timber', 'door', 'window', 'baksteen', 'sement', 'dak', 'hek', 'heining', 'teels', 'deur', 'isitini', 'isango'],
    categoryHints: ['Building Materials & Fencing', 'Tools & Hardware'],
    expansions: ['brick', 'cement', 'roof', 'tile', 'gate', 'fence', 'timber', 'door'],
  },
  {
    id: 'garden',
    label: 'garden & braai',
    triggers: ['braai', 'potjie', 'garden', 'lawn', 'grass', 'kikuyu', 'compost', 'hose', 'sprinkler', 'plants', 'patio', 'outdoor', 'tuin', 'gras', 'braaier', 'ingadi', 'utshani'],
    categoryHints: ['Garden & Braai', 'Sports, Camping & Outdoor'],
    expansions: ['braai', 'garden', 'lawn', 'kikuyu', 'compost', 'outdoor', 'patio'],
  },
  {
    id: 'outdoor',
    label: 'sports & camping',
    triggers: ['camp', 'camping', 'tent', 'cooler', 'fishing', 'gym', 'weights', 'treadmill', 'sport', 'hunting', 'kamp', 'visvang', 'jag', 'itente'],
    categoryHints: ['Sports, Camping & Outdoor'],
    expansions: ['camping', 'tent', 'gym', 'weights', 'sport', 'outdoor'],
  },
  {
    id: 'baby',
    label: 'baby & nursery',
    triggers: ['baby', 'pram', 'stroller', 'cot', 'crib', 'car seat', 'nappy', 'nursery', 'toddler', 'kids', 'baba', 'kinder', 'stoepram', 'usana', 'ingane', 'abantwana'],
    categoryHints: ['Baby & Nursery', 'Clothing & Kids'],
    expansions: ['baby', 'pram', 'stroller', 'cot', 'kids', 'nursery'],
  },
  {
    id: 'clothing',
    label: 'clothing & shoes',
    triggers: [
      'clothes', 'clothing', 'shoes', 'sneakers', 'takkies', 'boots', 'workwear', 'ppe', 'jacket', 'hoodie',
      'dress', 'uniform', 'shirt', 't-shirt', 'jeans', 'trousers', 'size', 'men', 'women', 'boys', 'girls',
      'klere', 'skoene', 'baadjie', 'rok', 'impahla', 'iimpahla', 'izicathulo'
    ],
    categoryHints: ['Clothing & Kids'],
    expansions: ['clothes', 'shoes', 'sneakers', 'jacket', 'dress', 'uniform', 'workwear', 'jeans', 'size'],
  },
  {
    id: 'pets',
    label: 'pets & pet supplies',
    triggers: ['dog', 'cat', 'puppy', 'kennel', 'leash', 'pet', 'pets', 'bird', 'cage', 'hond', 'kat', 'troeteldier', 'inja', 'ikati'],
    categoryHints: ['Pets & Pet Supplies'],
    expansions: ['dog', 'cat', 'pet', 'kennel', 'cage'],
  },
  {
    id: 'farm',
    label: 'farm & livestock',
    triggers: ['farm', 'sheep', 'cattle', 'goat', 'chicken', 'lucerne', 'feed', 'trough', 'tractor', 'borehole', 'jojo', 'plaas', 'skape', 'beeste', 'boorgat', 'ifama', 'izinkomo', 'igusha'],
    categoryHints: ['Farm, Livestock & Feed', 'Building Materials & Fencing'],
    expansions: ['farm', 'feed', 'livestock', 'lucerne', 'tractor', 'jojo'],
  },
  {
    id: 'food',
    label: 'food & homemade',
    triggers: ['cake', 'bread', 'biltong', 'jam', 'rusks', 'food', 'honey', 'eggs', 'homemade', 'koek', 'kos', 'eiers', 'tuisgemaak', 'ikhekhe', 'ukudla', 'ukutya'],
    categoryHints: ['Food & Homemade Goods'],
    expansions: ['cake', 'biltong', 'food', 'homemade', 'rusks', 'jam'],
  },
  {
    id: 'books',
    label: 'books & study',
    triggers: ['book', 'books', 'textbook', 'matric', 'school', 'stationery', 'study', 'boek', 'boeke', 'skool', 'incwadi', 'izincwadi', 'isikolo'],
    categoryHints: ['Books, Study & Stationery'],
    expansions: ['book', 'textbook', 'school', 'stationery', 'study'],
  },
  {
    id: 'music',
    label: 'music & hobbies',
    triggers: ['guitar', 'keyboard', 'piano', 'sewing', 'craft', 'paint', 'art', 'music', 'kitaar', 'klavier', 'musiek', 'kuns', 'umculo'],
    categoryHints: ['Music, Hobbies & Crafts'],
    expansions: ['guitar', 'music', 'sewing', 'craft', 'art'],
  },
  {
    id: 'beauty',
    label: 'health & beauty',
    triggers: ['makeup', 'perfume', 'hair', 'nails', 'skincare', 'shaver', 'beauty', 'parfuum', 'hare', 'naels', 'skoonheid', 'iinwele', 'izinwele'],
    categoryHints: ['Health & Beauty'],
    expansions: ['beauty', 'hair', 'perfume', 'makeup', 'skincare'],
  },
];

function matchRuleTrigger(normalizedQuery: string, queryTokens: string[], trigger: string): boolean {
  if (trigger.includes(' ')) {
    return normalizedQuery.includes(trigger);
  }
  const triggerStem = stemWord(trigger);
  return queryTokens.some(
    (t) =>
      t === trigger ||
      stemWord(t) === triggerStem ||
      (t.length >= 4 && (trigger.startsWith(t) || trigger.includes(t))) ||
      isTypoOrRootMatch(t, trigger)
  );
}

export function filterCategoriesSmart(
  categories: string[],
  rawQuery: string,
  mode: 'service' | 'product' = 'service'
): string[] {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return categories;
  const queryTokens = extractTokens(normalizedQuery);
  const rules = mode === 'service' ? SYNONYM_RULES : PRODUCT_SYNONYM_RULES;

  const hintedCategories = new Map<string, number>();
  const expanded = new Set<string>();

  for (const rule of rules) {
    const matched = rule.triggers.some((trig) =>
      matchRuleTrigger(normalizedQuery, queryTokens, trig)
    );
    if (matched) {
      for (const hint of rule.categoryHints) {
        const key = hint.toLowerCase();
        hintedCategories.set(key, (hintedCategories.get(key) || 0) + 18);
      }
      for (const exp of rule.expansions) expanded.add(exp.toLowerCase());
    }
  }

  // Cross-reference service rules in product mode too if a user searches e.g. "mechanic" or "plumber"
  if (mode === 'product') {
    for (const sRule of SYNONYM_RULES) {
      if (sRule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))) {
        for (const exp of sRule.expansions) expanded.add(exp.toLowerCase());
      }
    }
  }

  const scored: Array<{ category: string; score: number }> = [];

  for (const cat of categories) {
    const catNorm = normalizeText(cat);
    const catWords = catNorm.split(' ').filter(Boolean);
    let score = 0;

    if (catNorm === normalizedQuery) {
      score += 40;
    } else if (catNorm.includes(normalizedQuery)) {
      score += 24;
    }

    for (const token of queryTokens) {
      if (containsWholeOrStem(catNorm, catWords, token)) {
        score += 18;
      }
    }

    const hintBonus = hintedCategories.get(cat.toLowerCase()) || 0;
    score += hintBonus;

    for (const exp of expanded) {
      if (containsWholeOrStem(catNorm, catWords, exp)) {
        score += 8;
      }
    }

    if (score > 0) {
      scored.push({ category: cat, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.category.localeCompare(b.category);
  });

  return scored.map((s) => s.category);
}

export function getSmartProductScore(
  product: {
    title: string;
    description: string;
    category: string;
    area: string;
    sellerName: string;
    condition: string;
    specs?: ProductSpecs;
  },
  rawQuery: string
): number {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return 1;
  const queryTokens = extractTokens(normalizedQuery);

  const titleText = normalizeText(product.title);
  const catText = normalizeText(product.category);
  const specsText = normalizeText(extractProductSpecsSearchText(product.specs));
  const descText = normalizeText(product.description);
  const areaText = normalizeText(product.area);
  const sellerText = normalizeText(product.sellerName);
  const condText = normalizeText(product.condition);

  const combinedText = [titleText, catText, specsText, descText, areaText, sellerText, condText]
    .filter(Boolean)
    .join(' ');
  const combinedWords = combinedText.split(' ').filter(Boolean);

  let score = 0;
  if (combinedText.includes(normalizedQuery)) {
    score += 20;
  }

  for (const token of queryTokens) {
    if (containsWholeOrStem(titleText, titleText.split(' '), token)) score += 16;
    if (containsWholeOrStem(catText, catText.split(' '), token)) score += 14;
    if (specsText && containsWholeOrStem(specsText, specsText.split(' '), token)) score += 13;
    if (containsWholeOrStem(descText, descText.split(' '), token)) score += 9;
    if (
      containsWholeOrStem(areaText, areaText.split(' '), token) ||
      containsWholeOrStem(sellerText, sellerText.split(' '), token) ||
      containsWholeOrStem(condText, condText.split(' '), token)
    ) {
      score += 7;
    }
  }

  // Apply both product and general synonym rules so queries like "car" or "solar" match broadly
  const matchedProductRules = PRODUCT_SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))
  );
  const matchedServiceRules = SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))
  );

  const boostedCats = new Set<string>();
  const expansions = new Set<string>();
  for (const r of matchedProductRules) {
    for (const c of r.categoryHints) boostedCats.add(c.toLowerCase());
    for (const e of r.expansions) expansions.add(e.toLowerCase());
  }
  for (const r of matchedServiceRules) {
    for (const e of r.expansions) expansions.add(e.toLowerCase());
  }

  if (boostedCats.has(product.category.toLowerCase())) {
    score += 14;
  }
  for (const exp of expansions) {
    if (containsWholeOrStem(combinedText, combinedWords, exp)) {
      score += 5;
    }
  }

  return score;
}

export function matchAlertToProduct(
  alert: ProductWatchAlert,
  product: MarketplaceProduct
): boolean {
  if (product.status !== 'available' || product.hiddenFromPublic) return false;
  if (alert.sourceProductId && product.id === alert.sourceProductId) return false;
  if (alert.maxPriceZar && alert.maxPriceZar > 0 && product.priceZar > alert.maxPriceZar) {
    return false;
  }

  const sameCategory =
    Boolean(alert.category) &&
    product.category.toLowerCase() === alert.category.toLowerCase();

  const rawKeywords = Array.isArray(alert.keywords)
    ? alert.keywords.join(' ')
    : alert.keywords || alert.sourceTitle || alert.title || '';
  const keywordQuery = rawKeywords.trim();
  if (!keywordQuery) {
    return sameCategory;
  }

  const score = getSmartProductScore(
    {
      title: product.title,
      description: product.description,
      category: product.category,
      area: product.area,
      sellerName: product.sellerName,
      condition: product.condition,
      specs: product.specs,
    },
    keywordQuery
  );

  return sameCategory ? score >= 14 : score >= 24;
}
export function getSmartProviderMatchScore(
  provider: ProviderProfile,
  rawQuery: string,
  _reviews: Review[] = [],
  categories: string[] = []
): number {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return 1;
  const queryTokens = extractTokens(normalizedQuery);
  const nameAndCat = normalizeText(`${provider.businessName} ${provider.ownerName} ${provider.category}`);
  const hay = normalizeText(
    `${provider.businessName} ${provider.ownerName} ${provider.category} ${provider.phone} ${provider.serviceArea} ${provider.description} ${provider.qualifications || ''} ${provider.typedPriceList || ''} ${provider.services
      .map((s) => `${s.name} ${s.subCategory || ''} ${s.description || ''}`)
      .join(' ')}`
  );

  let score = 0;
  if (hay.includes(normalizedQuery)) score += 30;
  const hayWords = hay.split(' ').filter(Boolean);
  const nameWords = nameAndCat.split(' ').filter(Boolean);

  for (const t of queryTokens) {
    if (containsWholeOrStem(nameAndCat, nameWords, t)) score += 16;
    else if (containsWholeOrStem(hay, hayWords, t)) score += 12;
  }

  const matchedRules = SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))
  );

  const provCatLower = provider.category.toLowerCase();
  for (const rule of matchedRules) {
    if (rule.categoryHints.some((c) => c.toLowerCase() === provCatLower)) {
      score += 18;
    }
    for (const exp of rule.expansions) {
      if (containsWholeOrStem(hay, hayWords, exp.toLowerCase())) {
        score += 6;
      }
    }
  }

  if (categories.length > 0) {
    for (const cat of categories) {
      const catNorm = normalizeText(cat);
      if (
        cat.toLowerCase() === provCatLower &&
        (normalizedQuery.includes(catNorm) ||
          queryTokens.some((qt) => containsWholeOrStem(catNorm, catNorm.split(' '), qt)))
      ) {
        score += 14;
      }
    }
  }

  return score;
}

export function getSmartTextMatchScore(
  fields: Array<string | undefined>,
  rawQuery: string,
  categoryHint?: string
): number {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return 1;
  const queryTokens = extractTokens(normalizedQuery);
  const combinedText = normalizeText(
    [...fields.filter(Boolean), categoryHint || ''].join(' ')
  );
  if (!combinedText) return 0;

  let score = 0;
  if (combinedText.includes(normalizedQuery)) {
    score += 24;
  }
  const words = combinedText.split(' ').filter(Boolean);
  for (const token of queryTokens) {
    if (containsWholeOrStem(combinedText, words, token)) {
      score += 14;
    }
  }

  const matchedServiceRules = SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))
  );
  const matchedProductRules = PRODUCT_SYNONYM_RULES.filter((rule) =>
    rule.triggers.some((trig) => matchRuleTrigger(normalizedQuery, queryTokens, trig))
  );

  const catLower = (categoryHint || '').toLowerCase();
  for (const rule of matchedServiceRules) {
    if (catLower && rule.categoryHints.some((c) => c.toLowerCase() === catLower)) {
      score += 18;
    }
    for (const exp of rule.expansions) {
      if (containsWholeOrStem(combinedText, words, exp.toLowerCase())) {
        score += 7;
      }
    }
  }
  for (const rule of matchedProductRules) {
    if (catLower && rule.categoryHints.some((c) => c.toLowerCase() === catLower)) {
      score += 15;
    }
    for (const exp of rule.expansions) {
      if (containsWholeOrStem(combinedText, words, exp.toLowerCase())) {
        score += 6;
      }
    }
  }

  return score;
}


