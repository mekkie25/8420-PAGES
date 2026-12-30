import { PortfolioPhoto, ServiceItem } from '../types';

export interface CategoryStarterItem {
  name: string;
  subCategory: string;
  pricingMode: 'fixed' | 'per_unit';
  unitPriceZar?: number;
  unitLabel?: string;
  minQty?: number;
  maxQty?: number;
  packSummary?: string;
  priceRange: string;
  description?: string;
  imageUrl?: string;
  servesLabel?: string;
  allergens?: string;
  dietaryNotes?: string;
}

export interface CategoryExperience {
  key: string;
  kicker: string;
  headline: string;
  subtitle: string;
  itemNoun: string;
  quoteActionLabel: string;
  subCategorySelectLabel: string;
  defaultUnitLabel: string;
  suggestedSubCategories: string[];
  quickQuantities: number[];
  headerBg: string;
  headerBorder: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  rowHoverBg: string;
  starterItems: CategoryStarterItem[];
}

export const CATEGORY_EXPERIENCES: Record<string, CategoryExperience> = {
  'Baking & Catering': {
    key: 'baking',
    kicker: 'Artisan Kitchen & Bakery Menu',
    headline: 'Freshly Baked & Catered to Order',
    subtitle:
      'Pick a bakery category below to browse flavours and sizes. Tap any option to set quantities for your instant quote, and check servings & allergens right on the menu.',
    itemNoun: 'Baked Item',
    quoteActionLabel: 'Order / Book Selected Items',
    subCategorySelectLabel: 'Choose bakery category',
    defaultUnitLabel: 'cupcake',
    suggestedSubCategories: [
      'Cakes',
      'Cupcakes',
      'Muffins',
      'Bread',
      'Koeksisters & Tarts',
      'Platters & Catering',
    ],
    quickQuantities: [6, 12, 24],
    headerBg: '#FAF3EC',
    headerBorder: '#EBD9C8',
    accentText: '#8C3D19',
    accentBg: '#F9ECE0',
    accentBorder: '#DFC1A6',
    rowHoverBg: '#FDF9F5',
    starterItems: [
      {
        name: 'Red Velvet Cake (2-layer cream cheese)',
        subCategory: 'Cakes',
        pricingMode: 'fixed',
        unitPriceZar: 490,
        packSummary: 'Standard 20cm cake · Fixed price',
        priceRange: 'R490 fixed',
        description: 'Rich cocoa-tinted sponge with smooth cream cheese icing.',
        imageUrl: 'svg:bakery-cake',
        servesLabel: 'Serves 14–16 people',
        allergens: 'Gluten (Wheat), Dairy, Eggs',
      },
      {
        name: 'Chocolate Fudge Celebration Cake',
        subCategory: 'Cakes',
        pricingMode: 'fixed',
        unitPriceZar: 460,
        packSummary: 'Standard 20cm cake · Fixed price',
        priceRange: 'R460 fixed',
        description: 'Decadent dark chocolate ganache finish.',
        imageUrl: '/src/assets/images/work_bakery_cake_1796719208945.jpg',
        servesLabel: 'Serves 14–16 people',
        allergens: 'Gluten (Wheat), Dairy, Eggs, Soy',
      },
      {
        name: 'Red Velvet Cupcakes',
        subCategory: 'Cupcakes',
        pricingMode: 'per_unit',
        unitPriceZar: 24,
        unitLabel: 'cupcake',
        minQty: 6,
        maxQty: 120,
        priceRange: 'R24 / cupcake',
        description: 'Swirled cream cheese frosting. Instant quote per cupcake.',
        imageUrl: 'svg:bakery-cupcakes',
        servesLabel: '1 portion per cupcake (min 6)',
        allergens: 'Gluten (Wheat), Dairy, Eggs',
      },
      {
        name: 'Box of 6 Mixed Cupcakes',
        subCategory: 'Cupcakes',
        pricingMode: 'fixed',
        unitPriceZar: 150,
        packSummary: 'Preset box of 6 · Fixed pack',
        priceRange: 'R150 fixed',
        description: 'Sold strictly as a sealed box of 6.',
        imageUrl: 'svg:bakery-cupcakes',
        servesLabel: 'Serves 6 people (6 cupcakes)',
        allergens: 'Gluten (Wheat), Dairy, Eggs',
      },
      {
        name: 'Blueberry & Bran Muffins',
        subCategory: 'Muffins',
        pricingMode: 'per_unit',
        unitPriceZar: 18,
        unitLabel: 'muffin',
        minQty: 4,
        maxQty: 60,
        priceRange: 'R18 / muffin',
        description: 'Baked golden every morning.',
        imageUrl: 'svg:bakery-muffins',
        servesLabel: '1 jumbo muffin per person',
        allergens: 'Gluten (Wheat), Dairy, Eggs',
      },
      {
        name: 'Farmhouse Brown Bread',
        subCategory: 'Bread',
        pricingMode: 'per_unit',
        unitPriceZar: 32,
        unitLabel: 'loaf',
        minQty: 1,
        maxQty: 20,
        priceRange: 'R32 / loaf',
        description: 'Soft stoneground loaf with seeded crust.',
        imageUrl: 'svg:bakery-bread',
        servesLabel: 'Approx. 10–12 slices per loaf',
        allergens: 'Gluten (Wheat), Sesame seeds',
        dietaryNotes: 'Dairy-free & vegan-friendly',
      },
      {
        name: 'Traditional White Bread',
        subCategory: 'Bread',
        pricingMode: 'per_unit',
        unitPriceZar: 30,
        unitLabel: 'loaf',
        minQty: 1,
        maxQty: 20,
        priceRange: 'R30 / loaf',
        imageUrl: 'svg:bakery-bread',
        servesLabel: 'Approx. 10–12 slices per loaf',
        allergens: 'Gluten (Wheat)',
      },
      {
        name: 'Jalapeño & Cheddar Pot Bread',
        subCategory: 'Bread',
        pricingMode: 'per_unit',
        unitPriceZar: 58,
        unitLabel: 'loaf',
        minQty: 1,
        maxQty: 15,
        priceRange: 'R58 / loaf',
        description: 'Warm savoury loaf loaded with mature cheddar and pickled jalapeño.',
        imageUrl: 'svg:bakery-bread',
        servesLabel: 'Serves 6–8 as braai side',
        allergens: 'Gluten (Wheat), Dairy',
      },
    ],
  },
  'B&Bs & Guest Houses': {
    key: 'bnb',
    kicker: 'Accommodation & Room Rates',
    headline: 'Rooms, Suites & Self-Catering Stays',
    subtitle:
      'Browse room types and nightly rates below, or tap any direct booking link (Booking.com, Airbnb, NightsBridge, LekkeSlaap) to check live availability and book straight away.',
    itemNoun: 'Room / Stay',
    quoteActionLabel: 'Enquire / Request Room Dates',
    subCategorySelectLabel: 'Choose room or stay type',
    defaultUnitLabel: 'night',
    suggestedSubCategories: [
      'En-Suite Rooms',
      'Self-Catering Units',
      'Contractor & Mine Stays',
      'Meals & Extras',
    ],
    quickQuantities: [1, 3, 7],
    headerBg: '#F6F3EC',
    headerBorder: '#E2D8C3',
    accentText: '#7C4D12',
    accentBg: '#FBF4E4',
    accentBorder: '#E5CFA0',
    rowHoverBg: '#FDFBF7',
    starterItems: [
      {
        name: 'Standard En-Suite B&B Room (per night)',
        subCategory: 'En-Suite Rooms',
        pricingMode: 'per_unit',
        unitPriceZar: 850,
        unitLabel: 'night',
        minQty: 1,
        maxQty: 30,
        priceRange: 'R850 / night',
        description: 'Queen bed, private bathroom, Wi-Fi, aircon, and secure parking.',
      },
      {
        name: 'Self-Catering Garden Unit (per night)',
        subCategory: 'Self-Catering Units',
        pricingMode: 'per_unit',
        unitPriceZar: 980,
        unitLabel: 'night',
        minQty: 1,
        maxQty: 30,
        priceRange: 'R980 / night',
        description: 'Kitchenette, fridge, microwave, braai area, and Wi-Fi.',
      },
      {
        name: 'Contractor Monthly Stay Package',
        subCategory: 'Contractor & Mine Stays',
        pricingMode: 'fixed',
        unitPriceZar: 11500,
        packSummary: 'Monthly rate · Laundry & parking included',
        priceRange: 'R11,500 fixed',
        description: 'Ideal for Kolomela & Beeshoek contractors working in Postmasburg.',
      },
    ],
  },
  Plumbing: {
    key: 'plumbing',
    kicker: 'Trade Rate Card & Call-Out Menu',
    headline: 'Plumbing Services & Transparent Rates',
    subtitle:
      'Filter by plumbing job type below. Fixed call-outs and geyser packages display set pricing, while per-point or per-hour jobs let you estimate before calling.',
    itemNoun: 'Plumbing Job',
    quoteActionLabel: 'Book Selected Plumbing Work',
    subCategorySelectLabel: 'Choose plumbing area',
    defaultUnitLabel: 'point',
    suggestedSubCategories: [
      'Geysers & Hot Water',
      'Leaks & Pipes',
      'Drains & Blockages',
      'Bathroom & Kitchen Fitments',
      'Tanks & Booster Pumps',
    ],
    quickQuantities: [1, 2, 4],
    headerBg: '#EEF4F1',
    headerBorder: '#C6DFCD',
    accentText: '#1B5E3F',
    accentBg: '#E4F0EA',
    accentBorder: '#B7D5C2',
    rowHoverBg: '#F6FAF8',
    starterItems: [
      {
        name: 'Call-out & leak diagnostic inspection',
        subCategory: 'Leaks & Pipes',
        pricingMode: 'fixed',
        unitPriceZar: 350,
        packSummary: 'In-town Postmasburg call-out',
        priceRange: 'R350 fixed',
      },
      {
        name: 'Tap or mixer replacement (per point)',
        subCategory: 'Bathroom & Kitchen Fitments',
        pricingMode: 'per_unit',
        unitPriceZar: 320,
        unitLabel: 'tap point',
        minQty: 1,
        maxQty: 12,
        priceRange: 'R320 / tap point',
      },
    ],
  },
  Electrical: {
    key: 'electrical',
    kicker: 'Electrical & COC Rate Schedule',
    headline: 'Certified Wiring, Faults & Power Backup',
    subtitle:
      'Browse by electrical category to check fixed inspection fees or calculate per-point installation estimates before requesting a site visit.',
    itemNoun: 'Electrical Service',
    quoteActionLabel: 'Request Electrical Booking',
    subCategorySelectLabel: 'Choose electrical work',
    defaultUnitLabel: 'point',
    suggestedSubCategories: [
      'DB Boards & Fault Finding',
      'Plugs, Lights & Wiring',
      'Inverters & Change-Over',
      'COC & Compliance',
    ],
    quickQuantities: [1, 3, 6],
    headerBg: '#F1F5F9',
    headerBorder: '#CBD5E1',
    accentText: '#1E3A5F',
    accentBg: '#E2E8F0',
    accentBorder: '#CBD5E1',
    rowHoverBg: '#F8FAFC',
    starterItems: [
      {
        name: 'Additional wall plug or light point',
        subCategory: 'Plugs, Lights & Wiring',
        pricingMode: 'per_unit',
        unitPriceZar: 380,
        unitLabel: 'point',
        minQty: 1,
        maxQty: 25,
        priceRange: 'R380 / point',
      },
      {
        name: 'Electrical Compliance Certificate (COC)',
        subCategory: 'COC & Compliance',
        pricingMode: 'fixed',
        unitPriceZar: 1450,
        packSummary: 'Standard 3-bedroom house inspection',
        priceRange: 'R1,450 fixed',
      },
    ],
  },
  'Solar & Backup Power': {
    key: 'solar',
    kicker: 'Solar PV & Backup Systems',
    headline: 'Panels, Inverters & Battery Solutions',
    subtitle:
      'Compare fixed inverter packages or calculate per-panel cleaning and mounting estimates.',
    itemNoun: 'Solar Option',
    quoteActionLabel: 'Book Solar Assessment',
    subCategorySelectLabel: 'Choose solar category',
    defaultUnitLabel: 'panel',
    suggestedSubCategories: [
      'Inverter & Battery Installs',
      'Solar Panels',
      'Cleaning & Audits',
      'Change-Over & Surge Protection',
    ],
    quickQuantities: [4, 8, 12],
    headerBg: '#FEF9EC',
    headerBorder: '#F3DFAA',
    accentText: '#92400E',
    accentBg: '#FEF3C7',
    accentBorder: '#FDE68A',
    rowHoverBg: '#FFFDF5',
    starterItems: [
      {
        name: 'Solar panel deep wash & connection check',
        subCategory: 'Cleaning & Audits',
        pricingMode: 'per_unit',
        unitPriceZar: 75,
        unitLabel: 'panel',
        minQty: 4,
        maxQty: 40,
        priceRange: 'R75 / panel',
      },
    ],
  },
  Mechanics: {
    key: 'mechanics',
    kicker: 'Workshop Bay & Vehicle Care Menu',
    headline: 'Mechanical Servicing, Brakes & Diagnostics',
    subtitle:
      'Pick a workshop section below to check fixed diagnostic scans, servicing packages, or per-wheel/cylinder items.',
    itemNoun: 'Workshop Job',
    quoteActionLabel: 'Book Workshop Slot',
    subCategorySelectLabel: 'Choose workshop section',
    defaultUnitLabel: 'wheel',
    suggestedSubCategories: [
      'Servicing & Tune-Ups',
      'Brakes, Clutch & Suspension',
      'Diagnostics & Electrical',
      'Roadside & Call-Outs',
    ],
    quickQuantities: [1, 2, 4],
    headerBg: '#F3F4F6',
    headerBorder: '#D1D5DB',
    accentText: '#27272A',
    accentBg: '#E4E4E7',
    accentBorder: '#D4D4D8',
    rowHoverBg: '#FAFAFA',
    starterItems: [
      {
        name: 'OBD computer fault diagnostic scan',
        subCategory: 'Diagnostics & Electrical',
        pricingMode: 'fixed',
        unitPriceZar: 350,
        packSummary: 'Full scan + printed fault report',
        priceRange: 'R350 fixed',
      },
      {
        name: 'Wheel balance & puncture plug',
        subCategory: 'Brakes, Clutch & Suspension',
        pricingMode: 'per_unit',
        unitPriceZar: 140,
        unitLabel: 'wheel',
        minQty: 1,
        maxQty: 6,
        priceRange: 'R140 / wheel',
      },
    ],
  },
  'Auto Body & Tyres': {
    key: 'autobody',
    kicker: 'Bodywork, Dent & Tyre Menu',
    headline: 'Panel Beating, Spray & Tyre Services',
    subtitle: 'Select the area of repair or tyre service to estimate costs cleanly.',
    itemNoun: 'Auto Body Job',
    quoteActionLabel: 'Request Quote / Booking',
    subCategorySelectLabel: 'Choose auto section',
    defaultUnitLabel: 'tyre',
    suggestedSubCategories: ['Tyres & Alignment', 'Dent & Scratch Repair', 'Polishing & Detailing', 'Windscreens'],
    quickQuantities: [1, 2, 4],
    headerBg: '#F3F4F6',
    headerBorder: '#D1D5DB',
    accentText: '#27272A',
    accentBg: '#E4E4E7',
    accentBorder: '#D4D4D8',
    rowHoverBg: '#FAFAFA',
    starterItems: [],
  },
  'Beauty & Hair': {
    key: 'beauty',
    kicker: 'Salon Treatment & Styling Menu',
    headline: 'Hair, Nails, Braiding & Skincare',
    subtitle:
      'Browse treatment categories below. Fixed appointments or per-add-on treatments let you see your full session cost upfront.',
    itemNoun: 'Treatment',
    quoteActionLabel: 'Book Selected Treatments',
    subCategorySelectLabel: 'Choose treatment menu',
    defaultUnitLabel: 'hour',
    suggestedSubCategories: [
      'Haircuts & Styling',
      'Braids & Protective Styles',
      'Nails & Gelish',
      'Facials, Brows & Lashes',
      'Event & Bridal Packages',
    ],
    quickQuantities: [1, 2, 3],
    headerBg: '#FDF2F5',
    headerBorder: '#F3D0DC',
    accentText: '#9D174D',
    accentBg: '#FCE7F3',
    accentBorder: '#FBCFE8',
    rowHoverBg: '#FFF9FB',
    starterItems: [
      {
        name: 'Gelish overlay manicure',
        subCategory: 'Nails & Gelish',
        pricingMode: 'fixed',
        unitPriceZar: 220,
        packSummary: 'Single colour or French · 60 min',
        priceRange: 'R220 fixed',
      },
      {
        name: 'Nail art / chrome accent (per nail)',
        subCategory: 'Nails & Gelish',
        pricingMode: 'per_unit',
        unitPriceZar: 25,
        unitLabel: 'nail',
        minQty: 1,
        maxQty: 10,
        priceRange: 'R25 / nail',
      },
    ],
  },
  Tutoring: {
    key: 'tutoring',
    kicker: 'Curriculum & Tuition Rate Card',
    headline: 'Subjects, Grade Levels & Lesson Packages',
    subtitle:
      'Choose a subject group to compare per-hour 1-on-1 lessons (calculate multi-hour totals instantly) or fixed exam prep packs.',
    itemNoun: 'Lesson / Pack',
    quoteActionLabel: 'Book Selected Lessons',
    subCategorySelectLabel: 'Choose subject group',
    defaultUnitLabel: 'hour',
    suggestedSubCategories: [
      'Mathematics',
      'Physical Sciences',
      'Primary Foundation & Reading',
      'Languages & Exam Prep',
      'Group Study Packs',
    ],
    quickQuantities: [1, 4, 8],
    headerBg: '#EFF3F8',
    headerBorder: '#CBD8E8',
    accentText: '#1E40AF',
    accentBg: '#DBEAFE',
    accentBorder: '#BFDBFE',
    rowHoverBg: '#F7FAFD',
    starterItems: [
      {
        name: '1-on-1 High School Maths tuition',
        subCategory: 'Mathematics',
        pricingMode: 'per_unit',
        unitPriceZar: 200,
        unitLabel: 'hour',
        minQty: 1,
        maxQty: 20,
        priceRange: 'R200 / hour',
      },
    ],
  },
  Cleaning: {
    key: 'cleaning',
    kicker: 'Home & Upholstery Cleaning Menu',
    headline: 'Spotless Rooms, Carpets & Deep Cleans',
    subtitle:
      'Pick a cleaning category to see fixed home packages or calculate per-room / per-seat steam cleaning estimates immediately.',
    itemNoun: 'Cleaning Service',
    quoteActionLabel: 'Book Selected Clean',
    subCategorySelectLabel: 'Choose cleaning area',
    defaultUnitLabel: 'room',
    suggestedSubCategories: [
      'Standard House Cleaning',
      'Deep & Move-Out Cleans',
      'Carpets & Mattresses',
      'Couches & Upholstery',
      'Windows & Offices',
    ],
    quickQuantities: [1, 3, 5],
    headerBg: '#EDF6F5',
    headerBorder: '#BEE3DF',
    accentText: '#115E59',
    accentBg: '#CCFBF1',
    accentBorder: '#99F6E4',
    rowHoverBg: '#F4FBFB',
    starterItems: [
      {
        name: 'Bedroom carpet hot-water extraction',
        subCategory: 'Carpets & Mattresses',
        pricingMode: 'per_unit',
        unitPriceZar: 250,
        unitLabel: 'room',
        minQty: 1,
        maxQty: 10,
        priceRange: 'R250 / room',
      },
    ],
  },
  Photography: {
    key: 'photography',
    kicker: 'Studio & Outdoor Shoot Packages',
    headline: 'Portraits, Events & Print Add-Ons',
    subtitle:
      'Select a photography category to view fixed session packages or calculate extra hourly coverage and prints.',
    itemNoun: 'Shoot / Add-on',
    quoteActionLabel: 'Book Shoot Package',
    subCategorySelectLabel: 'Choose shoot style',
    defaultUnitLabel: 'hour',
    suggestedSubCategories: [
      'Family & Portraits',
      'Matric Farewells & Couples',
      'Events & Weddings',
      'ID, Passport & Prints',
    ],
    quickQuantities: [1, 2, 4],
    headerBg: '#F4F2EE',
    headerBorder: '#DDD8CE',
    accentText: '#3F4E4F',
    accentBg: '#E7E4DC',
    accentBorder: '#D5CFC4',
    rowHoverBg: '#FAF9F6',
    starterItems: [],
  },
  'Accounting & Tax': {
    key: 'tax',
    kicker: 'Accounting, SARS & CIPC Fee Schedule',
    headline: 'Clear Fixed Fees & Monthly Retainers',
    subtitle: 'Browse tax, bookkeeping, and compliance services with transparent pricing.',
    itemNoun: 'Service',
    quoteActionLabel: 'Request Consultation',
    subCategorySelectLabel: 'Choose accounting area',
    defaultUnitLabel: 'return',
    suggestedSubCategories: [
      'Personal SARS eFiling',
      'Business Books & VAT',
      'CIPC & Registrations',
      'Payroll & Payslips',
    ],
    quickQuantities: [1, 3, 6],
    headerBg: '#EEF2F6',
    headerBorder: '#CBD5E1',
    accentText: '#1F3A52',
    accentBg: '#E2E8F0',
    accentBorder: '#CBD5E1',
    rowHoverBg: '#F7F9FB',
    starterItems: [],
  },
  Gardening: {
    key: 'gardening',
    kicker: 'Garden, Trees & Irrigation Menu',
    headline: 'Outdoor Maintenance & Water-Wise Care',
    subtitle:
      'Pick a garden category to check fixed yard cleanups or estimate per-tree / per-sprinkler-zone rates.',
    itemNoun: 'Garden Job',
    quoteActionLabel: 'Book Garden Team',
    subCategorySelectLabel: 'Choose garden section',
    defaultUnitLabel: 'tree',
    suggestedSubCategories: [
      'Lawn Mowing & Edges',
      'Tree Pruning & Refuse',
      'Irrigation & Sprinklers',
      'Karoo Landscaping',
    ],
    quickQuantities: [1, 2, 4],
    headerBg: '#EEF5EF',
    headerBorder: '#C5DFC9',
    accentText: '#1B5E3F',
    accentBg: '#DCFCE7',
    accentBorder: '#BBF7D0',
    rowHoverBg: '#F6FBF7',
    starterItems: [],
  },
};

const KEYWORD_FALLBACK_RULES: Array<{
  match: string[];
  subCategories: string[];
  kicker: string;
  headline: string;
  defaultUnitLabel: string;
  headerBg: string;
  headerBorder: string;
  accentText: string;
}> = [
  {
    match: ['weld', 'steel', 'gate', 'fence'],
    subCategories: ['Sliding & Swing Gates', 'Burglar Bars & Security', 'Palisade Fencing', 'Custom Steelwork'],
    kicker: 'Steelwork & Fabrication Schedule',
    headline: 'Custom Gates, Fencing & Structural Welds',
    defaultUnitLabel: 'metre',
    headerBg: '#F3F4F6',
    headerBorder: '#D1D5DB',
    accentText: '#27272A',
  },
  {
    match: ['build', 'renovat', 'paint', 'roof', 'gutter', 'carpent', 'joiner'],
    subCategories: ['Repairs & Call-Outs', 'Installations', 'Per-m² Finishes', 'Full Projects'],
    kicker: 'Building & Craft Rate Menu',
    headline: 'Renovations, Finishes & Property Upkeep',
    defaultUnitLabel: 'm²',
    headerBg: '#F7F4EE',
    headerBorder: '#E5DDD0',
    accentText: '#7C2D12',
  },
  {
    match: ['aircon', 'refrig', 'appliance'],
    subCategories: ['Diagnostics & Call-Outs', 'Regas & Servicing', 'New Installations', 'Parts & Repairs'],
    kicker: 'Appliance & Cooling Service Menu',
    headline: 'Repairs, Regassing & Installations',
    defaultUnitLabel: 'unit',
    headerBg: '#EFF6FA',
    headerBorder: '#BAE6FD',
    accentText: '#0369A1',
  },
  {
    match: ['security', 'cctv', 'it,', 'phone', 'wi-fi', 'comput'],
    subCategories: ['Cameras & Alarms', 'Gate Motors & Remotes', 'Wi-Fi, PC & Phone Repairs', 'Call-Outs'],
    kicker: 'Tech, Security & Connectivity Menu',
    headline: 'Installations, Troubleshooting & Upgrades',
    defaultUnitLabel: 'camera',
    headerBg: '#EEF2F6',
    headerBorder: '#CBD5E1',
    accentText: '#1E3A5F',
  },
  {
    match: ['transport', 'remov', 'courier'],
    subCategories: ['In-Town Loads', 'Regional Trips', 'Furniture & Packing', 'Courier Drops'],
    kicker: 'Transport & Removals Schedule',
    headline: 'Local Deliveries, Moves & Trips',
    defaultUnitLabel: 'load',
    headerBg: '#FEF9EC',
    headerBorder: '#FDE68A',
    accentText: '#92400E',
  },
  {
    match: ['pest', 'tailor', 'alter', 'print', 'sign'],
    subCategories: ['Standard Services', 'Custom Orders', 'Bulk / Per-Item', 'Call-Outs'],
    kicker: 'Specialist Craft & Service Menu',
    headline: 'Clear Itemised Services & Estimates',
    defaultUnitLabel: 'item',
    headerBg: '#F6F4EF',
    headerBorder: '#E2DDD3',
    accentText: '#1B5E3F',
  },
  {
    match: ['health', 'fitness', 'wellness', 'child', 'elder', 'pet', 'event', 'decor', 'sound', 'legal'],
    subCategories: ['Consultations & Sessions', 'Day / Event Hire', 'Care Packages', 'Custom Quotes'],
    kicker: 'Care, Events & Advisory Menu',
    headline: 'Personalised Sessions & Packages',
    defaultUnitLabel: 'session',
    headerBg: '#F4F3F8',
    headerBorder: '#DDD9EC',
    accentText: '#4338CA',
  },
];

export function getCategoryExperience(category: string): CategoryExperience {
  if (CATEGORY_EXPERIENCES[category]) {
    return CATEGORY_EXPERIENCES[category];
  }
  const lower = (category || '').toLowerCase();
  for (const rule of KEYWORD_FALLBACK_RULES) {
    if (rule.match.some((kw) => lower.includes(kw))) {
      return {
        key: lower.replace(/[^a-z0-9]+/g, '-') || 'general',
        kicker: rule.kicker,
        headline: rule.headline,
        subtitle:
          'Browse services by category below. Per-unit items calculate an instant estimate when you adjust quantities; fixed listings show preset bundle pricing.',
        itemNoun: 'Service',
        quoteActionLabel: 'Book Selected Services',
        subCategorySelectLabel: 'Choose category',
        defaultUnitLabel: rule.defaultUnitLabel,
        suggestedSubCategories: rule.subCategories,
        quickQuantities: [1, 2, 5],
        headerBg: rule.headerBg,
        headerBorder: rule.headerBorder,
        accentText: rule.accentText,
        accentBg: '#FFFFFF',
        accentBorder: rule.headerBorder,
        rowHoverBg: '#FAF9F6',
        starterItems: [],
      };
    }
  }

  return {
    key: 'general',
    kicker: `${category || 'Local Business'} Service Menu`,
    headline: 'What We Offer & Pricing',
    subtitle:
      'Browse our service categories below. Choose quantities on per-unit items for an instant estimate, or select fixed-price packages directly.',
    itemNoun: 'Service',
    quoteActionLabel: 'Book Selected Services',
    subCategorySelectLabel: 'Choose category',
    defaultUnitLabel: 'item',
    suggestedSubCategories: [
      'Core Services',
      'Custom Packages',
      'Call-Outs & Inspections',
      'Quotes on Request',
    ],
    quickQuantities: [1, 2, 4],
    headerBg: '#FAF9F6',
    headerBorder: '#E5E3DC',
    accentText: '#1B5E3F',
    accentBg: '#EEF5F0',
    accentBorder: '#C6DFCD',
    rowHoverBg: '#F6F5F0',
    starterItems: [],
  };
}

export function inferServiceSubCategory(item: ServiceItem, category: string): string {
  if (item.subCategory && item.subCategory.trim()) {
    return item.subCategory.trim();
  }
  const lowerName = item.name.toLowerCase();
  const catLower = category.toLowerCase();

  if (catLower.includes('bak') || catLower.includes('cater')) {
    if (lowerName.includes('cupcake')) return 'Cupcakes';
    if (lowerName.includes('muffin')) return 'Muffins';
    if (lowerName.includes('bread') || lowerName.includes('loaf') || lowerName.includes('roosterkoek')) return 'Bread';
    if (lowerName.includes('cake')) return 'Cakes';
    if (lowerName.includes('koeksister') || lowerName.includes('melktert') || lowerName.includes('tart')) return 'Koeksisters & Tarts';
    return 'Platters & Catering';
  }
  if (catLower.includes('plumb')) {
    if (lowerName.includes('geyser') || lowerName.includes('element') || lowerName.includes('thermostat')) return 'Geysers & Hot Water';
    if (lowerName.includes('drain') || lowerName.includes('block')) return 'Drains & Blockages';
    if (lowerName.includes('jojo') || lowerName.includes('tank') || lowerName.includes('pump')) return 'Tanks & Booster Pumps';
    if (lowerName.includes('tap') || lowerName.includes('toilet') || lowerName.includes('shower') || lowerName.includes('basin')) return 'Bathroom & Kitchen Fitments';
    return 'Leaks & Pipes';
  }
  if (catLower.includes('electr')) {
    if (lowerName.includes('coc') || lowerName.includes('compliance')) return 'COC & Compliance';
    if (lowerName.includes('inverter') || lowerName.includes('solar') || lowerName.includes('generator')) return 'Inverters & Change-Over';
    if (lowerName.includes('db') || lowerName.includes('fault') || lowerName.includes('trip')) return 'DB Boards & Fault Finding';
    return 'Plugs, Lights & Wiring';
  }
  if (catLower.includes('mech')) {
    if (lowerName.includes('brake') || lowerName.includes('clutch') || lowerName.includes('shock') || lowerName.includes('tyre') || lowerName.includes('puncture')) return 'Brakes, Clutch & Suspension';
    if (lowerName.includes('scan') || lowerName.includes('diagnostic') || lowerName.includes('starter') || lowerName.includes('alternator')) return 'Diagnostics & Electrical';
    if (lowerName.includes('roadside') || lowerName.includes('call-out')) return 'Roadside & Call-Outs';
    return 'Servicing & Tune-Ups';
  }
  if (catLower.includes('beauty') || catLower.includes('hair')) {
    if (lowerName.includes('braid') || lowerName.includes('cornrow')) return 'Braids & Protective Styles';
    if (lowerName.includes('gel') || lowerName.includes('manicure') || lowerName.includes('nail')) return 'Nails & Gelish';
    if (lowerName.includes('facial') || lowerName.includes('brow') || lowerName.includes('lash')) return 'Facials, Brows & Lashes';
    if (lowerName.includes('matric') || lowerName.includes('wedding') || lowerName.includes('makeup')) return 'Event & Bridal Packages';
    return 'Haircuts & Styling';
  }
  if (catLower.includes('tutor')) {
    if (lowerName.includes('science') || lowerName.includes('physics')) return 'Physical Sciences';
    if (lowerName.includes('primary') || lowerName.includes('reading') || lowerName.includes('phonics')) return 'Primary Foundation & Reading';
    if (lowerName.includes('group')) return 'Group Study Packs';
    return 'Mathematics';
  }
  if (catLower.includes('clean')) {
    if (lowerName.includes('couch') || lowerName.includes('upholster')) return 'Couches & Upholstery';
    if (lowerName.includes('carpet') || lowerName.includes('mattress')) return 'Carpets & Mattresses';
    if (lowerName.includes('deep') || lowerName.includes('move-in')) return 'Deep & Move-Out Cleans';
    if (lowerName.includes('office') || lowerName.includes('window')) return 'Windows & Offices';
    return 'Standard House Cleaning';
  }
  if (catLower.includes('garden')) {
    if (lowerName.includes('tree') || lowerName.includes('prun')) return 'Tree Pruning & Refuse';
    if (lowerName.includes('irrigat') || lowerName.includes('sprinkler')) return 'Irrigation & Sprinklers';
    return 'Lawn Mowing & Edges';
  }
  if (catLower.includes('photo')) {
    if (lowerName.includes('event') || lowerName.includes('wedding') || lowerName.includes('church')) return 'Events & Weddings';
    if (lowerName.includes('id') || lowerName.includes('passport')) return 'ID, Passport & Prints';
    return 'Family & Portraits';
  }
  if (catLower.includes('tax') || catLower.includes('account')) {
    if (lowerName.includes('cipc')) return 'CIPC & Registrations';
    if (lowerName.includes('book') || lowerName.includes('vat')) return 'Business Books & VAT';
    return 'Personal SARS eFiling';
  }
  return getCategoryExperience(category).suggestedSubCategories[0] || 'Core Services';
}

export function inferPhotoSubCategory(photo: PortfolioPhoto, category: string): string {
  if (photo.subCategory && photo.subCategory.trim()) {
    return photo.subCategory.trim();
  }
  const fakeService: ServiceItem = { id: photo.id, name: photo.caption, priceRange: '' };
  return inferServiceSubCategory(fakeService, category);
}

/**
 * Live-normalizes price text typed by business owners so South African Rand
 * prices always start cleanly with "R " and duplicate prefixes like "RR 150"
 * or "r r150" collapse to a single "R 150".
 */
export function normalizeZarPriceInput(raw: string): string {
  const cleanedDupes = raw.replace(/\b[rR]\s*[rR]+(?=\s*\d)/g, 'R ');
  const trimmedStart = cleanedDupes.replace(/^\s+/, '');
  if (!trimmedStart) return '';

  // Collapse leading duplicate R prefixes (e.g. "RR150", "R r 150", "r150")
  if (/^[rR]+[\s]*\d/.test(trimmedStart)) {
    return trimmedStart.replace(/^[rR]+\s*/, 'R ');
  }
  if (/^\d/.test(trimmedStart)) {
    return `R ${trimmedStart}`;
  }
  if (/^[rR]{2,}\b/.test(trimmedStart)) {
    return trimmedStart.replace(/^[rR]+\s*/, 'R ');
  }
  return cleanedDupes;
}

/**
 * Formats a final display price or typed price line so currency is always R
 * without double R prefixes.
 */
export function ensureZarCurrencyText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Replace repeated R prefixes before numbers (e.g., RR 150 or R R150 -> R 150)
  let out = trimmed.replace(/\b[rR]+(?:\s+[rR]+)*\s*(\d)/g, 'R $1');
  // Prefix standalone numbers that represent prices (avoiding dimensions/times/units like 20cm, 12:00, 6 pack)
  out = out.replace(
    /(^|[\s\-–—(/])(\d[\d,\s]*(?:\.\d{1,2})?)(?!\s*(?:cm\b|mm\b|kg\b|ml\b|hrs?\b|hours?\b|mins?\b|minutes?\b|days?\b|weeks?\b|months?\b|pack\b|pcs?\b|x\b|:))/gi,
    (match, prefix: string, num: string, offset: number, full: string) => {
      const before = full.slice(0, offset + prefix.length);
      if (/[rR]\s*$/.test(before)) {
        return match;
      }
      return `${prefix}R ${num.trim()}`;
    }
  );
  return out.replace(/\b[rR]\s+[rR]\s*/g, 'R ').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Formats multi-line typed open price lists cleanly:
 * collapses duplicate "RR", keeps quantities like "Box of 6 cupcakes" untouched,
 * and ensures price amounts start with "R ".
 */
export function ensureTypedPriceListCurrency(raw: string): string {
  return raw
    .split('\n')
    .map((rawLine) => {
      const line = rawLine.trimEnd();
      if (!line.trim()) return line;
      let out = line.replace(/\b[rR]+(?:\s+[rR]+)*\s*(\d)/g, 'R $1');
      // Add R before standalone price-only lines (e.g. "150" or "150 - 300")
      if (/^\s*(?:•|-|\*)?\s*\d[\d,\s]*(?:[-–—]\s*\d[\d,\s]*)?\s*$/.test(out)) {
        out = out.replace(
          /(\d[\d,\s]*)(?!\s*(?:cm\b|mm\b|kg\b|ml\b|hrs?\b|hours?\b|mins?\b|x\b))/gi,
          (m, _g, off, str) => (/R\s*$/i.test(str.slice(0, off)) ? m : `R ${m.trim()}`)
        );
      } else {
        // Add R after explicit price separators (: = - – — @ or "from ") when not a quantity/unit
        out = out.replace(
          /((?::|=|@|[-–—]|\bfrom)\s+)(\d[\d,\s]*(?:\.\d{1,2})?)(?!\s*(?:cm\b|mm\b|kg\b|ml\b|hrs?\b|hours?\b|mins?\b|minutes?\b|days?\b|weeks?\b|months?\b|pack\b|pcs?\b|cupcakes?\b|muffins?\b|layers?\b|boxes?\b|people\b|guests?\b|x\b|:))/gi,
          (match, sep: string, num: string, off: number, full: string) => {
            if (/R\s*$/i.test(full.slice(0, off + sep.length))) return match;
            return `${sep}R ${num.trim()}`;
          }
        );
      }
      return out.replace(/\b[rR]\s+[rR]\s*/g, 'R ');
    })
    .join('\n');
}

export function formatServicePriceDisplay(item: ServiceItem): string {
  if (item.pricingMode === 'per_unit' && typeof item.unitPriceZar === 'number' && item.unitPriceZar > 0) {
    const unit = (item.unitLabel || 'unit').trim();
    return `R ${item.unitPriceZar.toLocaleString('en-ZA')} / ${unit}`;
  }
  if (item.priceRange && item.priceRange.trim().length > 0) {
    return ensureZarCurrencyText(item.priceRange);
  }
  if (typeof item.unitPriceZar === 'number' && item.unitPriceZar > 0) {
    return `R ${item.unitPriceZar.toLocaleString('en-ZA')} fixed`;
  }
  return 'Quote on request';
}

export function formatZarAmount(amount: number): string {
  return `R ${Math.round(amount).toLocaleString('en-ZA')}`;
}

