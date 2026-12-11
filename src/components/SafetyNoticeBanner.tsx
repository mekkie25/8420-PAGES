import React, { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  ChevronUp,
  Flag,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export type SafetyNoticeVariant = 'marketplace' | 'product' | 'service' | 'chat' | 'sell';

interface SafetyNoticeBannerProps {
  variant: SafetyNoticeVariant;
  compact?: boolean;
  defaultExpanded?: boolean;
  onReportClick?: () => void;
}

export const BUYER_SAFETY_TIPS: string[] = [
  'Meet only in busy, well-lit public places during daylight (such as Postmasburg Town Centre, shopping centres, or busy petrol stations) — never go to isolated, dark, or sketchy areas.',
  'Bring a friend or family member along for high-value deals, and tell someone where you are going and who you are meeting.',
  'Never pay deposits, booking fees, holding fees, eWallet/CashSend, vouchers, or delivery fees upfront before seeing and inspecting the item in person.',
  'Ignore pressure tactics like "another buyer is coming right now, send a deposit to hold it" or prices that look suspiciously cheap.',
  'Test electronics, appliances, and tools in person before handing over cash or paying, and ask for original receipts or check serial numbers/VINs.',
];

export const SELLER_SAFETY_TIPS: string[] = [
  'Never hand over an item based on an EFT screenshot, SMS notification, or PDF "proof of payment" — fake proof of payment is a very common scam.',
  'Wait until the full payment actually reflects as cleared, available funds inside your own banking app before releasing goods.',
  'Watch out for courier or "overpayment" scams (such as "my driver will collect once you pay an insurance/shipping fee" or "I paid extra, refund the difference").',
  'Meet buyers in safe public daylight spots instead of inviting unknown strangers inside your home.',
  'Never share banking PINs, card CVV numbers, or one-time OTP codes with anyone.',
];

export const SERVICE_SAFETY_TIPS: string[] = [
  'Do not pay large cash or EFT deposits upfront before a tradesperson arrives on site or materials are delivered to your gate.',
  'Get the scope, total price, warranty, and timeline agreed in writing (or in 8420 Pages Messages) before work begins.',
  'For home call-outs, verify the business name and person arriving, and avoid letting unverified people inside if anything feels unsafe.',
];

export const SafetyNoticeBanner: React.FC<SafetyNoticeBannerProps> = ({
  variant,
  compact = false,
  defaultExpanded = false,
  onReportClick,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const headline =
    variant === 'sell'
      ? 'Seller Safety Warning — Protect Yourself & Your Goods'
      : variant === 'service'
      ? 'Client Safety & Deposit Caution'
      : variant === 'chat'
      ? 'Stay Alert in Chat — Protect Your Safety & Money'
      : 'Stay Safe & Avoid Scams — Protect Your Safety & Money';

  const leadText =
    variant === 'sell'
      ? 'We actively screen listings and ban scammers whenever reported, but bad actors can still slip through. Never hand over items until money is cleared in your bank app, and meet buyers in busy daylight public spots.'
      : variant === 'service'
      ? 'We check local listings and ban fraudulent accounts, but bad actors can still slip through. Agree quotes in writing first, avoid large upfront deposits before materials reach your gate, and trust your instincts.'
      : variant === 'chat'
      ? 'We actively ban scammers reported on 8420 Pages, but bad actors can still get in. Meet in safe daylight public places, never share OTPs/PINs, never pay upfront deposits, and only release goods once funds clear in your bank.'
      : 'We actively screen accounts and ban scammers reported in Postmasburg, but bad actors can still get in. Always protect your personal safety and your money before meeting up or paying.';

  if (variant === 'chat') {
    return (
      <div className="px-3.5 sm:px-4 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#7F1D1D]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <p className="leading-relaxed">
                <strong className="text-[#991B1B]">Safety Notice:</strong> {leadText}
              </p>
              {expanded && (
                <div className="pt-1.5 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] text-[#450A0A]">
                  <div className="p-2.5 rounded-lg bg-white/85 border border-[#FECACA] space-y-1">
                    <p className="font-bold text-[#991B1B] inline-flex items-center gap-1">
                      <MapPin size={12} />
                      <span>For Buyers &amp; Clients</span>
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      <li>Meet in busy public places during daylight — avoid sketchy or isolated areas.</li>
                      <li>Never pay deposits, eWallet, or delivery fees before inspecting in person.</li>
                      <li>Bring someone with you for high-value items or home visits.</li>
                    </ul>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white/85 border border-[#FECACA] space-y-1">
                    <p className="font-bold text-[#991B1B] inline-flex items-center gap-1">
                      <Banknote size={12} />
                      <span>For Sellers &amp; Trades</span>
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      <li>Never trust EFT screenshots/SMSes — wait for cleared money in your bank app.</li>
                      <li>Beware courier/insurance fee or overpayment refund tricks.</li>
                      <li>Never share bank PINs, CVV, or OTP codes with anyone.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="px-2 py-1 rounded-lg bg-white border border-[#FECACA] text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <span>{expanded ? 'Less' : 'Safety Tips'}</span>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-[#FECACA] bg-[#FEF2F2] ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 sm:p-5 space-y-3'
      } text-[#7F1D1D]`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white border border-[#FECACA] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldAlert size={17} className="text-[#DC2626]" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#991B1B]">{headline}</p>
            <p className="text-xs text-[#7F1D1D] leading-relaxed">{leadText}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white border border-[#FECACA] hover:bg-[#FEE2E2] text-xs font-semibold text-[#991B1B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>{expanded ? 'Hide Checklist' : 'Read Safety Checklist'}</span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {onReportClick && (
            <button
              type="button"
              onClick={onReportClick}
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Flag size={13} />
              <span>Report Scam</span>
            </button>
          )}
        </div>
      </div>

      {!expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-medium text-[#7F1D1D]">
          <div className="px-2.5 py-2 rounded-xl bg-white/80 border border-[#FECACA] flex items-start gap-1.5">
            <MapPin size={13} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>Meet in busy daylight public spots — avoid sketchy or isolated areas.</span>
          </div>
          <div className="px-2.5 py-2 rounded-xl bg-white/80 border border-[#FECACA] flex items-start gap-1.5">
            <Banknote size={13} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>
              {variant === 'sell'
                ? 'Wait for cleared money in your bank app — ignore EFT screenshots.'
                : 'Zero upfront deposits, eWallet, or courier fees before inspecting.'}
            </span>
          </div>
          <div className="px-2.5 py-2 rounded-xl bg-white/80 border border-[#FECACA] flex items-start gap-1.5">
            <UserCheck size={13} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>Bring someone along, verify goods/quotes, &amp; flag anything suspicious.</span>
          </div>
        </div>
      )}

      {expanded && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#450A0A]">
            {variant !== 'service' && (
              <div className="p-3.5 rounded-xl bg-white border border-[#FECACA] space-y-2">
                <p className="font-bold text-[#991B1B] inline-flex items-center gap-1.5">
                  <MapPin size={14} className="text-[#DC2626]" />
                  <span>For Buyers (Safety &amp; Money)</span>
                </p>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {BUYER_SAFETY_TIPS.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {variant !== 'service' && (
              <div className="p-3.5 rounded-xl bg-white border border-[#FECACA] space-y-2">
                <p className="font-bold text-[#991B1B] inline-flex items-center gap-1.5">
                  <Banknote size={14} className="text-[#DC2626]" />
                  <span>For Sellers (Avoid Payment Scams)</span>
                </p>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {SELLER_SAFETY_TIPS.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {variant === 'service' && (
              <div className="p-3.5 rounded-xl bg-white border border-[#FECACA] space-y-2 md:col-span-2">
                <p className="font-bold text-[#991B1B] inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#DC2626]" />
                  <span>For Service Clients (Quotes, Deposits &amp; Home Visits)</span>
                </p>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {SERVICE_SAFETY_TIPS.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-white/90 border border-[#FECACA] text-[11px] text-[#7F1D1D] flex items-start gap-2 leading-relaxed">
            <AlertTriangle size={14} className="text-[#DC2626] shrink-0 mt-0.5" />
            <span>
              <strong>If something feels wrong, walk away:</strong> 8420 Pages is a local
              community noticeboard and cannot guarantee individual behaviour or refund off-platform
              deals. Always use <strong>Report / Flag Listing</strong> if anyone pushes for
              deposits, sends fake proof of payment, or acts suspiciously so we can ban them
              immediately.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
