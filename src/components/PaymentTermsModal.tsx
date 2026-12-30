import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { SubscriptionBillingPlanType } from '../types';

interface PaymentTermsModalProps {
  open: boolean;
  businessName: string;
  planType: SubscriptionBillingPlanType;
  months: number;
  billingDayOfMonth?: number;
  monthlyPriceZar: number;
  totalAmountZar: number;
  onCancel: () => void;
  onAcceptAndPay: () => void;
}

export const PaymentTermsModal: React.FC<PaymentTermsModalProps> = ({
  open,
  businessName,
  planType,
  months,
  billingDayOfMonth = 1,
  monthlyPriceZar,
  totalAmountZar,
  onCancel,
  onAcceptAndPay,
}) => {
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHasScrolledToBottom(false);
    setAgreed(false);
    if (scrollBoxRef.current) {
      scrollBoxRef.current.scrollTop = 0;
    }
  }, [open, planType, months, billingDayOfMonth]);

  if (!open) return null;

  const handleScroll = () => {
    const el = scrollBoxRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 16) {
      setHasScrolledToBottom(true);
    }
  };

  const recurringDurationText =
    months >= 2 ? `for ${months} monthly payments total` : 'until cancelled';
  const planDescription =
    planType === 'monthly_recurring'
      ? `Monthly Recurring Subscription (R${monthlyPriceZar} today, then automatically on day ${billingDayOfMonth} each month ${recurringDurationText})`
      : planType === 'multi_month'
      ? `Custom Advance Payment (${months} months upfront at once: R${totalAmountZar})`
      : `One-off Listing Pass (1 month non-recurring: R${totalAmountZar})`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Terms and Conditions"
    >
      <div className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-start justify-between gap-4 bg-[#FAF9F6]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#181A1B]">
                Listing Payment Terms &amp; Conditions
              </h2>
              <p className="text-xs text-[#5E6266] mt-0.5">
                Please read carefully and scroll all the way to the bottom before accepting.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E5E3DC] bg-white flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
            aria-label="Close terms"
          >
            <X size={18} />
          </button>
        </div>

        {/* Summary Banner */}
        <div className="px-5 py-3 bg-[#EEF5F0] border-b border-[#C6DFCD] flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div>
            <span className="text-[#5E6266]">Business:</span>{' '}
            <strong className="text-[#181A1B]">{businessName || 'Your Business'}</strong>
            <span className="block text-xs text-[#1B5E3F] font-semibold mt-0.5">
              {planDescription}
            </span>
          </div>
          <span className="font-display text-xl font-bold text-[#1B5E3F] tabular-nums">
            R{totalAmountZar}
          </span>
        </div>

        {/* Scrollable Legal Document */}
        <div
          ref={scrollBoxRef}
          onScroll={handleScroll}
          className="flex-1 min-h-[220px] max-h-[46vh] overflow-y-auto px-5 py-4 space-y-4 text-xs sm:text-sm text-[#2D3134] leading-relaxed bg-white"
        >
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] space-y-1">
            <p className="font-bold inline-flex items-center gap-1.5">
              <AlertTriangle size={16} className="text-[#DC2626] shrink-0" />
              <span>1. STRICT NO-REFUNDS POLICY (ALL PAYMENTS FINAL)</span>
            </p>
            <p>
              All listing fees paid to 8420 Pages — including one-off payments, monthly recurring
              deductions, and multi-month advance bulk payments (for example 2 to 24 months paid
              upfront) — are strictly <strong>NON-REFUNDABLE</strong> once processed. No partial,
              pro-rata, or full refunds will be issued for unused days/months, voluntary early
              cancellation, lack of customer enquiries, administrative delays, or removal/suspension
              caused by a breach of these Terms.
            </p>
          </div>

          <section className="space-y-1.5">
            <h3 className="font-display font-bold text-sm text-[#181A1B]">
              2. Advertising Directory Only — Zero Platform Liability
            </h3>
            <p>
              8420 Pages operates strictly as an online local business directory and noticeboard for
              Postmasburg (8420) and surrounding areas. 8420 Pages is NOT an agent, partner,
              employer, broker, escrow holder, insurer, or guarantor of any listed business or
              customer. We do not guarantee lead volume, revenue, profits, customer payments, or
              search rankings.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display font-bold text-sm text-[#181A1B]">
              3. Full Business &amp; Legal Accountability (Indemnity)
            </h3>
            <p>
              By listing and paying on 8420 Pages, you and your business accept 100% sole legal,
              financial, regulatory, and civil responsibility for:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                All quotes, invoices, deposits, workmanship, warranties, product safety, delays,
                disputes, refunds to customers, negligence, personal injury, or property damage
                arising from services or goods you advertise.
              </li>
              <li>
                Holding valid South African statutory licences, trade certificates (e.g. Red Seal,
                Wireman&apos;s Licence, CoC, NHBRC, food hygiene permits, municipal approvals),
                public liability insurance, and tax/SARS/CIPC compliance.
              </li>
              <li>
                Accuracy and legality of all uploaded descriptions, pricing, photos, logos,
                qualifications, and copyright/trademark rights to media you submit.
              </li>
            </ul>
            <p>
              You irrevocably agree to indemnify, defend, and hold harmless 8420 Pages, its owners,
              administrators, and service providers against any claim, fine, legal cost, consumer
              commission complaint (including under the South African Consumer Protection Act),
              defamation suit, or damage arising directly or indirectly from your listing or conduct.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display font-bold text-sm text-[#181A1B]">
              4. Recurring Subscriptions, Advance Multi-Month Passes &amp; Billing Dates
            </h3>
            <p>
              If you select <strong>Monthly Recurring Subscription</strong>, you expressly authorise
              8420 Pages and its payment processor (Paystack) to charge R{monthlyPriceZar} today and
              automatically renew R{monthlyPriceZar} per month on the same day of each month (day{' '}
              {billingDayOfMonth}){' '}
              {months >= 2
                ? `for a total of ${months} monthly payments, after which it stops automatically.`
                : 'until you cancel prior to the next billing cycle.'}{' '}
              Failed recurring payments may automatically suspend search visibility until settled.
            </p>
            <p>
              If you select a <strong>Custom Advance Range</strong> (e.g., 10 months upfront), the
              entire combined amount is charged in one single transaction today to extend your active
              directory window by that exact number of months, and does not auto-renew after expiry
              unless you renew manually.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display font-bold text-sm text-[#181A1B]">
              5. Prohibited Businesses, Illegal Content &amp; Zero-Tolerance Language Rule
            </h3>
            <p>
              Listings involving illegal drugs/dagga/substances, prostitution or adult/escort
              services, firearms/ammunition/explosives, stolen goods, forged documents, scams/pyramid
              schemes, or <strong>vulgar, obscene, profane, or abusive language in any language
              (including English, Afrikaans, isiZulu, isiXhosa, and Setswana)</strong> are strictly
              forbidden. Violation results in immediate permanent removal of your listing with{' '}
              <strong>NO REFUND</strong>.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display font-bold text-sm text-[#181A1B]">
              6. Platform Availability, Limitation of Liability &amp; Governing Law
            </h3>
            <p>
              While we strive for continuous uptime, 8420 Pages makes no warranty of uninterrupted
              service and shall not be liable for indirect, consequential, or lost-profit damages
              arising from downtime, network outages, third-party payment gateway failures, or
              database maintenance. Maximum aggregate liability of 8420 Pages, if ever established
              by a court, is strictly capped at the last single monthly listing fee paid.
            </p>
            <p>
              Your contact information and business details are published publicly to enable local
              enquiries in accordance with the Protection of Personal Information Act (POPIA). These
              Terms are governed by the laws of the Republic of South Africa.
            </p>
          </section>

          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs font-semibold text-[#181A1B]">
            End of Terms &amp; Conditions — By checking the acceptance box below, you confirm you
            have read all sections above, understand there are strictly NO REFUNDS, and accept full
            legal responsibility for your business listing.
          </div>
        </div>

        {/* Footer Scroll Gate + Checkbox + Buttons */}
        <div className="px-5 py-4 border-t border-[#E5E3DC] bg-[#FAF9F6] space-y-3">
          {!hasScrolledToBottom ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <AlertTriangle size={14} className="text-[#DC2626] shrink-0" />
                Scroll all the way down to the bottom of the Terms &amp; Conditions to unlock agreement.
              </span>
              <button
                type="button"
                onClick={() => {
                  if (scrollBoxRef.current) {
                    scrollBoxRef.current.scrollTo({
                      top: scrollBoxRef.current.scrollHeight,
                      behavior: 'smooth',
                    });
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#F5E0A3] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowDown size={12} />
                <span>Scroll to end</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3F]">
              <CheckCircle2 size={15} />
              <span>Bottom reached — you may now accept the Terms &amp; Conditions below.</span>
            </div>
          )}

          <label
            className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs sm:text-sm ${
              hasScrolledToBottom
                ? 'bg-white border-[#1B5E3F]/40 text-[#181A1B] cursor-pointer'
                : 'bg-[#F3F2EE] border-[#E5E3DC] text-[#8E9296] cursor-not-allowed'
            }`}
          >
            <input
              type="checkbox"
              disabled={!hasScrolledToBottom}
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#1B5E3F] shrink-0"
            />
            <span>
              I have read and agree to all Terms &amp; Conditions, including that{' '}
              <strong>there are strictly no refunds</strong> and my business assumes all legal
              accountability for its services and listings.
            </span>
          </label>

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!hasScrolledToBottom || !agreed}
              onClick={onAcceptAndPay}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              Agree &amp; Proceed to Pay R{totalAmountZar}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
