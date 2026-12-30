import React from 'react';
import { AlertTriangle, FileText, Lock, X } from 'lucide-react';

export type LegalTab = 'terms' | 'privacy' | 'takedown';

interface LegalModalProps {
  activeTab: LegalTab;
  monthlyPriceZar?: number;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  activeTab,
  monthlyPriceZar = 149,
  onChangeTab,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="8420 PAGES Legal Terms, POPIA Privacy Policy & Notice and Takedown Policy"
    >
      <div className="bg-white w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E3DC] flex items-start justify-between gap-4 bg-white">
          <div>
            <p className="text-xs font-semibold text-[#1B5E3F]">
              8420 PAGES · Postmasburg Local Trade Directory &amp; Marketplace
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Terms of Use, POPIA Privacy &amp; Notice and Takedown
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer shrink-0"
            aria-label="Close legal information"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#F0EEE8] bg-[#FAF9F6] flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChangeTab('terms')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'terms'
                ? 'bg-[#181A1B] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
            }`}
          >
            <FileText size={15} />
            <span>Terms of Use</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('privacy')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'privacy'
                ? 'bg-[#1B5E3F] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
            }`}
          >
            <Lock size={15} />
            <span>POPIA Privacy Policy</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('takedown')}
            className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'takedown'
                ? 'bg-[#B91C1C] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#B91C1C]'
            }`}
          >
            <AlertTriangle size={15} />
            <span>Notice &amp; Takedown Policy</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-[#42464A] leading-relaxed">
          {activeTab === 'terms' && (
            <>
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] space-y-1.5">
                <p className="font-semibold text-[#991B1B] flex items-center gap-2">
                  <AlertTriangle size={17} className="text-[#DC2626] shrink-0" />
                  <span>ECTA Intermediary Noticeboard — R0 Platform Liability</span>
                </p>
                <p className="text-xs sm:text-sm">
                  8420 PAGES operates strictly as an online advertising directory and intermediary
                  noticeboard under the South African Electronic Communications and Transactions
                  Act (ECTA, Act 25 of 2002) for Postmasburg (8420), Northern Cape. We do not
                  employ, supervise, endorse, or guarantee any tradesperson, seller, or business
                  listed on the platform.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  1. Direct Contracts &amp; R0 Platform Liability
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    All quotes, written agreements, material deposits, workmanship warranties,
                    pricing, and timelines are strictly between you (the customer) and the
                    independent service provider or seller.
                  </li>
                  <li>
                    To the maximum extent permitted by South African law, 8420 PAGES has{' '}
                    <strong>R0 liability</strong> for any poor workmanship, unpaid deposits, missed
                    appointments, property damage, personal injury, or financial dispute between
                    residents and advertisers.
                  </li>
                  <li>
                    Listings on 8420 PAGES are informational directory entries only and never
                    constitute a warranty or endorsement of workmanship.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  2. Paid Business Directory Subscriptions (R{monthlyPriceZar}/month)
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Business Directory Listing (R{monthlyPriceZar}/month):</strong> Displays your
                    business profile, work photo gallery, service price list, verified customer
                    reviews, and contact options in Postmasburg searches.
                  </li>
                  <li>
                    <strong>Subscription &amp; No-Refund Rule:</strong> Business subscriptions are
                    billed monthly (R{monthlyPriceZar}/month) or upfront for multi-month plans and are
                    non-refundable once active. Expired listings are hidden from public search until
                    renewed without erasing historical reviews.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  3. Account Rules, Reviews &amp; Fraud Ban Rights
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Every business registration requires a unique cellphone number and a 13-digit
                    South African ID number or CIPC registration number (stored as a one-way SHA-256
                    hash) to stop duplicate or banned accounts from re-listing.
                  </li>
                  <li>
                    Customer reviews are linked to completed jobs and remain tied to the business
                    profile.
                  </li>
                  <li>
                    8420 PAGES reserves the right to suspend or permanently ban any fraudulent,
                    impersonating, abusive, or prohibited account under South African law. For
                    assistance, contact{' '}
                    <a
                      href="mailto:mypostcodepages@gmail.com"
                      className="font-semibold text-[#1B5E3F] underline"
                    >
                      mypostcodepages@gmail.com
                    </a>
                    .
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <div className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-[#1B5E3F] space-y-1.5">
                <p className="font-semibold flex items-center gap-2">
                  <Lock size={17} className="shrink-0" />
                  <span>POPIA Compliance — Protection of Personal Information Act (Act 4 of 2013)</span>
                </p>
                <p className="text-xs sm:text-sm text-[#2D3134]">
                  8420 PAGES protects the privacy of Postmasburg residents and tradespeople in
                  compliance with South Africa&apos;s POPIA legislation.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  1. What Personal Information We Collect &amp; Why
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Account &amp; Contact Details:</strong> Full name, business name,
                    cellphone number (for OTP verification), Google email address, and neighbourhood
                    area so residents can verify accounts, request quotes, and leave genuine reviews.
                  </li>
                  <li>
                    <strong>Hashed Identity Records:</strong> When registering a business, your
                    13-digit South African ID or CIPC registration number is hashed directly on your
                    device using SHA-256 before it leaves your browser. Plaintext ID or CIPC numbers
                    are never stored in our directory database.
                  </li>
                  <li>
                    <strong>Security &amp; Fraud Prevention Purpose:</strong> Contact and hashed ID
                    locks are used strictly for account verification, stopping duplicate profiles, and
                    keeping banned scam accounts off the platform.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  2. Retention, Law Enforcement &amp; Third-Party Non-Disclosure
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>12-Month Encrypted Fraud Logs:</strong> Security logs, flagged scam
                    reports, and ban locks are kept encrypted for up to <strong>12 months</strong>{' '}
                    to prevent repeat fraud in Postmasburg.
                  </li>
                  <li>
                    <strong>Strict Non-Disclosure:</strong> We never sell, rent, or share personal
                    details with marketers or third-party data brokers. Information is disclosed
                    only to payment processors (such as Paystack when paying R{monthlyPriceZar}/month) or to
                    the <strong>South African Police Service (SAPS) / law enforcement</strong> upon
                    presentation of an official subpoena or valid criminal <strong>CAS number</strong>.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  3. Your POPIA Access &amp; Deletion Rights
                </h3>
                <p>
                  You can update or correct your profile in your dashboard at any time. To request
                  copies of your personal data or request permanent POPIA account deletion (subject
                  to active fraud/ban retention rules), email{' '}
                  <a
                    href="mailto:mypostcodepages@gmail.com"
                    className="font-semibold text-[#1B5E3F] underline"
                  >
                    mypostcodepages@gmail.com
                  </a>
                  .
                </p>
              </section>
            </>
          )}

          {activeTab === 'takedown' && (
            <>
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] space-y-1.5">
                <p className="font-semibold flex items-center gap-2">
                  <AlertTriangle size={17} className="text-[#DC2626] shrink-0" />
                  <span>Notice &amp; Takedown Procedure (ECTA Section 77)</span>
                </p>
                <p className="text-xs sm:text-sm">
                  8420 PAGES removes scam listings, deposit fraudsters, counterfeit goods, and
                  unlawful services quickly through community reporting and owner review.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  1. How Postmasburg Residents Can Report Scams or Suspicious Activity
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Tap the <strong>&ldquo;Report&rdquo;</strong> button on any business profile or
                    Buy &amp; Sell listing.
                  </li>
                  <li>
                    Select the issue — such as <strong>Scam / Deposit Fraud</strong>,{' '}
                    <strong>Fake Info</strong>, <strong>Unresponsive</strong>, or{' '}
                    <strong>Prohibited Goods</strong> — and briefly describe what happened.
                  </li>
                  <li>
                    You can also submit formal written ECTA takedown notices with supporting
                    screenshots or SAPS CAS details to{' '}
                    <a
                      href="mailto:mypostcodepages@gmail.com"
                      className="font-semibold text-[#B91C1C] underline"
                    >
                      mypostcodepages@gmail.com
                    </a>
                    .
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  2. Immediate Suspension Pending Investigation
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    When a listing receives a credible fraud report, our administrator may immediately
                    suspend public visibility pending verification of trade documents, phone
                    ownership, or customer resolution.
                  </li>
                  <li>
                    Confirmed fraud, illegal items (drugs, weapons, stolen goods, adult services), or
                    impersonation results in permanent listing removal, hashed ID/phone blocking,
                    and cooperation with SAPS upon request.
                  </li>
                </ul>
              </section>
            </>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-[#E5E3DC] bg-[#FAF9F6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-[#5E6266]">
            8420 PAGES · Postmasburg (8420), Northern Cape · mypostcodepages@gmail.com
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#181A1B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
