import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Bug,
  Camera,
  Car,
  Droplets,
  Dumbbell,
  FileSpreadsheet,
  Flame,
  Hammer,
  Home,
  Laptop,
  Music,
  Paintbrush,
  PawPrint,
  Printer,
  Scale,
  Scissors,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  Truck,
  UtensilsCrossed,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';

import { AvatarShape, CoverFitMode } from '../types';

export const AVATAR_SHAPE_OPTIONS: Array<{ id: AvatarShape; label: string }> = [
  { id: 'square', label: 'Square' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'pentagon', label: 'Pentagon' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'octagon', label: 'Octagon' },
  { id: 'star', label: 'Star' },
  { id: 'shield', label: 'Shield' },
];

export function getAvatarShapeStyle(shape: AvatarShape = 'rounded'): {
  className: string;
  style?: React.CSSProperties;
} {
  switch (shape) {
    case 'square':
      return { className: 'rounded-sm' };
    case 'circle':
      return { className: 'rounded-full' };
    case 'pentagon':
      return {
        className: 'rounded-none',
        style: { clipPath: 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)' },
      };
    case 'hexagon':
      return {
        className: 'rounded-none',
        style: { clipPath: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)' },
      };
    case 'octagon':
      return {
        className: 'rounded-none',
        style: {
          clipPath:
            'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
        },
      };
    case 'star':
      return {
        className: 'rounded-none',
        style: {
          clipPath:
            'polygon(50% 0%, 62% 35%, 98% 35%, 69% 57%, 80% 93%, 50% 72%, 20% 93%, 31% 57%, 2% 35%, 38% 35%)',
        },
      };
    case 'shield':
      return {
        className: 'rounded-none',
        style: {
          clipPath: 'polygon(50% 0%, 96% 16%, 88% 72%, 50% 100%, 12% 72%, 4% 16%)',
        },
      };
    case 'rounded':
    default:
      return { className: 'rounded-xl' };
  }
}

interface AvatarProps {
  src: string;
  name: string;
  sizeClass?: string;
  shape?: AvatarShape;
}

export const ProviderAvatar: React.FC<AvatarProps> = ({
  src,
  name,
  sizeClass = 'w-14 h-14',
  shape = 'rounded',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const shapeInfo = getAvatarShapeStyle(shape);

  if (src.startsWith('avatar:')) {
    const [, initials = '84', bg = '#1B5E3F'] = src.split(':');
    return (
      <div
        className={`${sizeClass} ${shapeInfo.className} flex items-center justify-center text-white font-display font-semibold tracking-tight shrink-0 select-none`}
        style={{ backgroundColor: bg, ...shapeInfo.style }}
        aria-label={name}
      >
        <span className="text-sm md:text-lg">{initials.slice(0, 2).toUpperCase()}</span>
      </div>
    );
  }

  if (!src || imgFailed) {
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    return (
      <div
        className={`${sizeClass} ${shapeInfo.className} bg-[#1B5E3F] text-white flex items-center justify-center font-display font-semibold shrink-0 select-none`}
        style={shapeInfo.style}
        aria-label={name}
      >
        <span className="text-sm md:text-lg">{initials || '84'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} ${shapeInfo.className} object-cover bg-[#EFECE6] shrink-0 border border-black/8`}
      style={shapeInfo.style}
    />
  );
};

interface WorkPhotoProps {
  url: string;
  caption: string;
  aspectClass?: string;
  fitMode?: CoverFitMode;
}

export const SVG_PRESETS: Record<
  string,
  { bg: string; fg: string; accent: string; label: string; kind: string }
> = {
  'svg:plumbing-pipes': {
    bg: '#EEF4F1',
    fg: '#1B5E3F',
    accent: '#B45309',
    label: 'Copper & Valve Work',
    kind: 'plumbing',
  },
  'svg:plumbing-bathroom': {
    bg: '#EEF3F7',
    fg: '#1E4E68',
    accent: '#2B7A78',
    label: 'Bathroom Fitting',
    kind: 'plumbing',
  },
  'svg:plumbing-tank': {
    bg: '#EDF5F4',
    fg: '#1B5E3F',
    accent: '#0F766E',
    label: 'JoJo Tank & Pump',
    kind: 'plumbing',
  },
  'svg:bakery-cake': {
    bg: '#FDF0EE',
    fg: '#9B2226',
    accent: '#CA6702',
    label: 'Custom Celebration Cake',
    kind: 'bakery',
  },
  'svg:bakery-cupcakes': {
    bg: '#FAF3EC',
    fg: '#8C3D19',
    accent: '#D97706',
    label: 'Fresh Cupcakes',
    kind: 'bakery',
  },
  'svg:bakery-muffins': {
    bg: '#FBF5EC',
    fg: '#92400E',
    accent: '#B45309',
    label: 'Morning Muffins',
    kind: 'bakery',
  },
  'svg:bakery-bread': {
    bg: '#F7EFE3',
    fg: '#78350F',
    accent: '#A16207',
    label: 'Artisan Loaves & Bread',
    kind: 'bakery',
  },
  'svg:bakery-platters': {
    bg: '#F9F4EA',
    fg: '#78350F',
    accent: '#B45309',
    label: 'Tea & Koeksister Trays',
    kind: 'bakery',
  },
  'svg:bakery-catering': {
    bg: '#F8EFE8',
    fg: '#7C2D12',
    accent: '#B45309',
    label: 'Event Buffet Setup',
    kind: 'bakery',
  },
  'svg:electrical-solar': {
    bg: '#F1F5F9',
    fg: '#1E3A5F',
    accent: '#D97706',
    label: 'Inverter & Backup',
    kind: 'electrical',
  },
  'svg:electrical-lights': {
    bg: '#F5F4EE',
    fg: '#292524',
    accent: '#CA8A04',
    label: 'Security & Indoor Lighting',
    kind: 'electrical',
  },
  'svg:mechanic-brakes': {
    bg: '#F2F3F5',
    fg: '#27272A',
    accent: '#B45309',
    label: 'Suspension & Brakes',
    kind: 'mechanic',
  },
  'svg:mechanic-diagnostic': {
    bg: '#EEF1F4',
    fg: '#1E293B',
    accent: '#1B5E3F',
    label: 'Engine Diagnostic',
    kind: 'mechanic',
  },
  'svg:tutor-desk': {
    bg: '#EFF3F8',
    fg: '#2B4C7E',
    accent: '#1B5E3F',
    label: '1-on-1 Study Space',
    kind: 'tutor',
  },
  'svg:tutor-whiteboard': {
    bg: '#F2F5F2',
    fg: '#1B5E3F',
    accent: '#2B4C7E',
    label: 'Maths Practice Sheets',
    kind: 'tutor',
  },
  'svg:tutor-science': {
    bg: '#F4F1F8',
    fg: '#4338CA',
    accent: '#0F766E',
    label: 'Science Exam Prep',
    kind: 'tutor',
  },
  'svg:beauty-hair': {
    bg: '#FAF0F3',
    fg: '#831843',
    accent: '#B45309',
    label: 'Hair Styling & Braids',
    kind: 'beauty',
  },
  'svg:beauty-nails': {
    bg: '#FDF2F4',
    fg: '#9D174D',
    accent: '#BE185D',
    label: 'Gelish Manicure',
    kind: 'beauty',
  },
  'svg:beauty-studio': {
    bg: '#F6F3F0',
    fg: '#57534E',
    accent: '#9D174D',
    label: 'Clean Home Studio',
    kind: 'beauty',
  },
  'svg:cleaning-kitchen': {
    bg: '#EDF6F5',
    fg: '#115E59',
    accent: '#0284C7',
    label: 'Kitchen & Tile Shine',
    kind: 'cleaning',
  },
  'svg:cleaning-living': {
    bg: '#F2F6F3',
    fg: '#1B5E3F',
    accent: '#0F766E',
    label: 'Upholstery Deep Clean',
    kind: 'cleaning',
  },
  'svg:cleaning-windows': {
    bg: '#EFF6FA',
    fg: '#0369A1',
    accent: '#0D9488',
    label: 'Windows & Paving Wash',
    kind: 'cleaning',
  },
  'svg:photo-portrait': {
    bg: '#F4F2EE',
    fg: '#3F4E4F',
    accent: '#B45309',
    label: 'Golden Hour Portraits',
    kind: 'photo',
  },
  'svg:photo-event': {
    bg: '#F2F0F5',
    fg: '#4C1D95',
    accent: '#B45309',
    label: 'Local Event Coverage',
    kind: 'photo',
  },
  'svg:tax-office': {
    bg: '#EEF2F6',
    fg: '#1F3A52',
    accent: '#1B5E3F',
    label: 'Postmasburg Tax Desk',
    kind: 'tax',
  },
  'svg:tax-ledger': {
    bg: '#F1F4F2',
    fg: '#1B5E3F',
    accent: '#1F3A52',
    label: 'Monthly VAT & Books',
    kind: 'tax',
  },
  'svg:tax-certificate': {
    bg: '#F3F4F6',
    fg: '#1F2937',
    accent: '#1B5E3F',
    label: 'SARS & CIPC Clearance',
    kind: 'tax',
  },
  'svg:garden-irrigation': {
    bg: '#EEF5EF',
    fg: '#1B5E3F',
    accent: '#0284C7',
    label: 'Drip & Sprinkler Setup',
    kind: 'garden',
  },
  'svg:garden-trees': {
    bg: '#F2F4EC',
    fg: '#3F6212',
    accent: '#854D0E',
    label: 'Tree Pruning & Clean-Up',
    kind: 'garden',
  },
};

function renderPresetIcon(kind: string, color: string) {
  const props = { size: 32, style: { color }, strokeWidth: 1.75 };
  switch (kind) {
    case 'plumbing':
      return <Droplets {...props} />;
    case 'bakery':
      return <UtensilsCrossed {...props} />;
    case 'electrical':
      return <Zap {...props} />;
    case 'mechanic':
      return <Car {...props} />;
    case 'tutor':
      return <BookOpen {...props} />;
    case 'beauty':
      return <Scissors {...props} />;
    case 'cleaning':
      return <Sparkles {...props} />;
    case 'photo':
      return <Camera {...props} />;
    case 'tax':
      return <FileSpreadsheet {...props} />;
    case 'garden':
      return <Trees {...props} />;
    default:
      return <Wrench {...props} />;
  }
}

export const WorkPhotoTile: React.FC<WorkPhotoProps> = ({
  url,
  caption,
  aspectClass = 'aspect-[4/3]',
  fitMode = 'cover',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (url.startsWith('svg:') || !url || imgFailed) {
    const preset = SVG_PRESETS[url] || {
      bg: '#F3F2EE',
      fg: '#1B5E3F',
      accent: '#B45309',
      label: 'Completed Local Work',
      kind: 'default',
    };
    return (
      <div
        className={`${aspectClass} w-full rounded-xl overflow-hidden border border-black/8 flex flex-col justify-between p-4 relative`}
        style={{ backgroundColor: preset.bg }}
      >
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 rounded-lg bg-white/85 border border-black/6 flex items-center justify-center shadow-xs">
            {renderPresetIcon(preset.kind, preset.fg)}
          </div>
          <Sun size={18} style={{ color: preset.accent, opacity: 0.45 }} />
        </div>
        <div>
          <p
            className="text-xs font-medium tracking-tight opacity-75"
            style={{ color: preset.fg }}
          >
            {preset.label}
          </p>
          <p className="text-sm font-medium text-[#181A1B] line-clamp-2 mt-0.5 leading-snug">
            {caption}
          </p>
        </div>
      </div>
    );
  }

  if (fitMode === 'contain_border') {
    return (
      <div
        className={`${aspectClass} w-full rounded-xl overflow-hidden border border-black/8 bg-[#181A1B] relative flex items-center justify-center`}
      >
        <img
          src={url}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
        />
        <img
          src={url}
          alt={caption}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="relative z-10 max-w-full max-h-full object-contain p-1.5"
        />
      </div>
    );
  }

  return (
    <div
      className={`${aspectClass} w-full rounded-xl overflow-hidden border border-black/8 bg-[#EFECE6]`}
    >
      <img
        src={url}
        alt={caption}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('plumb')) return Droplets;
  if (lower.includes('solar')) return Sun;
  if (lower.includes('electr')) return Zap;
  if (lower.includes('bak') || lower.includes('cater') || lower.includes('food')) return UtensilsCrossed;
  if (lower.includes('tutor') || lower.includes('study')) return BookOpen;
  if (lower.includes('mech') || lower.includes('auto') || lower.includes('tyre')) return Car;
  if (lower.includes('beauty') || lower.includes('hair') || lower.includes('tailor')) return Scissors;
  if (lower.includes('clean')) return Sparkles;
  if (lower.includes('photo')) return Camera;
  if (lower.includes('tax') || lower.includes('account')) return FileSpreadsheet;
  if (lower.includes('garden')) return Trees;
  if (lower.includes('weld') || lower.includes('steel')) return Flame;
  if (lower.includes('build') || lower.includes('renovat') || lower.includes('carpent') || lower.includes('joiner')) return Hammer;
  if (lower.includes('paint')) return Paintbrush;
  if (lower.includes('roof') || lower.includes('gutter')) return Home;
  if (lower.includes('aircon') || lower.includes('refrig')) return Wind;
  if (lower.includes('appliance')) return Wrench;
  if (lower.includes('security') || lower.includes('cctv') || lower.includes('gate')) return ShieldCheck;
  if (lower.includes('it,') || lower.includes('phone') || lower.includes('wi-fi') || lower.includes('comput')) return Laptop;
  if (lower.includes('transport') || lower.includes('remov') || lower.includes('courier')) return Truck;
  if (lower.includes('pest')) return Bug;
  if (lower.includes('print') || lower.includes('sign')) return Printer;
  if (lower.includes('health') || lower.includes('fitness') || lower.includes('wellness')) return Dumbbell;
  if (lower.includes('pet')) return PawPrint;
  if (lower.includes('event') || lower.includes('sound')) return Music;
  if (lower.includes('legal')) return Scale;
  return Briefcase;
}
