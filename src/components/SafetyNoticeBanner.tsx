import React, { useState } from 'react';
import {
  Banknote,
  ChevronDown,
  ChevronUp,
  Flag,
  MapPin,
  ShieldCheck,
} from 'lucide-react';

export type SafetyNoticeVariant = 'marketplace' | 'product' | 'service' | 'chat' | 'sell';

interface SafetyNoticeBannerProps {
  variant: SafetyNoticeVariant;
  compact?: boolean;
  defaultExpanded?: boolean;
  onReportClick?: () => void;
}

export const BUYER_SAFETY_TIPS: string[] = [
  'Meet in busy, well-lit public spots during daylight.',
  'Bring a friend along for high-value items.',
  'Inspect and test items before paying — avoid upfront deposits or eWallet.',
  'Check serial numbers or vehicle papers where relevant.',
];

export const SELLER_SAFETY_TIPS: string[] = [
  'Wait for funds to clear inside your own bank app — ignore EFT screenshots.',
  'Be cautious of courier fee or overpayment refund requests.',
  'Never share banking PINs, card CVV numbers, or OTP codes.',
];

export const SERVICE_SAFETY_TIPS: string[] = [
  'Agree on the price, scope, and timeline in writing before work starts.',
  'Avoid large deposits before a tradesperson arrives or materials are delivered.',
  'Confirm the person arriving matches the business you booked.',
];

export const SafetyNoticeBanner: React.FC<SafetyNoticeBannerProps> = ({
  variant,
  compact = false,
  defaultExpanded = false,
  onReportClick,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const summaryText =
    variant === 'sell'
      ? 'Release items only once funds reflect in your bank app.'
      : variant === 'service'
      ? 'Agree quotes in writing & avoid large upfront deposits.'
      : variant === 'chat'
      ? 'Meet in public · No upfront deposits · Verify cleared EFTs.'
      : 'Meet in public daylight & inspect items before paying.';

  if (variant === 'chat') {
    return (
      <div className="px-3.5 py-2 bg-[#FAF9F6] border-b border-[#E5E3DC] text-[11px] text-[#5E6266]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck size={14} className="text-[#1B5E3F] shrink-0" />
            <span className="truncate">{summaryText}</span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-[11px] font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
          >
            <span>{expanded ? 'Hide' : 'Tips'}</span>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
        {expanded && (
          <div className="pt-2 mt-2 border-t border-[#ECEAE3] grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-[#42464A]">
            <ul className="space-y-1">
              <li className="font-semibold text-[#181A1B] inline-flex items-center gap-1">
                <MapPin size={12} className="text-[#1B5E3F]" />
                <span>Buyers</span>
              </li>
              {BUYER_SAFETY_TIPS.map((tip, i) => (
                <li key={i}>• {tip}</li>
              ))}
            </ul>
            <ul className="space-y-1">
              <li className="font-semibold text-[#181A1B] inline-flex items-center gap-1">
                <Banknote size={12} className="text-[#1B5E3F]" />
                <span>Sellers</span>
              </li>
              {SELLER_SAFETY_TIPS.map((tip, i) => (
                <li key={i}>• {tip}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] ${
        compact ? 'px-3.5 py-2.5' : 'p-3.5 sm:p-4'
      } text-[#42464A] space-y-2`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck size={16} className="text-[#1B5E3F] shrink-0" />
          <p className="text-xs font-medium text-[#2D3134]">{summaryText}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>{expanded ? 'Hide tips' : 'Safety tips'}</span>
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {onReportClick && (
            <button
              type="button"
              onClick={onReportClick}
              className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#B91C1C] hover:text-[#B91C1C] text-[#42464A] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Flag size={12} />
              <span>Report</span>
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="pt-2 border-t border-[#ECEAE3] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#42464A]">
          {variant !== 'service' ? (
            <>
              <div className="space-y-1">
                <p className="font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
                  <MapPin size={13} className="text-[#1B5E3F]" />
                  <span>For buyers</span>
                </p>
                <ul className="space-y-1 pl-4 list-disc">
                  {BUYER_SAFETY_TIPS.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
                  <Banknote size={13} className="text-[#1B5E3F]" />
                  <span>For sellers</span>
                </p>
                <ul className="space-y-1 pl-4 list-disc">
                  {SELLER_SAFETY_TIPS.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="space-y-1 md:col-span-2">
              <p className="font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-[#1B5E3F]" />
                <span>For service bookings</span>
              </p>
              <ul className="space-y-1 pl-4 list-disc">
                {SERVICE_SAFETY_TIPS.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
