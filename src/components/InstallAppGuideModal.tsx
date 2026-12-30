import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Menu,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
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

/* Realistic HTML/Tailwind UI snippets matching what users ACTUALLY see on their phone/computer.
   All descriptive text sits cleanly outside the visual frame — zero overlap. */

const IOSStep1Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F2F2F7] border border-[#D1D1D6] flex flex-col justify-end p-2.5 overflow-hidden">
    <div className="w-full rounded-xl bg-white border border-[#E5E5EA] px-2.5 py-2 flex items-center justify-between text-[#007AFF] shadow-xs">
      <ChevronLeft size={16} className="opacity-50" />
      <ChevronRight size={16} className="opacity-30" />
      <div className="w-9 h-9 rounded-full bg-[#1B5E3F] text-white flex items-center justify-center ring-4 ring-[#1B5E3F]/20">
        <Share size={16} />
      </div>
      <BookOpen size={15} className="opacity-50" />
      <Copy size={14} className="opacity-50" />
    </div>
  </div>
);

const IOSStep2Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F2F2F7] border border-[#D1D1D6] flex flex-col justify-center p-2.5 gap-1.5 overflow-hidden">
    <div className="h-3 w-2/3 rounded bg-[#E5E5EA] mx-auto" />
    <div className="w-full rounded-xl bg-white border-2 border-[#1B5E3F] px-3 py-2 flex items-center justify-between gap-2 shadow-xs">
      <span className="text-[11px] font-semibold text-[#181A1B] truncate">Add to Home Screen</span>
      <PlusSquare size={16} className="text-[#1B5E3F] shrink-0" />
    </div>
    <div className="h-3 w-1/2 rounded bg-[#E5E5EA] mx-auto" />
  </div>
);

const IOSStep3Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F2F2F7] border border-[#D1D1D6] flex flex-col justify-between p-2.5 overflow-hidden">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#007AFF] font-medium">Cancel</span>
      <span className="font-semibold text-[#181A1B]">Add to Home</span>
      <span className="px-2 py-0.5 rounded-md bg-[#007AFF] text-white font-bold">Add</span>
    </div>
    <div className="flex items-center gap-2 bg-white rounded-xl px-2.5 py-2 border border-[#E5E5EA]">
      <div className="w-8 h-8 rounded-lg bg-[#1B5E3F] text-white font-display font-extrabold text-[10px] flex items-center justify-center shrink-0">
        8420
      </div>
      <div className="min-w-0 text-left">
        <p className="text-[11px] font-bold text-[#181A1B] leading-tight truncate">8420 Pages</p>
        <p className="text-[9px] text-[#6B7075] leading-tight truncate">8420.pages.dev</p>
      </div>
    </div>
  </div>
);

const AndroidStep1Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F1F3F4] border border-[#DADCE0] flex flex-col justify-start p-2.5 gap-2 overflow-hidden">
    <div className="w-full rounded-xl bg-white border border-[#DADCE0] px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-xs">
      <div className="flex-1 rounded-full bg-[#F1F3F4] px-2.5 py-1 text-[10px] text-[#3C4043] font-medium truncate text-left">
        8420.pages.dev
      </div>
      <div className="w-8 h-8 rounded-full bg-[#1B5E3F] text-white flex items-center justify-center shrink-0 ring-4 ring-[#1B5E3F]/20">
        <MoreVertical size={16} />
      </div>
    </div>
    <div className="h-4 w-3/4 rounded bg-[#E8EAED] mx-auto" />
  </div>
);

const AndroidStep2Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F1F3F4] border border-[#DADCE0] flex flex-col justify-center p-2.5 gap-1.5 overflow-hidden">
    <div className="h-3 w-1/2 rounded bg-[#E0E3E7]" />
    <div className="w-full rounded-xl bg-white border-2 border-[#1B5E3F] px-3 py-2 flex items-center gap-2 shadow-xs">
      <Download size={15} className="text-[#1B5E3F] shrink-0" />
      <span className="text-[11px] font-semibold text-[#181A1B] truncate">Install app</span>
    </div>
    <div className="h-3 w-2/3 rounded bg-[#E0E3E7]" />
  </div>
);

const SamsungStep1Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F5F5F7] border border-[#D8D8DF] flex flex-col justify-end p-2.5 overflow-hidden">
    <div className="w-full rounded-xl bg-white border border-[#E5E5EA] px-3 py-2 flex items-center justify-between text-[#4B5563] shadow-xs">
      <ChevronLeft size={15} className="opacity-45" />
      <ChevronRight size={15} className="opacity-30" />
      <BookOpen size={15} className="opacity-45" />
      <div className="w-9 h-9 rounded-full bg-[#1B5E3F] text-white flex items-center justify-center ring-4 ring-[#1B5E3F]/20">
        <Menu size={16} />
      </div>
    </div>
  </div>
);

const SamsungStep2Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F5F5F7] border border-[#D8D8DF] flex flex-col justify-center p-2.5 gap-1.5 overflow-hidden">
    <div className="w-full rounded-xl bg-white border border-[#E5E5EA] px-3 py-1.5 flex items-center justify-between">
      <span className="text-[10px] font-medium text-[#5E6266]">Add page to</span>
      <ChevronRight size={13} className="text-[#9CA3AF]" />
    </div>
    <div className="w-full rounded-xl bg-white border-2 border-[#1B5E3F] px-3 py-2 flex items-center gap-2 shadow-xs">
      <PlusSquare size={15} className="text-[#1B5E3F] shrink-0" />
      <span className="text-[11px] font-semibold text-[#181A1B]">Home screen</span>
    </div>
  </div>
);

const DesktopStep1Visual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#F1F3F4] border border-[#DADCE0] flex flex-col justify-center p-2.5 gap-2 overflow-hidden">
    <div className="w-full rounded-lg bg-white border border-[#DADCE0] px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-xs">
      <span className="text-[10px] text-[#3C4043] font-medium truncate">
        https://8420.pages.dev
      </span>
      <div className="w-8 h-8 rounded-full bg-[#1B5E3F] text-white flex items-center justify-center shrink-0 ring-4 ring-[#1B5E3F]/20">
        <Download size={15} />
      </div>
    </div>
    <div className="flex justify-end pr-1">
      <span className="text-[10px] font-semibold text-[#1B5E3F]">Right side of address bar</span>
    </div>
  </div>
);

const InstalledAppPreviewVisual: React.FC = () => (
  <div className="w-full h-[92px] rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-center justify-center gap-3 p-3">
    <div className="w-12 h-12 rounded-2xl bg-[#1B5E3F] text-white font-display font-extrabold text-sm flex items-center justify-center shadow-sm shrink-0">
      8420
    </div>
    <div className="text-left min-w-0">
      <p className="text-xs font-bold text-[#181A1B] leading-tight">8420 Pages</p>
      <p className="text-[11px] text-[#1B5E3F] font-semibold leading-tight mt-0.5 flex items-center gap-1">
        <CheckCircle2 size={12} />
        <span>Added &amp; ready</span>
      </p>
    </div>
  </div>
);

const PLATFORM_GUIDES: Record<
  PlatformId,
  {
    label: string;
    note: string;
    steps: Array<{ title: string; detail: string; visual: React.ReactNode }>;
  }
> = {
  ios: {
    label: 'iPhone / iPad',
    note: 'Open this site in Safari — Apple requires these 3 quick taps (websites cannot auto-install on iPhone).',
    steps: [
      {
        title: '1. Tap Share',
        detail: 'Square with arrow at the bottom of Safari',
        visual: <IOSStep1Visual />,
      },
      {
        title: '2. Add to Home Screen',
        detail: 'Scroll down in the Share menu',
        visual: <IOSStep2Visual />,
      },
      {
        title: '3. Tap Add',
        detail: 'Top-right corner to save the icon',
        visual: <IOSStep3Visual />,
      },
    ],
  },
  android: {
    label: 'Android',
    note: 'Use Google Chrome. If the one-tap button above is available, press it first!',
    steps: [
      {
        title: '1. Tap the 3 dots',
        detail: 'Top-right corner of Chrome',
        visual: <AndroidStep1Visual />,
      },
      {
        title: '2. Tap Install app',
        detail: 'Or “Add to Home screen”',
        visual: <AndroidStep2Visual />,
      },
      {
        title: '3. Tap Install',
        detail: '8420 Pages saves to your phone',
        visual: <InstalledAppPreviewVisual />,
      },
    ],
  },
  samsung: {
    label: 'Samsung',
    note: 'For Samsung Internet browser users.',
    steps: [
      {
        title: '1. Tap the 3 lines',
        detail: 'Bottom-right menu button',
        visual: <SamsungStep1Visual />,
      },
      {
        title: '2. Add page to Home',
        detail: 'Choose “Home screen”',
        visual: <SamsungStep2Visual />,
      },
      {
        title: '3. Tap Add',
        detail: '8420 Pages saves to your phone',
        visual: <InstalledAppPreviewVisual />,
      },
    ],
  },
  desktop: {
    label: 'Computer',
    note: 'Works in Google Chrome and Microsoft Edge.',
    steps: [
      {
        title: '1. Click the Install icon',
        detail: 'On the right side of the web address bar',
        visual: <DesktopStep1Visual />,
      },
      {
        title: '2. Click Install',
        detail: 'Opens in its own clean window',
        visual: <InstalledAppPreviewVisual />,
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
  const [installFeedback, setInstallFeedback] = useState('');

  if (!open) return null;

  const guide = PLATFORM_GUIDES[platform];

  const handleQuickInstall = async () => {
    setInstallFeedback('');
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        onClose();
      } else {
        setInstallFeedback('Follow the steps below to finish adding it to your home screen.');
      }
      return;
    }
    if (platform === 'ios') {
      setInstallFeedback('On iPhone/iPad, tap Share → Add to Home Screen using the 3 steps below.');
    } else {
      setInstallFeedback('Your browser didn’t show the auto-prompt — follow the quick steps below.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Add 8420 Pages to your home screen"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E5E3DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1B5E3F] text-white font-display font-extrabold text-[11px] flex items-center justify-center shrink-0">
              8420
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#181A1B] leading-tight">
                Add 8420 Pages to Home Screen
              </h2>
              <p className="text-xs text-[#5E6266]">
                Free · No App Store needed · Almost zero storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E5E3DC] bg-white hover:bg-[#F3F2EE] text-[#42464A] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close install guide"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {isInstalled ? (
            <div className="p-3 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-xs sm:text-sm font-semibold text-[#1B5E3F] flex items-center gap-2">
              <CheckCircle2 size={17} className="shrink-0" />
              <span>8420 Pages is already added to this device!</span>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleQuickInstall}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Download size={17} />
                <span>
                  {isInstallable
                    ? 'Install 8420 Pages Now (One Tap)'
                    : platform === 'ios'
                    ? 'How to Add on iPhone / iPad'
                    : 'Add 8420 Pages to Home Screen'}
                </span>
              </button>
              {installFeedback && (
                <p className="text-xs text-[#1B5E3F] font-medium text-center">{installFeedback}</p>
              )}
            </div>
          )}

          {/* Device selector tabs (40px+ Instagram-comfortable touch targets) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['ios', 'android', 'samsung', 'desktop'] as PlatformId[]).map((id) => {
              const active = platform === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPlatform(id);
                    setInstallFeedback('');
                  }}
                  className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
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

          <p className="text-xs text-[#5E6266] leading-relaxed">{guide.note}</p>

          {/* Clean step cards: visual frame on top, crisp text strictly below */}
          <div
            className={`grid gap-3 ${
              guide.steps.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {guide.steps.map((step) => (
              <div
                key={step.title}
                className="rounded-xl border border-[#E5E3DC] bg-[#FCFBF9] p-2.5 flex flex-col gap-2.5"
              >
                {step.visual}
                <div className="text-center space-y-0.5 px-0.5">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#181A1B] leading-tight">
                    {step.title}
                  </p>
                  <p className="text-[11px] text-[#5E6266] leading-snug">{step.detail}</p>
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
