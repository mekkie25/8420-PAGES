import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Clock,
  Copy,
  Flame,
  HeartPulse,
  MapPin,
  Navigation,
  PawPrint,
  Phone,
  Search,
  ShieldAlert,
  Siren,
  Wrench,
  X,
} from 'lucide-react';
import { SavedNumberEntry } from '../types';
import { getSmartTextMatchScore } from '../utils/smartSearch';

type EmergencyArea = 'Postmasburg (8420)' | 'Surrounding Areas' | 'SA National';
type EmergencyCategory =
  | 'Police & Security'
  | 'Medical & Ambulance'
  | 'Fire & Disaster'
  | 'Municipal & Faults'
  | 'Veterinary & Animal'
  | 'Crisis & Helplines';

interface EmergencyServiceEntry {
  id: string;
  name: string;
  area: EmergencyArea;
  subArea?: string;
  address?: string;
  category: EmergencyCategory;
  phone: string;
  altPhone?: string;
  hours: string;
  description: string;
  searchKeywords: string;
  urgent?: boolean;
}

function getNativeDirectionsUrl(address: string): string {
  const encoded = encodeURIComponent(address);
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) {
      return `https://maps.apple.com/?daddr=${encoded}&dirflg=d`;
    }
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
}

const EMERGENCY_DIRECTORY: EmergencyServiceEntry[] = [
  // =========================================================================
  // POSTMASBURG (8420) · TSANTSABANE LOCAL MUNICIPALITY
  // =========================================================================
  {
    id: 'postmasburg-saps',
    name: 'SAPS Postmasburg Police Station',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg · Boichoko · Postdene · Newtown',
    address: '24 Randjie Street, Postmasburg, 8420',
    category: 'Police & Security',
    phone: '053 313 9300',
    altPhone: '053 313 9100',
    hours: '24 Hours Daily (24/7)',
    description:
      'Main South African Police Service Community Service Centre for Postmasburg (8420). Station switchboard: 053 313 9100 · Station Commander: 053 313 9301 · Detective Services: 053 313 9322.',
    searchKeywords:
      'police polisie saps ipolisa postmasburg 8420 boichoko postdene newtown groenwater crime break-in detectives',
    urgent: true,
  },
  {
    id: 'postmasburg-hospital',
    name: 'Postmasburg Hospital',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg & Tsantsabane District',
    address: '1 End Road, Postmasburg, 8420',
    category: 'Medical & Ambulance',
    phone: '053 313 0663',
    hours: '24 Hours Daily (24/7 Emergency)',
    description:
      'Public district hospital for Postmasburg and Tsantsabane providing emergency care and urgent patient triage (Fax: 053 313 2431).',
    searchKeywords:
      'hospital hospitaal isibhedlele doctor emergency medical trauma er postmasburg 8420 end road',
    urgent: true,
  },
  {
    id: 'postdene-clinic',
    name: 'Postdene Clinic (Postmasburg)',
    area: 'Postmasburg (8420)',
    subArea: 'Postdene, Postmasburg',
    address: 'Akasia Street, Postdene, Postmasburg, 8420',
    category: 'Medical & Ambulance',
    phone: '053 313 0664',
    hours: 'Mon–Fri 07:30–16:00 (Closed Weekends/Holidays)',
    description:
      'Local primary healthcare clinic serving Postdene and surrounding Postmasburg residents. For 24-hour emergencies, go to Postmasburg Hospital on End Road.',
    searchKeywords: 'clinic kliniek postdene postmasburg nurse doctor medical 8420',
  },
  {
    id: 'tsantsabane-fire',
    name: 'Tsantsabane Fire Fighting & Rescue Services',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg & Tsantsabane Municipal Area',
    category: 'Fire & Disaster',
    phone: '053 311 6666',
    altPhone: '053 313 7300',
    hours: '24 Hours Emergency Dispatch',
    description:
      'Local fire brigade and rescue response for house fires, veld fires, and road incidents around Postmasburg 8420. If busy, dial Tsantsabane Municipality (053 313 7300) or 10177.',
    searchKeywords: 'fire brandweer umlilo flames smoke veld rescue tsantsabane postmasburg 8420',
    urgent: true,
  },
  {
    id: 'postmasburg-er24',
    name: 'ER24 Emergency Ambulance',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg · R385 · R325 & Northern Cape Highways',
    category: 'Medical & Ambulance',
    phone: '084 124',
    hours: '24 Hours Daily (24/7 Dispatch)',
    description:
      '24-hour national private emergency medical ambulance dispatch covering Postmasburg, mining routes, and regional highways.',
    searchKeywords: 'ambulance ambulans paramedic er24 hurt medical accident postmasburg',
    urgent: true,
  },
  {
    id: 'tsantsabane-water',
    name: 'Tsantsabane Municipal Water Emergencies',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg · Boichoko · Postdene · Newtown · Beeshoek',
    category: 'Municipal & Faults',
    phone: '082 495 5334',
    altPhone: '053 313 7300',
    hours: 'Unknown (Standby Fault Line · Call to confirm)',
    description:
      'Report burst municipal water mains, major pipe leaks, and sudden supply outages across Postmasburg (8420).',
    searchKeywords:
      'water burst pipe leak outage amanzi tsantsabane postmasburg municipality munisipaliteit',
  },
  {
    id: 'tsantsabane-electricity',
    name: 'Tsantsabane Municipal Electricity Faults',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg Municipal Supply Grid',
    category: 'Municipal & Faults',
    phone: '082 807 8569',
    altPhone: '053 313 7300',
    hours: 'Unknown (Standby Fault Line · Call to confirm)',
    description:
      'Report municipal power outages, downed overhead lines, tripping substations, and dangerous electrical faults in Postmasburg town.',
    searchKeywords:
      'electricity krag power outage line fault substation ugesi umbane tsantsabane postmasburg',
  },
  {
    id: 'tsantsabane-sewerage',
    name: 'Tsantsabane Municipal Sewerage Emergencies',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg & Tsantsabane Suburbs',
    category: 'Municipal & Faults',
    phone: '078 893 2321',
    altPhone: '053 313 7300',
    hours: 'Unknown (Standby Fault Line · Call to confirm)',
    description:
      'Report blocked municipal sewer mains, overflows, and sanitation infrastructure emergencies in Postmasburg.',
    searchKeywords: 'sewer sewerage drain blockage overflow sanitation tsantsabane postmasburg',
  },
  {
    id: 'tsantsabane-municipality',
    name: 'Tsantsabane Local Municipality (Main Switchboard)',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg Civic Offices',
    address: '13 Springbok Street, Postmasburg, 8420',
    category: 'Municipal & Faults',
    phone: '053 313 7300',
    hours: 'Unknown (Mon–Fri Office Hours · Call to confirm)',
    description:
      'Main municipal switchboard at 13 Springbok Street, Postmasburg (8420) for civic enquiries, traffic, and municipal fault escalations.',
    searchKeywords: 'tsantsabane municipality springbok street postmasburg 8420 switchboard traffic',
  },
  {
    id: 'postmasburg-vet',
    name: 'Postmasburg Dierekliniek (Veterinary Clinic)',
    area: 'Postmasburg (8420)',
    subArea: 'Postmasburg',
    address: '15 Tuin Street, Postmasburg, 8420',
    category: 'Veterinary & Animal',
    phone: '053 313 1831',
    hours: 'Mon–Fri 08:00–16:00 · Sat 08:00–11:00 · Sun Closed',
    description:
      'Local veterinary clinic on Tuin Street handling small animal consultations, urgent pet injuries, and veterinary care in Postmasburg.',
    searchKeywords: 'vet dierekliniek animal dog cat pet injured snake bite postmasburg 8420',
  },

  // =========================================================================
  // SURROUNDING AREAS
  // =========================================================================
  {
    id: 'zfm-disaster',
    name: 'ZF Mgcawu District Disaster Management',
    area: 'Surrounding Areas',
    subArea: 'Tsantsabane (Postmasburg) · !Kheis · Kai !Garib · Dawid Kruiper · Kgatelopele',
    category: 'Fire & Disaster',
    phone: '054 337 2835',
    altPhone: '079 379 2703',
    hours: 'Unknown (District Standby · Call 24h Cell)',
    description:
      'Regional ZF Mgcawu District disaster management coordination for veld fires, flooding, severe weather, and major highway emergencies (District switchboard: 054 337 2800).',
    searchKeywords:
      'zf mgcawu district disaster veld fire flood storm highway postmasburg upington',
    urgent: true,
  },
  {
    id: 'saps-danielskuil',
    name: 'SAPS Daniëlskuil Police Station',
    area: 'Surrounding Areas',
    subArea: 'Daniëlskuil · R31 Corridor (east of Postmasburg)',
    address: 'Park Road, Danielskuil, 8405',
    category: 'Police & Security',
    phone: '053 836 0586',
    hours: '24 Hours Daily (24/7)',
    description:
      'South African Police Service Community Service Centre serving Daniëlskuil and surrounding farms along the R31.',
    searchKeywords: 'danielskuil daniëlskuil police saps polisie r31 crime urgent',
    urgent: true,
  },
  {
    id: 'saps-lime-acres',
    name: 'SAPS Lime Acres Police Station',
    area: 'Surrounding Areas',
    subArea: 'Lime Acres · Finch Mine Area',
    address: 'SAPS Lime Acres, Lime Acres, 8410',
    category: 'Police & Security',
    phone: '053 807 0305',
    altPhone: '053 807 0300',
    hours: '24 Hours Daily (24/7)',
    description:
      'Local SAPS station serving Lime Acres and nearby mining and farming communities between Postmasburg and Daniëlskuil.',
    searchKeywords: 'lime acres finch mine police saps polisie crime urgent',
    urgent: true,
  },
  {
    id: 'saps-olifantshoek',
    name: 'SAPS Olifantshoek Police Station',
    area: 'Surrounding Areas',
    subArea: 'Olifantshoek · R385 / N14 Corridor',
    address: '4 Bowden Street, Olifantshoek, 8450',
    category: 'Police & Security',
    phone: '053 331 2303',
    altPhone: '053 331 2300',
    hours: '24 Hours Daily (24/7)',
    description:
      'South African Police Service station serving Olifantshoek and surrounding Gamagara/Langberg farming routes (Station Commander: 053 331 2300; Detectives: 053 331 2316).',
    searchKeywords: 'olifantshoek police saps polisie n14 r385 crime',
  },
  {
    id: 'saps-kathu',
    name: 'SAPS Kathu Police Station',
    area: 'Surrounding Areas',
    subArea: 'Kathu · Sishen · Gamagara',
    address: '1 Rietbok Street, Kathu, 8446',
    category: 'Police & Security',
    phone: '053 723 9158',
    hours: '24 Hours Daily (24/7)',
    description:
      'South African Police Service station covering Kathu, Sishen mining estates, and the N14 corridor.',
    searchKeywords: 'kathu sishen gamagara police saps polisie crime',
    urgent: true,
  },
  {
    id: 'lenmed-kathu',
    name: 'Lenmed Kathu Private Hospital (24h ER)',
    area: 'Surrounding Areas',
    subArea: 'Kathu (nearest private hospital to Postmasburg)',
    address: 'Frikkie Meyer Street, Kathu, 8446',
    category: 'Medical & Ambulance',
    phone: '053 723 3231',
    altPhone: '053 723 2085',
    hours: '24 Hours Daily (24/7 Emergency Centre)',
    description:
      'Nearest private hospital with 24-hour emergency, trauma, and multidisciplinary inpatient care north of Postmasburg.',
    searchKeywords: 'kathu private hospital lenmed doctor trauma er medical ambulance',
    urgent: true,
  },
  {
    id: 'saps-kuruman',
    name: 'SAPS Kuruman Police Station',
    area: 'Surrounding Areas',
    subArea: 'Kuruman · John Taolo Gaetsewe District',
    address: '14 Voortrekker Street, Kuruman, 8460',
    category: 'Police & Security',
    phone: '053 712 9800',
    altPhone: '053 712 9824',
    hours: '24 Hours Daily (24/7)',
    description:
      'Regional SAPS police station for Kuruman (Detectives: 053 712 9863 / 053 712 9864).',
    searchKeywords: 'kuruman police saps polisie crime',
  },
  {
    id: 'kuruman-hospital',
    name: 'Kuruman Hospital',
    area: 'Surrounding Areas',
    subArea: 'Kuruman',
    address: 'Main Street, Kuruman, 8460',
    category: 'Medical & Ambulance',
    phone: '053 712 8100',
    altPhone: '053 712 9200',
    hours: '24 Hours Daily (24/7 ER · Admin Mon–Fri 08:00–17:00)',
    description:
      'Public hospital serving Kuruman and surrounding John Taolo Gaetsewe communities (alternate line: 053 712 0991).',
    searchKeywords: 'kuruman hospital doctor medical emergency ambulance',
  },
  {
    id: 'saps-griekwastad',
    name: 'SAPS Griekwastad Police Station',
    area: 'Surrounding Areas',
    subArea: 'Griekwastad · R385 / N8 South',
    address: '18 Main Road, Griekwastad, 8365',
    category: 'Police & Security',
    phone: '053 807 0467',
    hours: '24 Hours Daily (24/7)',
    description:
      'South African Police Service station covering Griekwastad and rural farms south of Postmasburg.',
    searchKeywords: 'griekwastad griquatown police saps polisie r385 n8 crime',
  },
  {
    id: 'kimberley-sobukwe-hospital',
    name: 'Robert Mangaliso Sobukwe Hospital (Kimberley)',
    area: 'Surrounding Areas',
    subArea: 'Kimberley (Northern Cape Tertiary Referral Hospital)',
    address: '144 Du Toitspan Road, Belgravia, Kimberley, 8301',
    category: 'Medical & Ambulance',
    phone: '053 802 9111',
    altPhone: '053 802 2148',
    hours: '24 Hours Daily (24/7 Tertiary Emergency)',
    description:
      'Primary provincial tertiary referral & specialist ICU/trauma centre for the Northern Cape (General Enquiries: 053 802 9111 · Switchboard: 053 802 2148).',
    searchKeywords: 'kimberley hospital robert mangaliso sobukwe tertiary referral icu trauma',
  },
  {
    id: 'mediclinic-kimberley',
    name: 'Mediclinic Kimberley (24h Emergency Unit)',
    area: 'Surrounding Areas',
    subArea: 'Kimberley',
    address: '177 Du Toitspan Road, Kimberley, 8301',
    category: 'Medical & Ambulance',
    phone: '053 838 0573',
    altPhone: '053 838 1111',
    hours: '24 Hours Daily (24/7 ER · Visiting 09:00–20:00)',
    description:
      'Private multidisciplinary hospital in Kimberley with 24-hour Emergency Department (053 838 0573) and main switchboard (053 838 1111).',
    searchKeywords: 'mediclinic kimberley private hospital trauma er medical',
  },

  // =========================================================================
  // SOUTH AFRICA NATIONAL EMERGENCY NUMBERS
  // =========================================================================
  {
    id: 'sa-112',
    name: 'SA Mobile Emergency (112 — Any Network)',
    area: 'SA National',
    category: 'Medical & Ambulance',
    phone: '112',
    hours: '24 Hours Daily (24/7 Free from Cell)',
    description:
      'Works from any mobile phone in South Africa — even without airtime or from a locked screen — and routes you to police, fire, or ambulance.',
    searchKeywords: 'emergency noodgeval cellphone free police fire ambulance 112 urgent',
    urgent: true,
  },
  {
    id: 'sa-10111',
    name: 'SAPS National Flying Squad & Police',
    area: 'SA National',
    category: 'Police & Security',
    phone: '10111',
    altPhone: '08600 10111',
    hours: '24 Hours Daily (24/7 Nationwide)',
    description:
      'National South African Police Service emergency line (10111). Anonymous Crime Stop tip-off line: 08600 10111.',
    searchKeywords: 'police polisie saps ipolisa crime robbery crime stop 10111',
    urgent: true,
  },
  {
    id: 'sa-10177',
    name: 'National State Ambulance & Fire Emergency',
    area: 'SA National',
    category: 'Medical & Ambulance',
    phone: '10177',
    hours: '24 Hours Daily (24/7 Nationwide)',
    description:
      'State provincial ambulance & fire rescue emergency line anywhere in South Africa.',
    searchKeywords: 'ambulance fire medical hospital hurt 10177 staat ambulans ems',
    urgent: true,
  },
  {
    id: 'sa-netcare-911',
    name: 'Netcare 911 National Emergency Medical Response',
    area: 'SA National',
    category: 'Medical & Ambulance',
    phone: '082 911',
    hours: '24 Hours Daily (24/7 Nationwide)',
    description:
      '24-hour national private emergency medical dispatch and trauma response.',
    searchKeywords: 'netcare 911 ambulance medical trauma emergency paramedic',
    urgent: true,
  },
  {
    id: 'sa-eskom',
    name: 'Eskom National Power Faults (Farms & Direct Supply)',
    area: 'SA National',
    category: 'Municipal & Faults',
    phone: '0860 037 566',
    hours: '24 Hours Daily (24/7 Contact Centre)',
    description:
      'For farms, smallholdings, and properties on Eskom direct supply outside Tsantsabane municipal town reticulation. SMS faults to 35320.',
    searchKeywords: 'eskom electricity power fault krag rural farm outage direct supply',
  },
  {
    id: 'sa-poison',
    name: 'SA Poison Information Centre (24h)',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '0861 555 777',
    altPhone: '021 658 5308',
    hours: '24 Hours Daily (24/7)',
    description:
      'Immediate medical guidance for accidental poisoning, snake, scorpion or spider bites, chemical ingestion, or medication overdose.',
    searchKeywords: 'poison gif snake scorpion spider bite chemical overdose child sick',
    urgent: true,
  },
  {
    id: 'sa-gbv',
    name: 'GBV Command Centre (Gender-Based Violence)',
    area: 'SA National',
    category: 'Crisis & Helplines',
    phone: '0800 428 428',
    hours: '24 Hours Daily (24/7 Toll-Free)',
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
    hours: '24 Hours Daily (24/7 Toll-Free)',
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
    hours: '24 Hours Daily (24/7)',
    description:
      '24-hour confidential emotional crisis, trauma & suicide prevention counselling.',
    searchKeywords: 'lifeline counselling trauma suicide depression crisis help praat',
  },
];

const AREA_FILTERS: Array<'All Areas' | EmergencyArea> = [
  'All Areas',
  'Postmasburg (8420)',
  'Surrounding Areas',
  'SA National',
];

const CATEGORY_FILTERS: Array<'All' | EmergencyCategory> = [
  'All',
  'Police & Security',
  'Medical & Ambulance',
  'Fire & Disaster',
  'Municipal & Faults',
  'Veterinary & Animal',
  'Crisis & Helplines',
];

function getCategoryIcon(category: EmergencyCategory) {
  switch (category) {
    case 'Police & Security':
      return <ShieldAlert size={16} className="text-[#1D4ED8]" />;
    case 'Medical & Ambulance':
      return <HeartPulse size={16} className="text-[#DC2626]" />;
    case 'Fire & Disaster':
      return <Flame size={16} className="text-[#EA580C]" />;
    case 'Municipal & Faults':
      return <Wrench size={16} className="text-[#1B5E3F]" />;
    case 'Veterinary & Animal':
      return <PawPrint size={16} className="text-[#B45309]" />;
    default:
      return <Siren size={16} className="text-[#7C3AED]" />;
  }
}

interface EmergencyTabProps {
  savedNumbers: SavedNumberEntry[];
  lastVerifiedAt?: string;
  onSaveNumber: (entry: {
    label: string;
    phone: string;
    category?: string;
    notes?: string;
  }) => void;
}

export const EmergencyTab: React.FC<EmergencyTabProps> = ({
  savedNumbers,
  lastVerifiedAt,
  onSaveNumber,
}) => {
  const [selectedArea, setSelectedArea] = useState<'All Areas' | EmergencyArea>(
    'Postmasburg (8420)'
  );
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
        [
          entry.name,
          entry.area,
          entry.subArea || '',
          entry.address || '',
          entry.category,
          entry.phone,
          entry.altPhone,
          entry.hours,
          entry.description,
          entry.searchKeywords,
        ],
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
        [
          a.name,
          a.area,
          a.subArea || '',
          a.address || '',
          a.category,
          a.phone,
          a.description,
          a.searchKeywords,
        ],
        trimmed,
        a.category
      );
      const sb = getSmartTextMatchScore(
        [
          b.name,
          b.area,
          b.subArea || '',
          b.address || '',
          b.category,
          b.phone,
          b.description,
          b.searchKeywords,
        ],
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

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Police & Security':
        return <ShieldAlert size={13} />;
      case 'Medical & Ambulance':
        return <HeartPulse size={13} />;
      case 'Fire & Disaster':
        return <Flame size={13} />;
      case 'Municipal & Faults':
        return <Wrench size={13} />;
      case 'Veterinary & Animal':
        return <PawPrint size={13} />;
      case 'Crisis & Helplines':
        return <Phone size={13} />;
      default:
        return null;
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 space-y-3">
      {/* Compact Emergency Quick-Dial Strip */}
      <div className="rounded-xl sm:rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] p-3 sm:p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
              <Siren size={17} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#7F1D1D] leading-tight truncate">
                Emergency — 8420 &amp; Area
              </h1>
              <p className="text-[11px] sm:text-xs text-[#991B1B] leading-snug truncate">
                Tap to call · Busy? Dial SAPS{' '}
                <a href="tel:0533139300" className="underline font-semibold">
                  053 313 9300
                </a>
                {lastVerifiedAt ? ` · Verified ${lastVerifiedAt.slice(0, 10)}` : ''}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 sm:flex gap-1.5 sm:gap-2 shrink-0">
            <a
              href="tel:112"
              className="min-h-[36px] px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 shadow-sm whitespace-nowrap"
            >
              <Phone size={13} />
              <span>112 SOS</span>
            </a>
            <a
              href="tel:10111"
              className="min-h-[36px] px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-[#181A1B] hover:bg-black text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <ShieldAlert size={13} />
              <span>10111</span>
            </a>
            <a
              href="tel:10177"
              className="min-h-[36px] px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl bg-white border border-[#DC2626] text-[#B91C1C] hover:bg-[#FEE2E2] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <HeartPulse size={13} />
              <span>10177</span>
            </a>
          </div>
        </div>
      </div>

      {/* Compact Filters & Search */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-[#E5E3DC] p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
          {/* Area Chips (single scrollable row on mobile) */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {AREA_FILTERS.map((area) => {
              const active = selectedArea === area;
              const shortLabel =
                area === 'Postmasburg (8420)'
                  ? '8420 Local'
                  : area === 'Surrounding Areas'
                  ? 'Nearby'
                  : area === 'SA National'
                  ? 'National'
                  : 'All';
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => setSelectedArea(area)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#181A1B] text-white border-[#181A1B]'
                      : 'bg-[#FAF9F6] text-[#42464A] border-[#E2DFD7] hover:border-[#181A1B]'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>

          {/* Compact Search */}
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B7075]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search police, hospital, water..."
              className="w-full min-h-[34px] pl-8 pr-8 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-xs sm:text-sm text-[#181A1B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear emergency search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6B7075] hover:text-[#181A1B] cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Category Chips with Icons (single scrollable row on mobile) */}
        <div className="flex gap-1.5 overflow-x-auto pt-1.5 border-t border-[#F0EEE8] pb-0.5 sm:pb-0">
          {CATEGORY_FILTERS.map((cat) => {
            const active = selectedCategory === cat;
            const shortCat =
              cat === 'Police & Security'
                ? 'Police'
                : cat === 'Medical & Ambulance'
                ? 'Medical'
                : cat === 'Fire & Disaster'
                ? 'Fire'
                : cat === 'Municipal & Faults'
                ? 'Faults'
                : cat === 'Veterinary & Animal'
                ? 'Vet'
                : cat === 'Crisis & Helplines'
                ? 'Helplines'
                : 'All';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[30px] px-2.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                    : 'bg-white text-[#5E6266] border-[#E5E3DC] hover:border-[#1B5E3F]'
                }`}
              >
                {getCategoryIcon(cat)}
                <span>{shortCat}</span>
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
            const mapsUrl = entry.address ? getNativeDirectionsUrl(entry.address) : undefined;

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
                      {entry.area}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-[#181A1B]">
                      {entry.name}
                    </h2>
                    {entry.subArea && (
                      <p className="text-xs font-medium text-[#6B7075] mt-0.5">
                        Coverage: {entry.subArea}
                      </p>
                    )}

                    {/* Explicit Opening Hours Row for ALL Services */}
                    <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-xs font-medium text-[#2D3134]">
                      <Clock size={13} className="text-[#1B5E3F] shrink-0" />
                      <span>Hours: {entry.hours}</span>
                    </div>

                    {entry.address && (
                      <p className="text-xs font-medium text-[#42464A] mt-1.5 flex items-start gap-1.5">
                        <MapPin size={13} className="text-[#DC2626] shrink-0 mt-0.5" />
                        <span>{entry.address}</span>
                      </p>
                    )}

                    <p className="text-sm text-[#42464A] mt-1.5 leading-relaxed">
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
                        : 'bg-[#1B5E3F] hover:bg-[#154A31] text-white'
                    }`}
                  >
                    <Phone size={15} />
                    <span>Call {entry.phone}</span>
                  </a>

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3.5 rounded-xl bg-[#0B2948] hover:bg-[#071D34] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      title={`Get directions to ${entry.address}`}
                    >
                      <Navigation size={14} />
                      <span>Directions</span>
                    </a>
                  )}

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
