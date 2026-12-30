import type { ProviderProfile } from '../types';

export interface ContentModerationResult {
  allowed: boolean;
  reason?: string;
  matchedCategory?: string;
  matchedTerm?: string;
  matchedField?: string;
}

interface ProhibitedRuleGroup {
  category: string;
  explanation: string;
  /** Whole-word or phrase patterns matched case-insensitively */
  patterns: RegExp[];
}

const PROHIBITED_GROUPS: ProhibitedRuleGroup[] = [
  {
    category: 'Vulgar, Profane & Abusive Language (English / Afrikaans / isiZulu / isiXhosa / Setswana)',
    explanation:
      'Vulgar language, profanity, slurs, and abusive expressions in any language (English, Afrikaans, isiZulu, isiXhosa, or Setswana) are strictly prohibited on 8420 Pages.',
    patterns: [
      // English profanity & slurs (word-bounded to avoid false positives)
      /\b(fuck|fucking|fucker|fucked|fucks|motherfucker|mf)\b/i,
      /\b(shit|shitty|bullshit|shitting)\b/i,
      /\b(bitch|bitches|bitching)\b/i,
      /\b(asshole|arsehole|dumbass|jackass)\b/i,
      /\b(bastard|bastards|cunt|cunts|dickhead|cocksucker|wanker|twat|bollocks|prick|slut|sluts|whore|whores)\b/i,
      /\b(nigger|nigga|faggot)\b/i,

      // Afrikaans vulgarities & slurs
      /\b(poes|poesklap|jou\s+ma\s+se|fok|fokof|fokken|gefok|befok)\b/i,
      /\b(naai|naaier|naaiery|genaai|doos|kak|kakhuis|kont|piel|hoer|hoere|teef|moffie|kaffer|kaffir|drol|bliksem|voetsek)\b/i,

      // isiZulu vulgarities & profanity
      /\b(msunu|umsunu|msunukanyoko|unyoko|kanyoko|umthondo|ingquza|ngquza|igolo|isifebe|izifebe|ufebe|umfebe|bhebha|ukubhebha|amasende|isende|indunu|ndunu|mbunu)\b/i,

      // isiXhosa vulgarities & profanity
      /\b(msunu|umsunu|unyoko|nyoko|kanyoko|ipipi|ikuku|igolo|umthondo|ingquza|isifebe|ufebe|umfebe|amasende|isende|indunu|impundu\s+zenyoko|amasimba|isimba|ikaka|ukunya)\b/i,

      // Setswana vulgarities & profanity
      /\b(masepa|marete|lerete|nnyo|nnywana|nywana|nyo\s+ya\s+mmao|sebono|ntoto|seaka|diaka|mosono|mosunu|go\s+nyoba|nyoba)\b/i,
    ],
  },
  {
    category: 'Illegal Drugs & Controlled Substances',
    explanation:
      'Illegal drugs, narcotics, cannabis/dagga sales, edibles, and drug paraphernalia are strictly prohibited on 8420 Pages.',
    patterns: [
      /\bdagga\b/i,
      /\bmarijuana\b/i,
      /\bcannabis\b/i,
      /\bganja\b/i,
      /\bkush\b/i,
      /\bskunk\b/i,
      /\bthc\b/i,
      /\bweed\s*(for\s*sale|edibles|delivery|plug|dealer|grams?|oz|ounce|bankie|zoll)\b/i,
      /\b(buy|sell|selling|smoke|smoking)\s+weed\b/i,
      /\bmagic\s*mushrooms?\b/i,
      /\bpsilocybin\b/i,
      /\bshrooms\b/i,
      /\bcocaine\b/i,
      /\bcrack\s*cocaine\b/i,
      /\bcrystal\s*meth\b/i,
      /\bmethamphetamine\b/i,
      /\btik\b/i,
      /\bnyaope\b/i,
      /\bwhoonga\b/i,
      /\bmandrax\b/i,
      /\bbuttons\b(?=.*\b(smoke|drug|mandrax|tik)\b)/i,
      /\bheroin\b/i,
      /\becstasy\b/i,
      /\bmdma\b/i,
      /\blsd\b/i,
      /\bketamine\b/i,
      /\bfentanyl\b/i,
      /\bamphetamine\b/i,
      /\bsteroids?\b/i,
      /\bcodeine\s*syrup\b/i,
      /\bbong\b/i,
      /\bcrack\s*pipe\b/i,
      /\bdrug\s*(dealer|delivery|plug)\b/i,
    ],
  },
  {
    category: 'Prostitution, Escorting & Adult Services',
    explanation:
      'Prostitution, escorting, sexually explicit services, and adult solicitation are strictly prohibited on 8420 Pages.',
    patterns: [
      /\bprostitut(e|es|ion)\b/i,
      /\bescort(s|ing)?\b/i,
      /\bcall\s*girl(s)?\b/i,
      /\bsex\s*work(er|ers)?\b/i,
      /\bsexual\s*(services?|favours?|favors?)\b/i,
      /\bhappy\s*ending\b/i,
      /\berotic\s*(massage|services?|dance)\b/i,
      /\bsensual\s*massage\b/i,
      /\bnuru\s*massage\b/i,
      /\bfull\s*service\s*(massage|lady|girl|companionship)\b/i,
      /\bbrothel\b/i,
      /\bpimp(ing)?\b/i,
      /\bsugar\s*(baby|daddy|mommy|mummy)\b/i,
      /\bonlyfans\b/i,
      /\bporn(ography|ographic)?\b/i,
      /\bstrip(per|tease)\b/i,
      /\bincall\b/i,
      /\boutcall\b(?=.*\b(massage|girl|lady|companion|hour)\b)/i,
    ],
  },
  {
    category: 'Weapons, Firearms & Explosives',
    explanation:
      'Firearms, ammunition, illegal weapons, and explosives cannot be advertised or sold on 8420 Pages.',
    patterns: [
      /\bfirearm(s)?\b/i,
      /\bhandgun(s)?\b/i,
      /\bpistol(s)?\b/i,
      /\brevolver(s)?\b/i,
      /\bshotgun(s)?\b/i,
      /\bassault\s*rifle\b/i,
      /\bak[\s-]?47\b/i,
      /\bammunition\b/i,
      /\bammo\b/i,
      /\bbullets?\b/i,
      /\bgun\s*(for\s*sale|smith|dealer|without\s*licen[cs]e)\b/i,
      /\bunlicen[cs]ed\s*gun\b/i,
      /\bbrass\s*knuckles?\b/i,
      /\bexplosive(s)?\b/i,
      /\bdynamite\b/i,
      /\bdetonator(s)?\b/i,
      /\bgrenade(s)?\b/i,
    ],
  },
  {
    category: 'Stolen Goods, Counterfeits, Fraud & Illegal Items',
    explanation:
      'Stolen property, fake documents, counterfeit goods, financial scams, and protected wildlife products are strictly prohibited.',
    patterns: [
      /\bstolen\s*(goods|phone|laptop|car|bakkie|copper|cable|tools|property)\b/i,
      /\bfake\s*(id|passport|driver'?s?\s*licen[cs]e|certificate|matric|diploma|money|notes)\b/i,
      /\bcounterfeit\b/i,
      /\bcard\s*(cloning|skimming|skimmer)\b/i,
      /\bmoney\s*laundering\b/i,
      /\bponzi\b/i,
      /\bdouble\s*your\s*money\b/i,
      /\brhino\s*horn\b/i,
      /\belephant\s*ivory\b/i,
      /\bpoach(ed|ing)\b/i,
      /\bhuman\s*trafficking\b/i,
      /\bchild\s*(abuse|exploitation)\b/i,
    ],
  },
];

const FIELD_DISPLAY_NAMES: Record<string, string> = {
  businessName: 'Business Name',
  ownerName: 'Owner Full Name',
  category: 'Service Category',
  description: 'Business Description',
  serviceArea: 'Service Area',
  qualifications: 'Qualifications',
  specialOccasions: 'Special Occasions / Notices',
  publicHolidayPolicy: 'Public Holiday Note',
  workPhotos: 'Work Gallery Photos',
  websiteUrl: 'Website / Page Link',
  services: 'Services & Pricing',
  typedPriceList: 'Typed Price List',
  profileSections: 'Profile Sections',
  title: 'Listing Title',
  sellerName: 'Seller Name',
  search: 'Search Query',
  searchQuery: 'Search Query',
  details: 'Details',
};

function buildSanitizedScanText(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkProhibitedContent(
  fields: Array<{ label: string; text: string }>,
  customBlockedTerms: string[] = []
): ContentModerationResult {
  for (const field of fields) {
    const cleanText = buildSanitizedScanText(field.text || '');
    if (!cleanText) continue;
    const prettyField = FIELD_DISPLAY_NAMES[field.label] || field.label;

    for (const group of PROHIBITED_GROUPS) {
      for (const pattern of group.patterns) {
        const match = cleanText.match(pattern);
        if (match) {
          return {
            allowed: false,
            matchedCategory: group.category,
            matchedTerm: match[0],
            matchedField: prettyField,
            reason: `Blocked in "${prettyField}" (${group.category}): ${group.explanation}`,
          };
        }
      }
    }

    for (const rawTerm of customBlockedTerms) {
      const clean = rawTerm.trim().toLowerCase();
      if (clean.length < 2) continue;
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const customRegex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (customRegex.test(cleanText)) {
        return {
          allowed: false,
          matchedCategory: 'Restricted Keyword',
          matchedTerm: rawTerm.trim(),
          matchedField: prettyField,
          reason: `Blocked in "${prettyField}": The term "${rawTerm.trim()}" is restricted on 8420 Pages.`,
        };
      }
    }
  }

  return { allowed: true };
}

export interface AutoApprovalEvaluation {
  eligible: boolean;
  reasons: string[];
  checksPassed: string[];
}

/**
 * Evaluates whether a business listing is safe and complete enough for
 * automated approval when the Website Owner enables Auto-Approval.
 * Strictly verifies:
 * 1. Zero vulgar/profane/abusive language in any supported language.
 * 2. Zero illegal goods, adult solicitation, weapons, drugs, or scams.
 * 3. Legitimate business basics and priced/offered services are present.
 */
export function evaluateAutoApprovalEligibility(
  provider: Partial<ProviderProfile>
): AutoApprovalEvaluation {
  const reasons: string[] = [];
  const checksPassed: string[] = [];

  const qualsText = (provider.qualificationsList || [])
    .map((q) => `${q.name || ''} ${q.level || ''} ${q.institution || ''} ${q.attachment?.name || ''}`)
    .join(' ');
  const occasionsText = (provider.specialOccasions || [])
    .map((o) => `${o.title || ''} ${o.note || ''}`)
    .join(' ');
  const holidayText = provider.publicHolidayPolicy?.note || '';
  const photosText = (provider.workPhotos || [])
    .map((p) => `${p.caption || ''} ${p.subCategory || ''}`)
    .join(' ');
  const sectionText = (provider.profileSections || [])
    .map(
      (s) =>
        `${s.title || ''} ${s.content || ''} ${(s.entries || [])
          .map((e) => `${e.heading} ${e.detail || ''} ${e.badge || ''}`)
          .join(' ')}`
    )
    .join(' ');

  const mod = checkProhibitedContent([
    { label: 'businessName', text: provider.businessName || '' },
    { label: 'ownerName', text: provider.ownerName || '' },
    { label: 'category', text: provider.category || '' },
    { label: 'description', text: provider.description || '' },
    { label: 'serviceArea', text: provider.serviceArea || '' },
    { label: 'qualifications', text: `${provider.qualifications || ''} ${qualsText}` },
    { label: 'specialOccasions', text: `${occasionsText} ${holidayText}` },
    { label: 'workPhotos', text: photosText },
    { label: 'typedPriceList', text: provider.typedPriceList || '' },
    { label: 'profileSections', text: sectionText },
    { label: 'websiteUrl', text: provider.websiteUrl || '' },
    {
      label: 'services',
      text: (provider.services || [])
        .map(
          (s) =>
            `${s.name || ''} ${s.subCategory || ''} ${s.description || ''} ${s.servesLabel || ''} ${s.allergens || ''} ${s.dietaryNotes || ''}`
        )
        .join(' '),
    },
  ]);

  if (!mod.allowed) {
    reasons.push(
      mod.reason ||
        'Blocked by automated Restriction Mode (vulgar language or illegal products/services detected).'
    );
  } else {
    checksPassed.push('No vulgar language detected (EN / AF / ZU / XH / TN)');
    checksPassed.push('All advertised products & services pass legality check');
  }

  const businessName = (provider.businessName || '').trim();
  const ownerName = (provider.ownerName || '').trim();
  const category = (provider.category || '').trim();
  const description = (provider.description || '').trim();
  const serviceArea = (provider.serviceArea || '').trim();
  const hasServices =
    (Array.isArray(provider.services) && provider.services.length > 0) ||
    (provider.typedPriceList || '').trim().length >= 5 ||
    (Array.isArray(provider.priceListAttachments) && provider.priceListAttachments.length > 0);

  if (businessName.length < 2) {
    reasons.push('Business name must be at least 2 characters.');
  }
  if (ownerName.length < 2) {
    reasons.push('Owner full name is missing.');
  }
  if (category.length < 2) {
    reasons.push('Service category is missing.');
  }
  if (description.length < 15) {
    reasons.push('Description is too brief for automated verification (15+ characters required).');
  }
  if (serviceArea.length < 3) {
    reasons.push('Service area is required.');
  }
  if (!hasServices) {
    reasons.push('At least one offered service, typed price list, or menu file is required.');
  }

  if (reasons.length === 0) {
    checksPassed.push('Business basics, description & service offering verified');
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    checksPassed,
  };
}

