import React, { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Megaphone,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';

export interface SitePopupAdModalProps {
  open: boolean;
  monthlyPriceZar: number;
  onClose: () => void;
  onNavigateTrades: () => void;
  onOpenSaved: () => void;
  onListBusiness: () => void;
}

type NoticeSlideId = 'safety' | 'features' | 'howto' | 'promo';

export const SitePopupAdModal: React.FC<SitePopupAdModalProps> = ({
  open,
  monthlyPriceZar,
  onClose,
  onNavigateTrades,
  onOpenSaved,
  onListBusiness,
}) => {
  const [activeSlide, setActiveSlide] = useState<NoticeSlideId>('safety');

  if (!open) return null;

  const slides: Array<{
    id: NoticeSlideId;
    label: string;
    badge: string;
    title: string;
    description: string;
    bullets: string[];
    accentBg: string;
    accentBorder: string;
    accentText: string;
    icon: React.ReactNode;
    primaryCtaLabel: string;
    primaryCtaAction: () => void;
  }> = [
    {
      id: 'safety',
      label: 'Safety Warning',
      badge: 'Postmasburg Resident Alert',
      title: 'Stay Safe Before Paying Deposits',
      description:
        '8420 PAGES is an online advertising directory only. Protect yourself on every call-out or Buy & Sell deal in Postmasburg (8420).',
      bullets: [
        'Never pay large cash deposits upfront before materials arrive at your gate.',
        'Confirm every quote, scope, and timeline in writing before work begins.',
        'Verify the tradesperson or seller details and report any suspicious listings immediately.',
      ],
      accentBg: 'bg-[#FEF2F2]',
      accentBorder: 'border-[#FECACA]',
      accentText: 'text-[#991B1B]',
      icon: <ShieldAlert size={20} className="text-[#B91C1C]" />,
      primaryCtaLabel: 'Browse Local Trades Safely',
      primaryCtaAction: () => {
        onClose();
        onNavigateTrades();
      },
    },
    {
      id: 'features',
      label: 'New Features',
      badge: "What's New on 8420 PAGES",
      title: 'Saved Profiles, Numbers & Fast Loading Progress',
      description:
        'We upgraded 8420 PAGES with a dedicated Saved vault for bookmarking contacts and live progress indicators across every screen.',
      bullets: [
        'New Saved Tab: Bookmark local businesses, phone numbers, and Buy & Sell items for future use.',
        'Previous Engagements: Revisit your past messages, requests, and reviews in one place.',
        'Live Progress Screen: Track loading progress cleanly when navigating or searching.',
      ],
      accentBg: 'bg-[#EEF5F0]',
      accentBorder: 'border-[#C6DFCD]',
      accentText: 'text-[#1B5E3F]',
      icon: <Sparkles size={20} className="text-[#1B5E3F]" />,
      primaryCtaLabel: 'Open My Saved Vault',
      primaryCtaAction: () => {
        onClose();
        onOpenSaved();
      },
    },
    {
      id: 'howto',
      label: 'How to Use',
      badge: 'Quick Resident Guide',
      title: 'Find & Book a Local Business in 3 Steps',
      description:
        'Everything in Postmasburg (8420) is organised cleanly by trade category so you get help fast.',
      bullets: [
        '1. Describe what you need in the search bar or filter by trade category.',
        '2. Check ratings, price lists, and past work photos — or tap Save to keep the number handy.',
        '3. Book directly, message inside 8420 PAGES, or call during business hours.',
      ],
      accentBg: 'bg-[#F6F5F0]',
      accentBorder: 'border-[#E5E3DC]',
      accentText: 'text-[#181A1B]',
      icon: <BookOpen size={20} className="text-[#181A1B]" />,
      primaryCtaLabel: 'Start Searching Trades',
      primaryCtaAction: () => {
        onClose();
        onNavigateTrades();
      },
    },
    {
      id: 'promo',
      label: `Promo · R${monthlyPriceZar}/mo`,
      badge: 'For Local Businesses',
      title: `List Your Business on 8420 PAGES (R${monthlyPriceZar}/month)`,
      description:
        'Get your Postmasburg trade or service discovered by local homeowners, mines, and farms.',
      bullets: [
        `Monthly Directory Listing (R${monthlyPriceZar}/month): Full business profile with photo gallery, service price list, verified reviews, and direct booking inquiries.`,
        'Flexible Billing: Choose a 1-month one-off payment, automatic monthly renewal, or pay multiple months in advance.',
        'Free Buy & Sell Noticeboard: Post second-hand goods and local items for free.',
      ],
      accentBg: 'bg-[#FEF9EC]',
      accentBorder: 'border-[#FDE68A]',
      accentText: 'text-[#92400E]',
      icon: <Megaphone size={20} className="text-[#D97706]" />,
      primaryCtaLabel: 'List Your Business Now',
      primaryCtaAction: () => {
        onClose();
        onListBusiness();
      },
    },
  ];

  const current = slides.find((s) => s.id === activeSlide) || slides[0];

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="8420 PAGES Notice Board, Safety Tips & Promotions"
    >
      <div className="bg-white w-full max-w-xl rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#181A1B] text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9BE0B8]">
              <AlertTriangle size={14} className="text-[#EF4444]" />
              <span>8420 PAGES Community Noticeboard</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold mt-0.5">
              Safety Tips, Updates &amp; Local Promos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close notice popup"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FAF9F6] border-b border-[#E5E3DC] flex items-center gap-2 overflow-x-auto no-scrollbar">
          {slides.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSlide(s.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeSlide === s.id
                  ? 'bg-[#1B5E3F] text-white'
                  : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Active Notice Card */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className={`p-4 rounded-2xl border ${current.accentBg} ${current.accentBorder} space-y-2.5`}>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/90 flex items-center justify-center shrink-0 border border-black/5">
                {current.icon}
              </div>
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wide ${current.accentText}`}>
                  {current.badge}
                </p>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#181A1B]">
                  {current.title}
                </h3>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-[#2D3134] leading-relaxed">
              {current.description}
            </p>
          </div>

          <ul className="space-y-2">
            {current.bullets.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-[#2D3134] leading-relaxed"
              >
                <CheckCircle2 size={16} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={current.primaryCtaAction}
              className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>{current.primaryCtaLabel}</span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-[#181A1B] text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Bookmark size={14} className="hidden" />
              <span>Dismiss for Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
