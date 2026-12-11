import { ColorSchemeId } from '../types';

export interface ColorSchemeDefinition {
  id: ColorSchemeId;
  name: string;
  tagline: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primarySoftBorder: string;
  accent: string;
  portalBg: string;
  portalBorder: string;
  surfaceBg: string;
  navStripBg: string;
  swatches: [string, string, string, string];
}

export const COLOR_SCHEMES: ColorSchemeDefinition[] = [
  {
    id: 'classic-green',
    name: 'Classic 8420 Green (Default)',
    tagline: 'Original botanical forest green with warm ivory surfaces.',
    primary: '#1B5E3F',
    primaryHover: '#154A31',
    primarySoft: '#EEF5F0',
    primarySoftBorder: '#C6DFCD',
    accent: '#D97706',
    portalBg: '#14281D',
    portalBorder: '#214230',
    surfaceBg: '#F9F9F7',
    navStripBg: '#FAF9F6',
    swatches: ['#1B5E3F', '#14281D', '#EEF5F0', '#D97706'],
  },
  {
    id: 'logo-navy-gold',
    name: '8420 Logo Navy & Gold',
    tagline: 'Deep ink navy and warm marigold gold inspired by your emblem.',
    primary: '#0B2948',
    primaryHover: '#071E36',
    primarySoft: '#EDF3FA',
    primarySoftBorder: '#BBD0E8',
    accent: '#D99B16',
    portalBg: '#0B2948',
    portalBorder: '#1A4069',
    surfaceBg: '#F7F8FB',
    navStripBg: '#F2F5FA',
    swatches: ['#0B2948', '#F5B82E', '#EDF3FA', '#1A4069'],
  },
  {
    id: 'coastal-teal',
    name: 'Coastal Ocean Teal',
    tagline: 'Crisp sea-glass teal with clean coastal sand neutrals.',
    primary: '#0F5C6E',
    primaryHover: '#0B4654',
    primarySoft: '#EAF6F8',
    primarySoftBorder: '#B6DCE3',
    accent: '#C88A1E',
    portalBg: '#0B3945',
    portalBorder: '#175261',
    surfaceBg: '#F7FAFA',
    navStripBg: '#F2F7F8',
    swatches: ['#0F5C6E', '#0B3945', '#EAF6F8', '#C88A1E'],
  },
  {
    id: 'karoo-terracotta',
    name: 'Warm Terracotta & Clay',
    tagline: 'Earthy Northern Cape terracotta paired with warm linen.',
    primary: '#8C3B2B',
    primaryHover: '#702D20',
    primarySoft: '#FDF1EE',
    primarySoftBorder: '#ECC8C0',
    accent: '#B45309',
    portalBg: '#3D1B14',
    portalBorder: '#5C2A20',
    surfaceBg: '#FAF8F5',
    navStripBg: '#F7F3EE',
    swatches: ['#8C3B2B', '#3D1B14', '#FDF1EE', '#B45309'],
  },
  {
    id: 'midnight-indigo',
    name: 'Midnight Slate & Indigo',
    tagline: 'Clean high-contrast indigo ink for modern directory clarity.',
    primary: '#312E81',
    primaryHover: '#252266',
    primarySoft: '#EEF2FF',
    primarySoftBorder: '#C7D2FE',
    accent: '#D97706',
    portalBg: '#1E1B4B',
    portalBorder: '#312E81',
    surfaceBg: '#F8F9FC',
    navStripBg: '#F3F5FA',
    swatches: ['#312E81', '#1E1B4B', '#EEF2FF', '#D97706'],
  },
];

export const COLOR_SCHEME_MAP: Record<ColorSchemeId, ColorSchemeDefinition> = COLOR_SCHEMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ColorSchemeId, ColorSchemeDefinition>
);

export function normalizeColorSchemeId(raw?: string | null): ColorSchemeId {
  if (raw && raw in COLOR_SCHEME_MAP) {
    return raw as ColorSchemeId;
  }
  return 'classic-green';
}

export function getColorSchemeDefinition(raw?: string | null): ColorSchemeDefinition {
  return COLOR_SCHEME_MAP[normalizeColorSchemeId(raw)];
}

export function applyColorSchemeToDocument(raw?: string | null): ColorSchemeDefinition {
  const def = getColorSchemeDefinition(raw);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = def.id;
    root.style.setProperty('--theme-primary', def.primary);
    root.style.setProperty('--theme-primary-hover', def.primaryHover);
    root.style.setProperty('--theme-primary-soft', def.primarySoft);
    root.style.setProperty('--theme-primary-soft-border', def.primarySoftBorder);
    root.style.setProperty('--theme-accent', def.accent);
    root.style.setProperty('--theme-portal-bg', def.portalBg);
    root.style.setProperty('--theme-portal-border', def.portalBorder);
    root.style.setProperty('--theme-surface-bg', def.surfaceBg);
    root.style.setProperty('--theme-nav-strip-bg', def.navStripBg);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', def.primary);
    }
  }
  return def;
}
