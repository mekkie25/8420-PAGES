import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  Flame,
  HeartPulse,
  LifeBuoy,
  Phone,
  Search,
  ShieldAlert,
  Siren,
  Wrench,
  X,
} from 'lucide-react';
import { SavedNumberEntry } from '../types';
import { getSmartTextMatchScore } from '../utils/smartSearch';

type EmergencyArea = 'Plettenberg Bay' | 'SA National' | 'Postmasburg (8420)';
type EmergencyCategory =
  | 'Police'
  | 'Medical & Ambulance'
  | 'Fire & Rescue'
  | 'Sea Rescue'
  | 'Municipal & Faults'
  | 'Crisis & Helplines';

interface EmergencyServiceEntry {
  id: string;
  name: string;
  area: EmergencyArea;
  category: EmergencyCategory;
  phone: string;
  altPhone?: string;
  hours: string;
  description: string;
  searchKeywords: string;
  urgent?: boolean;
}

const EMERGENCY_DIRECTORY: EmergencyServiceEntry[] = [
  // Plettenberg Bay (Bitou Municipality)
  {
    id: 'plett-saps',
    name: 'SAPS Plettenberg Bay Police Station',
    area: 'Plettenberg Bay',
    category: 'Police',
    phone: '044 501 1900',
    altPhone: '044 501 1907',
    hours: '24/7',
    description:
      'Local South African Police Service station for Plettenberg Bay, Bitou, Kwanokuthula & surrounding areas. During loadshedding, standby cells 079 894 1664 / 079 894 1665.',
    searchKeywords: 'police polisie saps ipolisa crime break-in urgent plett bitou kwanokuthula',
    urgent: true,
  },
  {
    id: 'plett-fire-public-safety',
    name: 'Bitou Fire & Rescue / Public Safety Control',
    area: 'Plettenberg Bay',
    category: 'Fire & Rescue',
    phone: '044 533 5000',
    altPhone: '044 501 3230',
    hours: '24/7',
    description:
      '24-hour emergency fire & rescue dispatch for Plettenberg Bay & Bitou (backup Fire Control Room: 044 501 3230 / 044 501 3231).',
    searchKeywords: 'fire brandweer umlilo flames smoke rescue traffic bitou plett',
    urgent: true,
  },
  {
    id: 'plett-nsri-14',
    name: 'NSRI Station 14 — Plettenberg Bay Sea Rescue',
    area: 'Plettenberg Bay',
    category: 'Sea Rescue',
    phone: '082 990 5975',
    altPhone: '087 094 9774',
    hours: '24/7',
    description:
      'National Sea Rescue Institute Station 14 emergency duty officer for ocean, rip-current, boat & coastal rescues around Plettenberg Bay. EOC fallback: 087 094 9774.',
    searchKeywords: 'sea ocean boat drowning beach surf rescue nsri see verdrink plett',
    urgent: true,
  },
  {
    id: 'plett-mediclinic',
    name: 'Mediclinic Plettenberg Bay Hospital (24h ER)',
    area: 'Plettenberg Bay',
    category: 'Medical & Ambulance',
    phone: '044 501 5100',
    hours: '24/7 Emergency Unit',
    description:
      'Private hospital & 24-hour emergency unit on Muller Street, Plettenberg Bay.',
    searchKeywords: 'hospital hospitaal isibhedlele doctor emergency medical trauma plett mediclinic',
    urgent: true,
  },
  {
    id: 'plett-er24',
    name: 'ER24 Emergency Ambulance (Plettenberg Bay / Eden)',
    area: 'Plettenberg Bay',
    category: 'Medical & Ambulance',
    phone: '084 124',
    altPhone: '083 320 1199',
    hours: '24/7',
    description:
      '24-hour paramedic and emergency ambulance response serving Plettenberg Bay and the Garden Route.',
    searchKeywords: 'ambulance ambulans iambulensi paramedic er24 hurt medical accident',
    urgent: true,
  },
  {
    id: 'plett-disaster',
    name: 'Bitou Municipality Disaster Management',
    area: 'Plettenberg Bay',
    category: 'Fire & Rescue',
    phone: '044 501 3252',
    hours: '24/7 / Standby',
    description:
      'Storms, flooding, wildfires, road closures & municipal disaster coordination in Bitou / Plettenberg Bay.',
    searchKeywords: 'disaster storm flood wildfire wind road emergency ramp plett bitou',
  },
  {
    id: 'plett-faults',
    name: 'Bitou Customer Care — 24h Water & Electricity Faults',
    area: 'Plettenberg Bay',
    category: 'Municipal & Faults',
    phone: '0800 212 797',
    altPhone: '044 501 3174',
    hours: '24/7 Toll-Free / After Hours',
    description:
      'Report burst municipal water pipes, power outages, downed electrical lines, and sewerage faults in Plettenberg Bay (alt: 044 501 3174 / 044 501 3175; Switchboard: 044 501 3000).',
    searchKeywords:
      'water electricity power fault burst pipe outage sewer munisipaliteit krag amanzi umbane ugesi',
  },
  {
    id: 'plett-bitou-switchboard',
    name: 'Bitou Municipality Main Switchboard',
    area: 'Plettenberg Bay',
    category: 'Municipal & Faults',
    phone: '044 501 3000',
    hours: 'Mon–Fri Office Hours',
    description:
      'Main Plettenberg Bay / Bitou municipal switchboard to verify local departmental and standby numbers.',
    searchKeywords: 'bitou municipality plettenberg bay switchboard office munisipaliteit',
  },

  // South Africa National Emergency Numbers
  {
    id: 'sa-112',
    name: 'SA Mobile Emergency (112 — Any Network)',
    area: 'SA National',
    category: 'Medical & Ambulance',
    phone: '112',
    hours: '24/7 Free from any cellphone',
    description:
      'Works from any mobile phone in South Africa — even without airtime or a locked screen — and routes you to police, fire, or ambulance.',
    searchKeywords: 'emergency noodgeval cellphone free police fire ambulance 112 urgent',
    urgent: true,
  },
  {
    id: 'sa-10111',
    name: 'SAPS National Flying Squad & Police',
    area: 'SA National',
    category: 'Police',
    phone: '10111',
    hours: '24/7 Nationwide',
    description:
      'National South African Police Service emergency dispatch number from any landline or cellphone.',
    searchKeywords: 'police polisie saps ipolisa crime robbery danger 10111',
    urgent: true,
  },
  {
    id: 'sa-10177',
    name: 'National Ambulance & Fire Emergency',
    area: 'SA National',
    category: 'Medical & Ambulance',
    phone: '10177',
    hours: '24/7 Nationwide',
    description:
      'State provincial ambulance & fire rescue emergency line anywhere in South Africa.',
    searchKeywords: 'ambulance fire medical hospital hurt 10177 staat ambulans',
    urgent: true,
  },
  {
    id: 'sa-poison',
    name: 'SA Poison Information Centre (24h)',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '0861 555 777',
    altPhone: '021 658 5308',
    hours: '24/7',
    description:
      'Immediate guidance for accidental poisoning, snake/spider bites, chemical ingestion, or medication overdose.',
    searchKeywords: 'poison gif snake bite spider chemical overdose child sick',
    urgent: true,
  },
  {
    id: 'sa-gbv',
    name: 'GBV Command Centre (Gender-Based Violence)',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '0800 428 428',
    hours: '24/7 Toll-Free',
    description:
      '24-hour toll-free support and social worker intervention (dial *120*7867# from a cellphone for a free call-back).',
    searchKeywords: 'gbv abuse violence safety women domestic shelter help krisis',
  },
  {
    id: 'sa-childline',
    name: 'Childline South Africa',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '116',
    hours: '24/7 Toll-Free',
    description:
      'Free 24-hour crisis counselling and child protection helpline across South Africa.',
    searchKeywords: 'child children abuse teenager kinders abantwana help 116',
  },
  {
    id: 'sa-lifeline',
    name: 'LifeLine SA Crisis & Trauma Counselling',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '0861 322 322',
    hours: '24/7',
    description:
      '24-hour confidential emotional crisis, trauma & suicide prevention counselling.',
    searchKeywords: 'lifeline counselling trauma suicide depression crisis help praat',
  },

  // Postmasburg (8420 / Tsantsabane)
  {
    id: 'p8420-saps',
    name: 'SAPS Postmasburg Police Station',
    area: 'Postmasburg (8420)',
    category: 'Police',
    phone: '053 313 9300',
    altPhone: '053 313 9100',
    hours: '24/7',
    description:
      'Postmasburg local police station charge office and emergency support.',
    searchKeywords: 'postmasburg 8420 police polisie saps ipolisa',
    urgent: true,
  },
  {
    id: 'p8420-hospital',
    name: 'Postmasburg Hospital',
    area: 'Postmasburg (8420)',
    category: 'Medical & Ambulance',
    phone: '053 313 0663',
    hours: '24/7',
    description:
      'Local provincial hospital serving Postmasburg and surrounding Northern Cape communities.',
    searchKeywords: 'postmasburg 8420 hospital hospitaal emergency medical doctor',
    urgent: true,
  },
  {
    id: 'p8420-fire',
    name: 'ZF Mgcawu / Postmasburg Fire & Rescue',
    area: 'Postmasburg (8420)',
    category: 'Fire & Rescue',
    phone: '053 311 6666',
    hours: '24/7',
    description:
      'Firefighting and rescue emergency line for Postmasburg & Tsantsabane.',
    searchKeywords: 'postmasburg fire brandweer rescue accident',
  },
  {
    id: 'p8420-water-elec',
    name: 'Tsantsabane Municipality Standby (Water & Electricity)',
    area: 'Postmasburg (8420)',
    category: 'Municipal & Faults',
    phone: '082 495 5334',
    altPhone: '082 807 8569',
    hours: 'After Hours Standby',
    description:
      'Water standby: 082 495 5334 · Electricity standby: 082 807 8569 · Sewerage standby: 078 893 2321 · Municipal Switchboard: 053 313 7300.',
    searchKeywords:
      'tsantsabane postmasburg water electricity power burst pipe sewer krag amanzi umbane ugesi',
  },
];

const AREA_FILTERS: Array<'All Areas' | EmergencyArea> = [
  'All Areas',
  'Plettenberg Bay',
  'SA National',
  'Postmasburg (8420)',
];

const CATEGORY_FILTERS: Array<'All' | EmergencyCategory> = [
  'All',
  'Police',
  'Medical & Ambulance',
  'Fire & Rescue',
  'Sea Rescue',
  'Municipal & Faults',
  'Crisis & Helplines',
];

function getCategoryIcon(category: EmergencyCategory) {
  switch (category) {
    case 'Police':
      return <ShieldAlert size={16} className="text-[#1D4ED8]" />;
    case 'Medical & Ambulance':
      return <HeartPulse size={16} className="text-[#DC2626]" />;
    case 'Fire & Rescue':
      return <Flame size={16} className="text-[#EA580C]" />;
    case 'Sea Rescue':
      return <LifeBuoy size={16} className="text-[#0369A1]" />;
    case 'Municipal & Faults':
      return <Wrench size={16} className="text-[#1B5E3F]" />;
    default:
      return <Siren size={16} className="text-[#7C3AED]" />;
  }
}

interface EmergencyTabProps {
  savedNumbers: SavedNumberEntry[];
  onSaveNumber: (entry: {
    label: string;
    phone: string;
    category?: string;
    notes?: string;
  }) => void;
}

export const EmergencyTab: React.FC<EmergencyTabProps> = ({
  savedNumbers,
  onSaveNumber,
}) => {
  const [selectedArea, setSelectedArea] = useState<'All Areas' | EmergencyArea>('Plettenberg Bay');
  const [selectedCategory, setSelectedCategory] = useState<'All' | EmergencyCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const savedDigitsSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of savedNumbers) {
      const digits = item.phone.replace(/\D/g, '');
      if (digits) s.add(digits);
    }
    return s;
  }, [savedNumbers]);

  const filteredEntries = useMemo(() => {
    const trimmed = searchQuery.trim();
    const list = EMERGENCY_DIRECTORY.filter((entry) => {
      if (selectedArea !== 'All Areas' && entry.area !== selectedArea) return false;
      if (selectedCategory !== 'All' && entry.category !== selectedCategory) return false;
      if (!trimmed) return true;
      const score = getSmartTextMatchScore(
        [entry.name, entry.area, entry.category, entry.phone, entry.altPhone, entry.description, entry.searchKeywords],
        trimmed,
        entry.category
      );
      return score > 0;
    });

    if (!trimmed) {
      return list;
    }

    return [...list].sort((a, b) => {
      const sa = getSmartTextMatchScore(
        [a.name, a.area, a.category, a.phone, a.description, a.searchKeywords],
        trimmed,
        a.category
      );
      const sb = getSmartTextMatchScore(
        [b.name, b.area, b.category, b.phone, b.description, b.searchKeywords],
        trimmed,
        b.category
      );
      return sb - sa;
    });
  }, [selectedArea, selectedCategory, searchQuery]);

  const handleCopy = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Life-Threatening Emergency Quick Dial Banner */}
      <div className="rounded-2xl bg-[#FEF2F2] border-2 border-[#FCA5A5] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={24} className="text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#7F1D1D]">
                Emergency Directory — Plettenberg Bay &amp; South Africa
              </h1>
              <p className="text-sm text-[#991B1B] mt-1 leading-relaxed">
                If someone is in immediate danger, tap a red emergency number below to dial straight
                from your phone. Works cleanly on mobile &amp; desktop.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="tel:112"
              className="min-h-[44px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm"
            >
              <Phone size={16} />
              <span>112 Mobile SOS</span>
            </a>
            <a
              href="tel:10111"
              className="min-h-[44px] px-4 rounded-xl bg-[#181A1B] hover:bg-black text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <ShieldAlert size={16} />
              <span>10111 Police</span>
            </a>
            <a
              href="tel:10177"
              className="min-h-[44px] px-4 rounded-xl bg-white border-2 border-[#DC2626] text-[#B91C1C] hover:bg-[#FEE2E2] text-sm font-bold inline-flex items-center gap-2"
            >
              <HeartPulse size={16} />
              <span>10177 Ambulance</span>
            </a>
          </div>
        </div>

        <p className="text-xs text-[#7F1D1D] flex items-start gap-2 pt-2 border-t border-[#FECACA]">
          <AlertTriangle size={14} className="text-[#DC2626] shrink-0 mt-0.5" />
          <span>
            Municipal standby numbers can rotate — if a Bitou / Plettenberg Bay standby number is
            busy, dial <strong>Bitou Switchboard (044 501 3000)</strong>,{' '}
            <strong>Bitou Fire (044 533 5000)</strong>, or national <strong>112</strong>.
          </span>
        </p>
      </div>

      {/* Filters & Smart Search */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          {/* Area Switcher */}
          <div className="flex flex-wrap gap-2">
            {AREA_FILTERS.map((area) => {
              const active = selectedArea === area;
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => setSelectedArea(area)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#181A1B] text-white border-[#181A1B]'
                      : 'bg-[#FAF9F6] text-[#42464A] border-[#E2DFD7] hover:border-[#181A1B]'
                  }`}
                >
                  {area === 'Plettenberg Bay' ? 'Plettenberg Bay (Bitou)' : area}
                </button>
              );
            })}
          </div>

          {/* Smart Search */}
          <div className="relative w-full md:w-80">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search police, ambulance, fire, sea rescue, water..."
              className="w-full min-h-[42px] pl-10 pr-9 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-sm text-[#181A1B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear emergency search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#181A1B] cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#F0EEE8]">
          {CATEGORY_FILTERS.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                    : 'bg-white text-[#5E6266] border-[#E5E3DC] hover:border-[#1B5E3F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Directory Grid */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#181A1B]">
            No matching emergency services for your current filter
          </p>
          <p className="text-sm text-[#5E6266]">
            Try switching Area to <strong>All Areas</strong> or clearing your search text.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedArea('All Areas');
              setSelectedCategory('All');
              setSearchQuery('');
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
          >
            Show All Emergency Numbers
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEntries.map((entry) => {
            const normalizedDigits = entry.phone.replace(/\D/g, '');
            const alreadySaved = savedDigitsSet.has(normalizedDigits);
            const telHref = `tel:${entry.phone.replace(/\s+/g, '')}`;
            const altTelHref = entry.altPhone
              ? `tel:${entry.altPhone.replace(/\s+/g, '')}`
              : undefined;

            return (
              <article
                key={entry.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 bg-white transition-shadow hover:shadow-sm ${
                  entry.urgent ? 'border-[#FECACA]' : 'border-[#E5E3DC]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B]">
                      {getCategoryIcon(entry.category)}
                      <span>{entry.category}</span>
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F]">
                      {entry.area} · {entry.hours}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-[#181A1B]">
                      {entry.name}
                    </h2>
                    <p className="text-sm text-[#42464A] mt-1 leading-relaxed">
                      {entry.description}
                    </p>
                  </div>

                  <div className="pt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <a
                      href={telHref}
                      className="font-display text-2xl font-bold text-[#181A1B] hover:text-[#DC2626] tabular-nums tracking-tight"
                    >
                      {entry.phone}
                    </a>
                    {entry.altPhone && altTelHref && (
                      <a
                        href={altTelHref}
                        className="text-xs font-semibold text-[#5E6266] hover:text-[#181A1B] underline tabular-nums"
                      >
                        Alt: {entry.altPhone}
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F0EEE8]">
                  <a
                    href={telHref}
                    className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
                      entry.urgent
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                        : 'bg-[#1B5E3F] hover:bg-[#14472F] text-white'
                    }`}
                  >
                    <Phone size={15} />
                    <span>Call {entry.phone}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.phone)}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === entry.id ? (
                      <>
                        <Check size={14} className="text-[#1B5E3F]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={alreadySaved}
                    onClick={() =>
                      onSaveNumber({
                        label: entry.name,
                        phone: entry.phone,
                        category: `Emergency · ${entry.category}`,
                        notes: `${entry.area} (${entry.hours})`,
                      })
                    }
                    className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                      alreadySaved
                        ? 'border-[#C6DFCD] bg-[#EEF5F0] text-[#1B5E3F] cursor-default'
                        : 'border-[#D4D0C5] bg-[#FAF9F6] hover:border-[#1B5E3F] text-[#181A1B] cursor-pointer'
                    }`}
                  >
                    <Bookmark size={14} />
                    <span>{alreadySaved ? 'Saved ✓' : 'Save Number'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
