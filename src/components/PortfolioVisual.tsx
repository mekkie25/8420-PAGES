import React, { useId, useState } from 'react';
import {
  Baby,
  BedDouble,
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
  HardHat,
  Home,
  Laptop,
  Music,
  Paintbrush,
  PawPrint,
  Printer,
  Scale,
  Scissors,
  ShieldCheck,
  Shirt,
  Snowflake,
  Sparkles,
  Sun,
  Trees,
  Truck,
  UtensilsCrossed,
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

export function renderAvatarShapeVectorElement(
  shape: AvatarShape = 'rounded',
  props: React.SVGProps<SVGElement> = {}
): React.ReactNode {
  switch (shape) {
    case 'square':
      return <rect x={3} y={3} width={94} height={94} rx={5} {...(props as React.SVGProps<SVGRectElement>)} />;
    case 'circle':
      return <circle cx={50} cy={50} r={47} {...(props as React.SVGProps<SVGCircleElement>)} />;
    case 'pentagon':
      return (
        <polygon
          points="50,3.5 96.5,37.5 78.5,95 21.5,95 3.5,37.5"
          {...(props as React.SVGProps<SVGPolygonElement>)}
        />
      );
    case 'hexagon':
      return (
        <polygon
          points="27,5.5 73,5.5 96.5,50 73,94.5 27,94.5 3.5,50"
          {...(props as React.SVGProps<SVGPolygonElement>)}
        />
      );
    case 'octagon':
      return (
        <polygon
          points="30.5,3.5 69.5,3.5 96.5,30.5 96.5,69.5 69.5,96.5 30.5,96.5 3.5,69.5 3.5,30.5"
          {...(props as React.SVGProps<SVGPolygonElement>)}
        />
      );
    case 'star':
      return (
        <polygon
          points="50,4 61.5,35.5 96,36 68,57 78,94 50,72 22,94 32,57 4,36 38.5,35.5"
          {...(props as React.SVGProps<SVGPolygonElement>)}
        />
      );
    case 'shield':
      return (
        <path
          d="M50 3.5 L93.5 17.5 C93.5 55.5 79.5 78.5 50 96.5 C20.5 78.5 6.5 55.5 6.5 17.5 Z"
          {...(props as React.SVGProps<SVGPathElement>)}
        />
      );
    case 'rounded':
    default:
      return <rect x={3} y={3} width={94} height={94} rx={22} {...(props as React.SVGProps<SVGRectElement>)} />;
  }
}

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
        style: { clipPath: 'polygon(50% 3.5%, 96.5% 37.5%, 78.5% 95%, 21.5% 95%, 3.5% 37.5%)' },
      };
    case 'hexagon':
      return {
        className: 'rounded-none',
        style: { clipPath: 'polygon(27% 5.5%, 73% 5.5%, 96.5% 50%, 73% 94.5%, 27% 94.5%, 3.5% 50%)' },
      };
    case 'octagon':
      return {
        className: 'rounded-none',
        style: {
          clipPath:
            'polygon(30.5% 3.5%, 69.5% 3.5%, 96.5% 30.5%, 96.5% 69.5%, 69.5% 96.5%, 30.5% 96.5%, 3.5% 69.5%, 3.5% 30.5%)',
        },
      };
    case 'star':
      return {
        className: 'rounded-none',
        style: {
          clipPath:
            'polygon(50% 4%, 61.5% 35.5%, 96% 36%, 68% 57%, 78% 94%, 50% 72%, 22% 94%, 32% 57%, 4% 36%, 38.5% 35.5%)',
        },
      };
    case 'shield':
      return {
        className: 'rounded-none',
        style: {
          clipPath: 'polygon(50% 3.5%, 93.5% 17.5%, 86% 68%, 50% 96.5%, 14% 68%, 6.5% 17.5%)',
        },
      };
    case 'rounded':
    default:
      return { className: 'rounded-xl' };
  }
}

export const AvatarShapePreviewIcon: React.FC<{
  shape: AvatarShape;
  active?: boolean;
}> = ({ shape, active = false }) => (
  <svg
    viewBox="0 0 100 100"
    className="w-4 h-4 shrink-0"
    aria-hidden="true"
  >
    {renderAvatarShapeVectorElement(shape, {
      fill: active ? '#FFFFFF' : '#1B5E3F',
      stroke: active ? '#1B5E3F' : '#181A1B',
      strokeWidth: 6,
      strokeLinejoin: 'round',
    })}
  </svg>
);

export const AvatarShapeCutoutOverlay: React.FC<{ shape: AvatarShape }> = ({ shape }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `avatar-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 100 100"
      className="pointer-events-none absolute inset-0 w-full h-full"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect x={0} y={0} width={100} height={100} fill="white" />
          <g transform="translate(6, 6) scale(0.88)">
            {renderAvatarShapeVectorElement(shape, { fill: 'black' })}
          </g>
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={100}
        height={100}
        fill="rgba(0,0,0,0.45)"
        mask={`url(#${maskId})`}
      />
      <g transform="translate(6, 6) scale(0.88)">
        {renderAvatarShapeVectorElement(shape, {
          fill: 'none',
          stroke: 'rgba(255,255,255,0.95)',
          strokeWidth: 2.8,
          strokeLinejoin: 'round',
        })}
      </g>
    </svg>
  );
};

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
  const clipUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const clipPathId = `avatar-clip-${clipUid}`;

  if (src.startsWith('avatar:')) {
    const [, initials = '84', bg = '#1B5E3F'] = src.split(':');
    return (
      <div className={`${sizeClass} shrink-0 select-none relative`} aria-label={name}>
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          {renderAvatarShapeVectorElement(shape, {
            fill: bg,
            stroke: 'rgba(24,26,27,0.28)',
            strokeWidth: 3.5,
            strokeLinejoin: 'round',
          })}
          <text
            x="50"
            y="54"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="34"
            fontWeight="700"
            fontFamily="inherit"
          >
            {initials.slice(0, 2).toUpperCase()}
          </text>
        </svg>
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
      <div className={`${sizeClass} shrink-0 select-none relative`} aria-label={name}>
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          {renderAvatarShapeVectorElement(shape, {
            fill: '#1B5E3F',
            stroke: 'rgba(24,26,27,0.28)',
            strokeWidth: 3.5,
            strokeLinejoin: 'round',
          })}
          <text
            x="50"
            y="54"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize="34"
            fontWeight="700"
            fontFamily="inherit"
          >
            {initials || '84'}
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className={`${sizeClass} shrink-0 relative`} title={name}>
      <svg viewBox="0 0 100 100" className="w-full h-full block" role="img" aria-label={name}>
        <defs>
          <clipPath id={clipPathId}>
            {renderAvatarShapeVectorElement(shape, {})}
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipPathId})`}>
          <rect x={0} y={0} width={100} height={100} fill="#EFECE6" />
          <image
            href={src}
            x={0}
            y={0}
            width={100}
            height={100}
            preserveAspectRatio="xMidYMid slice"
            onError={() => setImgFailed(true)}
          />
        </g>
        {renderAvatarShapeVectorElement(shape, {
          fill: 'none',
          stroke: 'rgba(24,26,27,0.34)',
          strokeWidth: 3.5,
          strokeLinejoin: 'round',
        })}
      </svg>
    </div>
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
        className={`${aspectClass === 'aspect-auto' ? 'min-h-[160px] max-h-[340px]' : aspectClass} w-full rounded-xl overflow-hidden border border-black/8 bg-[#181A1B] relative flex items-center justify-center`}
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
        className={
          aspectClass === 'aspect-auto'
            ? 'w-full h-auto max-h-[340px] object-contain mx-auto'
            : 'w-full h-full object-cover'
        }
      />
    </div>
  );
};

export const ServiceItemThumb: React.FC<{
  url: string;
  alt: string;
  sizeClass?: string;
}> = ({ url, alt, sizeClass = 'w-16 h-16 sm:w-20 sm:h-20' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!url) return null;

  if (url.startsWith('svg:') || imgFailed) {
    const preset = SVG_PRESETS[url] || {
      bg: '#F3F2EE',
      fg: '#1B5E3F',
      accent: '#B45309',
      label: alt,
      kind: 'default',
    };
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden border border-black/10 flex flex-col items-center justify-center p-1.5 shrink-0 select-none`}
        style={{ backgroundColor: preset.bg }}
        title={preset.label}
      >
        <div className="w-9 h-9 rounded-lg bg-white/90 border border-black/5 flex items-center justify-center shadow-2xs">
          {renderPresetIcon(preset.kind, preset.fg)}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#EFECE6] shrink-0`}
    >
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export interface CategoryIconProps {
  className?: string;
  style?: React.CSSProperties;
}

export const VehicleWrenchIcon: React.FC<CategoryIconProps> = ({ className = 'w-5 h-5', style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
    aria-hidden="true"
  >
    {/* Vehicle silhouette on left/bottom */}
    <path d="M2.5 14.5 4 10.2c.3-.8 1-1.2 1.8-1.2h5.9c.7 0 1.4.4 1.7 1l1.1 2.2h1.2c1 0 1.8.8 1.8 1.8v2.2h-1.6" />
    <path d="M2.5 14.5V17h2" />
    <circle cx="6.2" cy="17.2" r="1.7" />
    <circle cx="13.8" cy="17.2" r="1.7" />
    <path d="M8 17.2h4" />
    {/* Wrench overlay on top-right */}
    <path d="M20.6 4.4a2.6 2.6 0 0 1-3.3 3.3l-2.6 2.6a1 1 0 0 1-1.4-1.4l2.6-2.6a2.6 2.6 0 0 1 3.3-3.3l-1.5 1.5 1.4 1.4 1.5-1.5Z" />
  </svg>
);

export const BroomIcon: React.FC<CategoryIconProps> = ({ className = 'w-5 h-5', style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path d="M18.5 3.5 11.2 10.8" />
    <path d="M9.4 9.6 14.4 14.6" />
    <path d="M9.4 9.6 4.2 14.8c-.7.7-.6 1.8.1 2.5l2.4 2.4c.7.7 1.8.8 2.5.1l5.2-5.2" />
    <path d="m6.4 17.6 1.9-1.9" />
    <path d="m8.8 19.6 2.1-2.1" />
  </svg>
);

export function getCategoryIcon(category: string): React.ComponentType<CategoryIconProps> {
  const lower = category.toLowerCase();
  if (lower.includes('plumb')) return Droplets;
  if (lower.includes('solar')) return Sun;
  if (lower.includes('electr')) return Zap;
  if (lower.includes('bak') || lower.includes('cater') || lower.includes('food')) return UtensilsCrossed;
  if (lower.includes('tutor') || lower.includes('study')) return BookOpen;
  if (lower.includes('auto body') || lower.includes('tyre')) return Car;
  if (lower.includes('mech') || lower.includes('automotive') || lower.includes('car repair')) {
    return VehicleWrenchIcon;
  }
  if (lower.includes('tailor') || lower.includes('alteration')) return Shirt;
  if (lower.includes('beauty') || lower.includes('hair')) return Scissors;
  if (lower.includes('clean')) return BroomIcon;
  if (lower.includes('photo')) return Camera;
  if (lower.includes('tax') || lower.includes('account')) return FileSpreadsheet;
  if (lower.includes('garden')) return Trees;
  if (lower.includes('weld') || lower.includes('steel')) return Flame;
  if (lower.includes('build') || lower.includes('renovat')) return HardHat;
  if (lower.includes('carpent') || lower.includes('joiner')) return Hammer;
  if (lower.includes('paint') || lower.includes('waterproof')) return Paintbrush;
  if (lower.includes('roof') || lower.includes('gutter')) return Home;
  if (lower.includes('aircon') || lower.includes('refrig')) return Snowflake;
  if (lower.includes('appliance')) return Wrench;
  if (lower.includes('security') || lower.includes('cctv') || lower.includes('gate')) return ShieldCheck;
  if (lower.includes('it,') || lower.includes('phone') || lower.includes('wi-fi') || lower.includes('comput')) return Laptop;
  if (lower.includes('transport') || lower.includes('remov') || lower.includes('courier')) return Truck;
  if (lower.includes('pest')) return Bug;
  if (lower.includes('print') || lower.includes('sign')) return Printer;
  if (lower.includes('health') || lower.includes('fitness') || lower.includes('wellness')) return Dumbbell;
  if (lower.includes('child') || lower.includes('elder')) return Baby;
  if (lower.includes('pet')) return PawPrint;
  if (lower.includes('event') || lower.includes('decor') || lower.includes('sound')) return Music;
  if (lower.includes('b&b') || lower.includes('guest house') || lower.includes('accommodat') || lower.includes('lodge')) {
    return BedDouble;
  }
  if (lower.includes('legal') || lower.includes('consult')) return Scale;
  if (lower.includes('clean')) return Sparkles;
  return Briefcase;
}
