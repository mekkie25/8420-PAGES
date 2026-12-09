import {
  AttachmentDoc,
  ProfileSectionConfig,
  ProfileSectionEntry,
  ProfileSectionKind,
  ProviderProfile,
  Review,
} from '../types';

export interface ReadyMadeSectionMeta {
  kind: Exclude<ProfileSectionKind, 'custom'>;
  defaultTitle: string;
  shortHint: string;
  supportsEntries: boolean;
  entryHeadingLabel: string;
  entryHeadingPlaceholder: string;
  entryBadgeLabel?: string;
  entryBadgePlaceholder?: string;
  entryDetailLabel: string;
  entryDetailPlaceholder: string;
  contentLabel: string;
  contentPlaceholder: string;
}

export interface CustomSectionTemplate {
  id: string;
  title: string;
  shortHint: string;
  entryHeadingLabel: string;
  entryHeadingPlaceholder: string;
  entryBadgeLabel?: string;
  entryBadgePlaceholder?: string;
  entryDetailPlaceholder: string;
  contentPlaceholder: string;
}

export const READY_MADE_SECTION_OPTIONS: ReadyMadeSectionMeta[] = [
  {
    kind: 'services',
    defaultTitle: 'Services',
    shortHint: 'Service list, sub-categories, and quote options',
    supportsEntries: true,
    entryHeadingLabel: 'Extra service highlight',
    entryHeadingPlaceholder: 'e.g. 24-Hour Emergency Callouts',
    entryBadgeLabel: 'Rate / tag',
    entryBadgePlaceholder: 'e.g. From R350',
    entryDetailLabel: 'Details (optional)',
    entryDetailPlaceholder: 'What is included or callout terms...',
    contentLabel: 'Services overview note (optional)',
    contentPlaceholder: 'Introduce your services or mention callout policies...',
  },
  {
    kind: 'products',
    defaultTitle: 'Products',
    shortHint: 'Goods, baked items, parts, or packages you sell',
    supportsEntries: true,
    entryHeadingLabel: 'Product name',
    entryHeadingPlaceholder: 'e.g. Fresh Sourdough Loaf',
    entryBadgeLabel: 'Price',
    entryBadgePlaceholder: 'e.g. R65',
    entryDetailLabel: 'Description (optional)',
    entryDetailPlaceholder: 'Size, flavours, ingredients, or order lead time...',
    contentLabel: 'Products overview note (optional)',
    contentPlaceholder: 'Share ordering instructions or daily bake schedule...',
  },
  {
    kind: 'prices',
    defaultTitle: 'Price List',
    shortHint: 'Clear Rand pricing table & packages for customers',
    supportsEntries: true,
    entryHeadingLabel: 'Item or package',
    entryHeadingPlaceholder: 'e.g. 12 Celebration Cupcakes',
    entryBadgeLabel: 'Price',
    entryBadgePlaceholder: 'e.g. R180',
    entryDetailLabel: 'Notes (optional)',
    entryDetailPlaceholder: 'Includes custom buttercream & sprinkles...',
    contentLabel: 'Pricing & quote terms (optional)',
    contentPlaceholder: 'e.g. 50% deposit secures custom orders; free quotes in 8420.',
  },
  {
    kind: 'contact',
    defaultTitle: 'Contact',
    shortHint: 'Call, WhatsApp, email, in-app chat, and service areas',
    supportsEntries: true,
    entryHeadingLabel: 'Extra contact note or branch',
    entryHeadingPlaceholder: 'e.g. Workshop Reception Desk',
    entryBadgeLabel: 'Channel / number',
    entryBadgePlaceholder: 'e.g. 053 313 0000',
    entryDetailLabel: 'Details (optional)',
    entryDetailPlaceholder: 'Instructions for reaching you quickly...',
    contentLabel: 'Contact note (optional)',
    contentPlaceholder: 'Best way to reach you or response times...',
  },
  {
    kind: 'reviews',
    defaultTitle: 'Reviews',
    shortHint: 'Verified Postmasburg customer ratings & feedback',
    supportsEntries: false,
    entryHeadingLabel: 'Highlight',
    entryHeadingPlaceholder: '',
    entryDetailLabel: 'Details',
    entryDetailPlaceholder: '',
    contentLabel: 'Customer review note (optional)',
    contentPlaceholder: 'Optional note displayed above your verified customer reviews...',
  },
  {
    kind: 'qualifications',
    defaultTitle: 'Qualifications',
    shortHint: 'Trade licences, certificates, food safety & memberships',
    supportsEntries: true,
    entryHeadingLabel: 'Qualification or licence',
    entryHeadingPlaceholder: 'e.g. Red Seal Qualified Electrician',
    entryBadgeLabel: 'Issuer / Ref',
    entryBadgePlaceholder: 'e.g. Dept. of Labour CoC',
    entryDetailLabel: 'Details (optional)',
    entryDetailPlaceholder: 'Scope, registration number, or year achieved...',
    contentLabel: 'Summary / additional credentials (optional)',
    contentPlaceholder: 'Any extra background on your training or compliance...',
  },
  {
    kind: 'portfolio',
    defaultTitle: 'Portfolio',
    shortHint: 'Photos of past work and completed projects',
    supportsEntries: true,
    entryHeadingLabel: 'Featured project',
    entryHeadingPlaceholder: 'e.g. Full DB Board Upgrade in Newton',
    entryBadgeLabel: 'Year / area',
    entryBadgePlaceholder: 'e.g. Newton · 2026',
    entryDetailLabel: 'Project summary (optional)',
    entryDetailPlaceholder: 'Scope of work completed for the client...',
    contentLabel: 'Portfolio note (optional)',
    contentPlaceholder: 'Tell visitors about the work shown in your gallery...',
  },
  {
    kind: 'hours',
    defaultTitle: 'Business Hours',
    shortHint: 'Opening times, weekend availability, and call hours',
    supportsEntries: true,
    entryHeadingLabel: 'Day or period',
    entryHeadingPlaceholder: 'e.g. Monday – Friday',
    entryBadgeLabel: 'Hours',
    entryBadgePlaceholder: 'e.g. 07:30 – 17:00',
    entryDetailLabel: 'Note (optional)',
    entryDetailPlaceholder: 'e.g. Emergency calls after hours',
    contentLabel: 'Hours & holiday notice (optional)',
    contentPlaceholder: 'e.g. Open public holidays by appointment only.',
  },
];

export const CUSTOM_SECTION_TEMPLATES: CustomSectionTemplate[] = [
  {
    id: 'delivery_areas',
    title: 'Delivery Areas',
    shortHint: 'List suburbs, delivery fees, or collection rules',
    entryHeadingLabel: 'Area or town',
    entryHeadingPlaceholder: 'e.g. Postmasburg Town Centre & Newton',
    entryBadgeLabel: 'Fee / timing',
    entryBadgePlaceholder: 'e.g. Free over R250',
    entryDetailPlaceholder: 'Same-day delivery before 15:00...',
    contentPlaceholder: 'Explain how delivery or collection works for your customers...',
  },
  {
    id: 'past_projects',
    title: 'Past Projects',
    shortHint: 'Showcase notable jobs or installations completed',
    entryHeadingLabel: 'Project name',
    entryHeadingPlaceholder: 'e.g. Solar Backup Installation — Postdene',
    entryBadgeLabel: 'Year / scale',
    entryBadgePlaceholder: 'e.g. 5kW Inverter',
    entryDetailPlaceholder: 'What you installed or built and the outcome...',
    contentPlaceholder: 'Share an overview of your completed projects in 8420...',
  },
  {
    id: 'awards',
    title: 'Awards',
    shortHint: 'Recognitions, community votes, or supplier honours',
    entryHeadingLabel: 'Award or recognition',
    entryHeadingPlaceholder: 'e.g. Northern Cape Small Business Finalist',
    entryBadgeLabel: 'Year',
    entryBadgePlaceholder: 'e.g. 2025',
    entryDetailPlaceholder: 'Awarding body or achievement details...',
    contentPlaceholder: 'Highlights or milestones your customers should know...',
  },
  {
    id: 'special_offers',
    title: 'Special Offers',
    shortHint: 'Seasonal specials, combo deals, or pensioner discounts',
    entryHeadingLabel: 'Special offer title',
    entryHeadingPlaceholder: 'e.g. Friday Family Loaf & Muffin Combo',
    entryBadgeLabel: 'Deal price',
    entryBadgePlaceholder: 'e.g. R120',
    entryDetailPlaceholder: 'Valid days, terms, or how to claim...',
    contentPlaceholder: 'Describe current promotions or recurring specials...',
  },
  {
    id: 'custom_blank',
    title: 'Custom Section',
    shortHint: 'Create any section with your own heading and entries',
    entryHeadingLabel: 'Entry title',
    entryHeadingPlaceholder: 'e.g. Item or point title',
    entryBadgeLabel: 'Tag / value',
    entryBadgePlaceholder: 'e.g. Optional badge',
    entryDetailPlaceholder: 'Additional details...',
    contentPlaceholder: 'Write content for visitors on your public profile...',
  },
];

export function getSectionMeta(kind: ProfileSectionKind): ReadyMadeSectionMeta {
  return (
    READY_MADE_SECTION_OPTIONS.find((m) => m.kind === kind) || {
      kind: 'services',
      defaultTitle: 'Custom Section',
      shortHint: 'Custom section with title, description, and entries',
      supportsEntries: true,
      entryHeadingLabel: 'Entry title',
      entryHeadingPlaceholder: 'e.g. Postmasburg Town Centre',
      entryBadgeLabel: 'Tag / price',
      entryBadgePlaceholder: 'e.g. R25 delivery',
      entryDetailLabel: 'Details (optional)',
      entryDetailPlaceholder: 'Extra information for customers...',
      contentLabel: 'Section content',
      contentPlaceholder: 'Write helpful details for customers...',
    }
  );
}

export function parseLegacyQualifications(raw: string): ProfileSectionEntry[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];
  const parts = trimmed
    .split(/\s*(?:\n|•|;|\|)\s*|\s*,\s*(?=[A-Z0-9])/g)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const items = parts.length > 0 ? parts : [trimmed];
  return items.slice(0, 12).map((heading, idx) => ({
    id: `qual-legacy-${idx + 1}`,
    heading: heading.slice(0, 120),
    detail: '',
    badge: '',
  }));
}

export function getDefaultProfileSections(provider: ProviderProfile): ProfileSectionConfig[] {
  const qualEntries = parseLegacyQualifications(provider.qualifications);
  return [
    {
      id: 'sec-services',
      kind: 'services',
      title: 'Services',
      enabled: true,
      content: '',
      entries: [],
    },
    {
      id: 'sec-contact',
      kind: 'contact',
      title: 'Contact',
      enabled: true,
      content: '',
      entries: [],
    },
    {
      id: 'sec-qualifications',
      kind: 'qualifications',
      title: 'Qualifications',
      enabled: qualEntries.length > 0,
      content: '',
      entries: qualEntries,
    },
    {
      id: 'sec-portfolio',
      kind: 'portfolio',
      title: 'Portfolio',
      enabled: true,
      content: '',
      entries: [],
    },
    {
      id: 'sec-reviews',
      kind: 'reviews',
      title: 'Reviews',
      enabled: true,
      content: '',
      entries: [],
    },
  ];
}

export function getResolvedProfileSections(provider: ProviderProfile): ProfileSectionConfig[] {
  if (Array.isArray(provider.profileSections)) {
    return provider.profileSections.map((sec) => ({
      id: String(sec.id || `sec-${sec.kind}`),
      kind: sec.kind || 'custom',
      title: String(sec.title || getSectionMeta(sec.kind || 'custom').defaultTitle),
      enabled: Boolean(sec.enabled),
      content: typeof sec.content === 'string' ? sec.content : '',
      entries: Array.isArray(sec.entries)
        ? sec.entries.map((entry, idx) => ({
            id: String(entry.id || `entry-${idx}`),
            heading: String(entry.heading || ''),
            detail: typeof entry.detail === 'string' ? entry.detail : '',
            badge: typeof entry.badge === 'string' ? entry.badge : '',
          }))
        : [],
    }));
  }
  return getDefaultProfileSections(provider);
}

export function sectionHasNonEmptyEntries(section: ProfileSectionConfig): boolean {
  return (
    Array.isArray(section.entries) &&
    section.entries.some(
      (entry) =>
        entry.heading.trim().length > 0 ||
        (entry.detail || '').trim().length > 0 ||
        (entry.badge || '').trim().length > 0
    )
  );
}

export function hasSectionPublishedContent(
  section: ProfileSectionConfig,
  provider: ProviderProfile,
  visibleReviews: Review[]
): boolean {
  const hasEntries = sectionHasNonEmptyEntries(section);
  const hasContent = Boolean(section.content && section.content.trim().length > 0);

  switch (section.kind) {
    case 'services':
      return (
        hasEntries ||
        hasContent ||
        provider.services.some((s) => s.name.trim().length > 0) ||
        Boolean(provider.typedPriceList?.trim()) ||
        (provider.priceListAttachments?.length ?? 0) > 0
      );
    case 'products':
      return hasEntries || hasContent;
    case 'prices':
      return (
        hasEntries ||
        hasContent ||
        provider.services.some(
          (s) => s.name.trim().length > 0 && s.priceRange.trim().length > 0
        ) ||
        Boolean(provider.typedPriceList?.trim()) ||
        (provider.priceListAttachments?.length ?? 0) > 0
      );
    case 'contact':
      return (
        hasEntries ||
        hasContent ||
        Boolean(
          provider.phone.trim() ||
            provider.email.trim() ||
            (provider.websiteUrl || '').trim() ||
            (provider.customLinks?.some((l) => Boolean(l.url.trim())) ?? false) ||
            provider.serviceArea.trim()
        )
      );
    case 'reviews':
      return hasEntries || hasContent || visibleReviews.length > 0;
    case 'qualifications':
      return (
        hasEntries ||
        hasContent ||
        (!Array.isArray(provider.profileSections) &&
          provider.qualifications.trim().length > 0)
      );
    case 'portfolio':
      return hasEntries || hasContent || provider.workPhotos.length > 0;
    case 'hours':
      return (
        hasEntries ||
        hasContent ||
        Boolean(
          provider.workingHours.trim() ||
            (provider.contactStartTime && provider.contactEndTime)
        )
      );
    case 'custom':
    default:
      return section.title.trim().length > 0 && (hasEntries || hasContent);
  }
}

export function getVisiblePublicSections(
  provider: ProviderProfile,
  visibleReviews: Review[]
): ProfileSectionConfig[] {
  return getResolvedProfileSections(provider).filter(
    (section) =>
      section.enabled && hasSectionPublishedContent(section, provider, visibleReviews)
  );
}

export function syncQualificationsFromSections(
  sections: ProfileSectionConfig[],
  fallbackLegacy = ''
): string {
  const qualSection = sections.find((s) => s.kind === 'qualifications');
  if (!qualSection) return fallbackLegacy.trim().slice(0, 240);
  const entryHeadings = (qualSection.entries || [])
    .map((e) => {
      const h = e.heading.trim();
      const b = (e.badge || '').trim();
      return h && b ? `${h} (${b})` : h;
    })
    .filter(Boolean);
  if (entryHeadings.length > 0) {
    return entryHeadings.join(', ').slice(0, 240);
  }
  if (qualSection.content && qualSection.content.trim().length > 0) {
    return qualSection.content.trim().slice(0, 240);
  }
  return '';
}

export function formatQualificationSummary(
  items: Array<{ name: string; level: string; institution: string; year?: string }>
): string {
  return items
    .filter((q) => q.name.trim())
    .map((q) => {
      const parts = [q.name.trim()];
      if (q.level.trim()) parts.push(q.level.trim());
      if (q.institution.trim()) parts.push(q.institution.trim());
      return parts.join(' — ');
    })
    .join('; ')
    .slice(0, 240);
}

export function applyQualificationsToSections(
  sections: ProfileSectionConfig[],
  items: Array<{ id: string; name: string; level: string; institution: string; year?: string }>
): ProfileSectionConfig[] {
  const entries: ProfileSectionEntry[] = items
    .filter((q) => q.name.trim().length > 0)
    .map((q, idx) => ({
      id: q.id || `qual-${idx + 1}`,
      heading: q.name.trim().slice(0, 120),
      badge: q.level.trim().slice(0, 60),
      detail: [q.institution.trim(), q.year?.trim() ? `Year: ${q.year.trim()}` : '']
        .filter(Boolean)
        .join(' · ')
        .slice(0, 400),
    }));

  const hasQualSec = sections.some((s) => s.kind === 'qualifications');
  if (hasQualSec) {
    return sections.map((sec) =>
      sec.kind === 'qualifications'
        ? {
            ...sec,
            enabled: entries.length > 0 || Boolean(sec.content?.trim()),
            entries,
          }
        : sec
    );
  }
  if (entries.length === 0) return sections;
  return [
    ...sections,
    {
      id: 'sec-qualifications',
      kind: 'qualifications',
      title: 'Qualifications',
      enabled: true,
      content: '',
      entries,
    },
  ];
}

export function extractQualificationItemsFromProvider(
  provider: ProviderProfile
): Array<{
  id: string;
  name: string;
  level: string;
  institution: string;
  year?: string;
  attachment?: AttachmentDoc;
}> {
  if (Array.isArray(provider.qualificationsList) && provider.qualificationsList.length > 0) {
    return provider.qualificationsList.map((q, idx) => ({
      id: q.id || `qual-${idx + 1}`,
      name: q.name || '',
      level: q.level || '',
      institution: q.institution || '',
      year: q.year || '',
      attachment: q.attachment,
    }));
  }
  const qualSec = Array.isArray(provider.profileSections)
    ? provider.profileSections.find((s) => s.kind === 'qualifications')
    : undefined;
  if (qualSec && Array.isArray(qualSec.entries) && qualSec.entries.length > 0) {
    return qualSec.entries
      .filter((e) => e.heading.trim().length > 0)
      .map((e, idx) => ({
        id: e.id || `qual-sec-${idx + 1}`,
        name: e.heading.trim(),
        level: (e.badge || '').trim() || 'Certificate',
        institution: (e.detail || '').replace(/\s*·\s*Year:\s*\d{4}$/i, '').trim(),
        year: (e.detail || '').match(/Year:\s*(\d{4})/i)?.[1] || '',
      }));
  }
  const legacyEntries = parseLegacyQualifications(provider.qualifications);
  return legacyEntries.map((e, idx) => ({
    id: `qual-leg-${idx + 1}`,
    name: e.heading,
    level: 'Certificate / Trade Credential',
    institution: '',
    year: '',
  }));
}

export function createNewSectionConfig(
  kind: ProfileSectionKind,
  customTitle?: string
): ProfileSectionConfig {
  const meta = getSectionMeta(kind);
  return {
    id: `sec-${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    kind,
    title: (customTitle || meta.defaultTitle).trim().slice(0, 60) || 'Custom Section',
    enabled: true,
    content: '',
    entries: [],
  };
}
