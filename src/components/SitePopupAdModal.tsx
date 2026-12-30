import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

export interface PendingExternalAction {
  kind: 'link';
  href: string;
  target?: '_blank';
  label?: string;
}

export interface SitePopupAdModalProps {
  open: boolean;
  pendingLink?: PendingExternalAction | null;
  onContinue: () => void;
  onCancel: () => void;
}

/**
 * Crisp inline visual scenes so residents immediately grasp all 4 safe-dealing
 * habits at a glance without having to read paragraphs of warning text.
 */
const DaylightMeetGraphic: React.FC = () => (
  <svg viewBox="0 0 160 88" className="w-full h-[76px] sm:h-[84px]" aria-hidden="true">
    <rect x="0" y="0" width="160" height="88" rx="12" fill="#EBF6FF" />
    {/* Sun */}
    <circle cx="130" cy="24" r="11" fill="#FBBF24" />
    <g stroke="#F59E0B" strokeWidth="2" strokeLinecap="round">
      <line x1="130" y1="7" x2="130" y2="10" />
      <line x1="130" y1="38" x2="130" y2="41" />
      <line x1="113" y1="24" x2="116" y2="24" />
      <line x1="144" y1="24" x2="147" y2="24" />
      <line x1="118" y1="12" x2="120" y2="14" />
      <line x1="140" y1="34" x2="142" y2="36" />
    </g>
    {/* Ground */}
    <rect x="0" y="64" width="160" height="24" rx="0" fill="#D9F0E1" />
    {/* Public shopfront */}
    <rect x="18" y="34" width="46" height="32" rx="4" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
    <path d="M14 35 L20 25 H62 L68 35 Z" fill="#1B5E3F" />
    <rect x="26" y="42" width="14" height="12" rx="2" fill="#BAE6FD" />
    <rect x="46" y="44" width="12" height="22" rx="2" fill="#E2E8F0" />
    {/* Two people meeting */}
    <circle cx="94" cy="41" r="6" fill="#0F172A" />
    <path d="M85 64 C85 52, 103 52, 103 64 Z" fill="#1B5E3F" />
    <circle cx="116" cy="41" r="6" fill="#0F172A" />
    <path d="M107 64 C107 52, 125 52, 125 64 Z" fill="#0369A1" />
    {/* Map pin badge */}
    <circle cx="105" cy="24" r="8" fill="#1B5E3F" />
    <path d="M101.5 24 L104 26.5 L108.5 21.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

const InspectFirstGraphic: React.FC = () => (
  <svg viewBox="0 0 160 88" className="w-full h-[76px] sm:h-[84px]" aria-hidden="true">
    <rect x="0" y="0" width="160" height="88" rx="12" fill="#EEF7F1" />
    {/* Item box */}
    <rect x="36" y="29" width="46" height="40" rx="6" fill="#FDE68A" stroke="#D97706" strokeWidth="1.8" />
    <path d="M36 42 H82" stroke="#D97706" strokeWidth="1.6" />
    <rect x="54" y="29" width="10" height="13" fill="#F59E0B" opacity="0.65" />
    {/* Magnifying glass */}
    <circle cx="79" cy="44" r="15" fill="#FFFFFF" fillOpacity="0.92" stroke="#1B5E3F" strokeWidth="3.5" />
    <line x1="90" y1="55" x2="101" y2="66" stroke="#1B5E3F" strokeWidth="4" strokeLinecap="round" />
    <path d="M72.5 44 L77 48.5 L86 39.5" stroke="#1B5E3F" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    {/* Crossed-out upfront deposit coin */}
    <circle cx="122" cy="30" r="13" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2" />
    <text x="122" y="34" textAnchor="middle" fontSize="13" fontWeight="700" fill="#475569">
      R
    </text>
    <line x1="113" y1="21" x2="131" y2="39" stroke="#E11D48" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

const VerifyBankGraphic: React.FC = () => (
  <svg viewBox="0 0 160 88" className="w-full h-[76px] sm:h-[84px]" aria-hidden="true">
    <rect x="0" y="0" width="160" height="88" rx="12" fill="#F1F5F9" />
    {/* Real Bank App Phone */}
    <rect x="36" y="14" width="38" height="62" rx="7" fill="#0F172A" />
    <rect x="40" y="20" width="30" height="46" rx="3" fill="#FFFFFF" />
    <rect x="44" y="25" width="22" height="5" rx="2" fill="#1B5E3F" />
    <rect x="44" y="34" width="16" height="3" rx="1.5" fill="#CBD5E1" />
    <circle cx="55" cy="51" r="9" fill="#DCFCE7" />
    <path d="M51 51 L54 54 L59.5 48" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    {/* Fake EFT screenshot crossed out */}
    <rect x="92" y="24" width="34" height="44" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 2" />
    <rect x="98" y="32" width="22" height="3.5" rx="1.5" fill="#94A3B8" />
    <rect x="98" y="39" width="16" height="3" rx="1.5" fill="#CBD5E1" />
    <rect x="98" y="46" width="20" height="3" rx="1.5" fill="#CBD5E1" />
    <circle cx="122" cy="24" r="10" fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.8" />
    <path d="M118.5 20.5 L125.5 27.5 M125.5 20.5 L118.5 27.5" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

const ReportScamGraphic: React.FC = () => (
  <svg viewBox="0 0 160 88" className="w-full h-[76px] sm:h-[84px]" aria-hidden="true">
    <rect x="0" y="0" width="160" height="88" rx="12" fill="#FEF6EC" />
    {/* Protective Shield */}
    <path
      d="M78 14 L106 24 V44 C106 60 92 70 78 75 C64 70 50 60 50 44 V24 Z"
      fill="#FFFFFF"
      stroke="#1B5E3F"
      strokeWidth="2.5"
    />
    {/* Flag inside shield */}
    <line x1="69" y1="30" x2="69" y2="57" stroke="#181A1B" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M70 31 H91 L86 38 L91 45 H70 Z" fill="#D97706" />
    {/* Check badge */}
    <circle cx="110" cy="60" r="10" fill="#1B5E3F" stroke="#FFFFFF" strokeWidth="2" />
    <path d="M106 60 L109 63 L114.5 57" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

const VISUAL_TIPS = [
  {
    id: 'daylight',
    title: 'Meet in daylight',
    caption: 'Busy public spots',
    graphic: <DaylightMeetGraphic />,
  },
  {
    id: 'inspect',
    title: 'See it first',
    caption: 'No upfront deposits',
    graphic: <InspectFirstGraphic />,
  },
  {
    id: 'bank',
    title: 'Check your bank',
    caption: 'Ignore EFT screenshots',
    graphic: <VerifyBankGraphic />,
  },
  {
    id: 'report',
    title: 'Tap Report anytime',
    caption: 'We ban scammers fast',
    graphic: <ReportScamGraphic />,
  },
];

export const SitePopupAdModal: React.FC<SitePopupAdModalProps> = ({
  open,
  pendingLink,
  onContinue,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Quick safe-dealing tips"
      onClick={onCancel}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Calm, friendly header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E5E3DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-center justify-center shrink-0">
              <ShieldCheck size={19} className="text-[#1B5E3F]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#181A1B] leading-tight">
                Quick safe-dealing tips
              </h2>
              <p className="text-xs text-[#5E6266]">
                Shown once · 4 easy habits for 8420 deals
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] bg-white hover:bg-[#F3F2EE] text-[#42464A] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close safety tips"
          >
            <X size={17} />
          </button>
        </div>

        {/* 2×2 Visual Illustration Grid */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {VISUAL_TIPS.map((tip) => (
              <div
                key={tip.id}
                className="rounded-xl border border-[#ECEAE3] bg-[#FCFBF9] p-2 sm:p-2.5 flex flex-col gap-2 text-center"
              >
                <div className="overflow-hidden rounded-lg">{tip.graphic}</div>
                <div className="space-y-0.5 pb-0.5">
                  <p className="font-display text-xs sm:text-sm font-bold text-[#181A1B] leading-tight">
                    {tip.title}
                  </p>
                  <p className="text-[11px] text-[#5E6266] leading-tight">{tip.caption}</p>
                </div>
              </div>
            ))}
          </div>

          {pendingLink?.kind === 'link' ? (
            <a
              href={pendingLink.href}
              target={pendingLink.target}
              rel={pendingLink.target === '_blank' ? 'noopener noreferrer' : undefined}
              onClick={onContinue}
              className="w-full min-h-[46px] px-5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              Got it — Continue
            </a>
          ) : (
            <button
              type="button"
              onClick={onContinue}
              className="w-full min-h-[46px] px-5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              Got it — Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
