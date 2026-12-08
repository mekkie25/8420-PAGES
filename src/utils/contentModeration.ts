export interface ContentModerationResult {
  allowed: boolean;
  reason?: string;
  matchedCategory?: string;
  matchedTerm?: string;
}

interface ProhibitedRuleGroup {
  category: string;
  explanation: string;
  /** Whole-word or phrase patterns matched case-insensitively */
  patterns: RegExp[];
}

const PROHIBITED_GROUPS: ProhibitedRuleGroup[] = [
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

function buildSanitizedScanText(raw: string): string {
  // Collapse spaced/obfuscated characters slightly while preserving word boundaries
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkProhibitedContent(
  fields: Array<{ label: string; text: string }>,
  customBlockedTerms: string[] = []
): ContentModerationResult {
  const combined = fields
    .map((f) => buildSanitizedScanText(f.text || ''))
    .filter(Boolean)
    .join(' \n ');

  if (!combined) {
    return { allowed: true };
  }

  for (const group of PROHIBITED_GROUPS) {
    for (const pattern of group.patterns) {
      const match = combined.match(pattern);
      if (match) {
        return {
          allowed: false,
          matchedCategory: group.category,
          matchedTerm: match[0],
          reason: `Blocked by Restriction Mode (${group.category}): ${group.explanation}`,
        };
      }
    }
  }

  for (const rawTerm of customBlockedTerms) {
    const clean = rawTerm.trim().toLowerCase();
    if (clean.length < 2) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const customRegex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (customRegex.test(combined)) {
      return {
        allowed: false,
        matchedCategory: 'Restricted Keyword',
        matchedTerm: rawTerm.trim(),
        reason: `Blocked by Restriction Mode: The term "${rawTerm.trim()}" is restricted on 8420 Pages.`,
      };
    }
  }

  return { allowed: true };
}
