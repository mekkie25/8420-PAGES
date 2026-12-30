import React, { useState } from 'react';
import { CheckCircle2, Download, Monitor, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

type PlatformId = 'ios' | 'android' | 'samsung' | 'desktop';

interface InstallAppGuideModalProps {
  open: boolean;
  onClose: () => void;
}

function detectDefaultPlatform(): PlatformId {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/SamsungBrowser/i.test(ua)) return 'samsung';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

/* Crisp inline visual phone/desktop tutorials showing exactly where to tap */
const IOSVisualStep1: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    <rect x="44" y="16" width="92" height="58" rx="6" fill="#F8FAFC" />
    <rect x="52" y="24" width="48" height="6" rx="3" fill="#1B5E3F" opacity="0.85" />
    <rect x="52" y="36" width="76" height="5" rx="2.5" fill="#CBD5E1" />
    <rect x="52" y="46" width="60" height="5" rx="2.5" fill="#E2E8F0" />
    {/* Bottom Safari toolbar */}
    <rect x="44" y="79" width="92" height="20" rx="5" fill="#F1F5F9" />
    {/* Share icon highlighted */}
    <circle cx="90" cy="89" r="10" fill="#1B5E3F" />
    <path d="M90 92 V84 M87 86.5 L90 83.5 L93 86.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <rect x="86" y="88" width="8" height="5.5" rx="1" stroke="#FFFFFF" strokeWidth="1.4" fill="none" />
    {/* Pointer ring */}
    <circle cx="90" cy="89" r="14" fill="none" stroke="#1B5E3F" strokeWidth="1.5" strokeDasharray="3 2" />
  </svg>
);

const IOSVisualStep2: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    <rect x="42" y="24" width="96" height="72" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
    <rect x="50" y="34" width="80" height="14" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
    <rect x="56" y="39" width="44" height="4" rx="2" fill="#CBD5E1" />
    {/* Highlighted "Add to Home Screen" row */}
    <rect x="48" y="53" width="84" height="20" rx="6" fill="#EEF5F0" stroke="#1B5E3F" strokeWidth="1.8" />
    <rect x="55" y="58" width="10" height="10" rx="2.5" stroke="#1B5E3F" strokeWidth="1.5" fill="#FFFFFF" />
    <path d="M60 60.5 V65.5 M57.5 63 H62.5" stroke="#1B5E3F" strokeWidth="1.5" strokeLinecap="round" />
    <text x="70" y="66" fontSize="6.8" fontWeight="700" fill="#181A1B">
      Add to Home Screen
    </text>
    <rect x="50" y="78" width="80" height="12" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
  </svg>
);

const AndroidVisualStep1: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    {/* Chrome top bar */}
    <rect x="40" y="13" width="100" height="20" rx="6" fill="#F1F5F9" />
    <rect x="48" y="19" width="60" height="8" rx="4" fill="#FFFFFF" stroke="#CBD5E1" />
    <text x="54" y="25" fontSize="5.5" fontWeight="600" fill="#475569">
      8420.pages.dev
    </text>
    {/* Three vertical dots highlighted */}
    <circle cx="128" cy="23" r="10" fill="#1B5E3F" />
    <circle cx="128" cy="18.5" r="1.4" fill="#FFFFFF" />
    <circle cx="128" cy="23" r="1.4" fill="#FFFFFF" />
    <circle cx="128" cy="27.5" r="1.4" fill="#FFFFFF" />
    <circle cx="128" cy="23" r="14" fill="none" stroke="#1B5E3F" strokeWidth="1.5" strokeDasharray="3 2" />
    {/* Page body */}
    <rect x="46" y="42" width="52" height="7" rx="3" fill="#1B5E3F" opacity="0.8" />
    <rect x="46" y="55" width="88" height="36" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
  </svg>
);

const AndroidVisualStep2: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    {/* Chrome dropdown menu */}
    <rect x="52" y="18" width="88" height="74" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
    <rect x="60" y="27" width="50" height="4" rx="2" fill="#CBD5E1" />
    <rect x="60" y="38" width="60" height="4" rx="2" fill="#E2E8F0" />
    {/* Highlighted "Install app" row */}
    <rect x="57" y="48" width="78" height="22" rx="6" fill="#EEF5F0" stroke="#1B5E3F" strokeWidth="1.8" />
    <path d="M67 54 V62 M64 59.5 L67 62.5 L70 59.5" stroke="#1B5E3F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <text x="76" y="61.5" fontSize="7" fontWeight="700" fill="#181A1B">
      Install / Add to Home
    </text>
    <rect x="60" y="77" width="52" height="4" rx="2" fill="#E2E8F0" />
  </svg>
);

const SamsungVisualStep1: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    <rect x="44" y="16" width="92" height="58" rx="6" fill="#F8FAFC" />
    <rect x="52" y="26" width="54" height="6" rx="3" fill="#1B5E3F" opacity="0.85" />
    <rect x="52" y="38" width="74" height="5" rx="2.5" fill="#CBD5E1" />
    {/* Bottom Samsung Internet toolbar */}
    <rect x="44" y="79" width="92" height="20" rx="5" fill="#F1F5F9" />
    <line x1="56" y1="89" x2="64" y2="89" stroke="#64748B" strokeWidth="1.8" strokeLinecap="round" />
    {/* Three horizontal menu bars highlighted on bottom-right */}
    <circle cx="122" cy="89" r="10" fill="#1B5E3F" />
    <line x1="117.5" y1="86" x2="126.5" y2="86" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="117.5" y1="89" x2="126.5" y2="89" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="117.5" y1="92" x2="126.5" y2="92" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const DesktopVisualStep: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="14" y="10" width="152" height="82" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
    {/* Address bar */}
    <rect x="22" y="18" width="136" height="18" rx="6" fill="#F1F5F9" />
    <text x="32" y="30" fontSize="6.5" fontWeight="600" fill="#475569">
      https://8420.pages.dev
    </text>
    {/* Install icon in right side of address bar */}
    <circle cx="144" cy="27" r="9" fill="#1B5E3F" />
    <path d="M144 22.5 V29.5 M141.5 27.5 L144 30 L146.5 27.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <line x1="140.5" y1="31.5" x2="147.5" y2="31.5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
    {/* Screen area */}
    <rect x="24" y="44" width="132" height="38" rx="6" fill="#F8FAFC" stroke="#E2E8F0" />
    <rect x="34" y="54" width="58" height="7" rx="3" fill="#1B5E3F" opacity="0.85" />
    <rect x="34" y="66" width="84" height="5" rx="2.5" fill="#CBD5E1" />
    {/* Stand */}
    <path d="M76 92 H104 L108 102 H72 Z" fill="#CBD5E1" />
  </svg>
);

const HomeIconBadgeGraphic: React.FC = () => (
  <svg viewBox="0 0 180 110" className="w-full h-[96px]" aria-hidden="true">
    <rect x="34" y="6" width="112" height="98" rx="14" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
    {/* App grid */}
    <rect x="48" y="20" width="22" height="22" rx="6" fill="#CBD5E1" />
    <rect x="79" y="20" width="22" height="22" rx="6" fill="#1B5E3F" />
    <text x="90" y="34" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FFFFFF">
      8420
    </text>
    <rect x="79" y="20" width="22" height="22" rx="6" fill="none" stroke="#15803D" strokeWidth="2" />
    <text x="90" y="49" textAnchor="middle" fontSize="5.6" fontWeight="700" fill="#181A1B">
      8420 Pages
    </text>
    <rect x="110" y="20" width="22" height="22" rx="6" fill="#CBD5E1" />
    <rect x="48" y="58" width="22" height="22" rx="6" fill="#E2E8F0" />
    <rect x="79" y="58" width="22" height="22" rx="6" fill="#E2E8F0" />
    <rect x="110" y="58" width="22" height="22" rx="6" fill="#E2E8F0" />
    <circle cx="101" cy="20" r="7" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.5" />
    <path d="M98 20 L100 22 L104 18" stroke="#15803D" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

const PLATFORM_GUIDES: Record<
  PlatformId,
  {
    label: string;
    browserNote: string;
    steps: Array<{ title: string; caption: string; graphic: React.ReactNode }>;
  }
> = {
  ios: {
    label: 'iPhone / iPad',
    browserNote: 'Open in Safari for the easiest install.',
    steps: [
      {
        title: '1. Tap Share',
        caption: 'Bottom bar in Safari',
        graphic: <IOSVisualStep1 />,
      },
      {
        title: '2. Add to Home Screen',
        caption: 'Scroll down & tap Add',
        graphic: <IOSVisualStep2 />,
      },
      {
        title: '3. Open in one tap',
        caption: 'Icon appears on your phone',
        graphic: <HomeIconBadgeGraphic />,
      },
    ],
  },
  android: {
    label: 'Android',
    browserNote: 'Works best in Google Chrome.',
    steps: [
      {
        title: '1. Tap the 3 dots',
        caption: 'Top-right corner of Chrome',
        graphic: <AndroidVisualStep1 />,
      },
      {
        title: '2. Tap Install App',
        caption: 'Or "Add to Home screen"',
        graphic: <AndroidVisualStep2 />,
      },
      {
        title: '3. Open in one tap',
        caption: 'Icon appears on your phone',
        graphic: <HomeIconBadgeGraphic />,
      },
    ],
  },
  samsung: {
    label: 'Samsung',
    browserNote: 'For Samsung Internet browser users.',
    steps: [
      {
        title: '1. Tap the 3 lines',
        caption: 'Bottom-right menu button',
        graphic: <SamsungVisualStep1 />,
      },
      {
        title: '2. Add page to Home',
        caption: 'Choose "Home screen"',
        graphic: <AndroidVisualStep2 />,
      },
      {
        title: '3. Open in one tap',
        caption: 'Icon appears on your phone',
        graphic: <HomeIconBadgeGraphic />,
      },
    ],
  },
  desktop: {
    label: 'Computer',
    browserNote: 'Works in Chrome or Microsoft Edge.',
    steps: [
      {
        title: '1. Click Install icon',
        caption: 'Right side of address bar',
        graphic: <DesktopVisualStep />,
      },
      {
        title: '2. Click Install',
        caption: 'Opens like a desktop app',
        graphic: <HomeIconBadgeGraphic />,
      },
    ],
  },
};

export const InstallAppGuideModal: React.FC<InstallAppGuideModalProps> = ({
  open,
  onClose,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [platform, setPlatform] = useState<PlatformId>(() => detectDefaultPlatform());

  if (!open) return null;

  const guide = PLATFORM_GUIDES[platform];

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Install 8420 Pages web app"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E5E3DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-center justify-center shrink-0">
              <Smartphone size={19} className="text-[#1B5E3F]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#181A1B] leading-tight">
                Add 8420 Pages as an App
              </h2>
              <p className="text-xs text-[#5E6266]">
                No App Store needed · Uses almost no storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] bg-white hover:bg-[#F3F2EE] text-[#42464A] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close install guide"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {isInstalled && (
            <div className="p-3 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-xs font-semibold text-[#1B5E3F] flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>8420 Pages is already installed on this device!</span>
            </div>
          )}

          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={async () => {
                await install();
                onClose();
              }}
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download size={17} />
              <span>Install 8420 Pages Now (One Tap)</span>
            </button>
          )}

          {/* Device tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(['ios', 'android', 'samsung', 'desktop'] as PlatformId[]).map((id) => {
              const active = platform === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlatform(id)}
                  className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-[#181A1B] text-white border-[#181A1B]'
                      : 'bg-[#FAF9F6] text-[#42464A] border-[#E5E3DC] hover:border-[#1B5E3F]'
                  }`}
                >
                  {id === 'desktop' ? <Monitor size={13} /> : <Smartphone size={13} />}
                  <span>{PLATFORM_GUIDES[id].label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[#5E6266]">{guide.browserNote}</p>

          {/* Visual step cards */}
          <div
            className={`grid gap-2.5 sm:gap-3 ${
              guide.steps.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {guide.steps.map((step) => (
              <div
                key={step.title}
                className="rounded-xl border border-[#ECEAE3] bg-[#FCFBF9] p-2.5 flex flex-col gap-2 text-center"
              >
                <div className="overflow-hidden rounded-lg">{step.graphic}</div>
                <div className="space-y-0.5">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#181A1B]">
                    {step.title}
                  </p>
                  <p className="text-[11px] text-[#5E6266]">{step.caption}</p>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] px-4 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-sm font-semibold text-[#181A1B] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
