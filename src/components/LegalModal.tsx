import React from 'react';
import { AlertTriangle, FileText, Lock, ShieldCheck, X } from 'lucide-react';

export type LegalTab = 'terms' | 'privacy' | 'prohibited';

interface LegalModalProps {
  activeTab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  activeTab,
  onChangeTab,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="8420 Pages Legal, Terms, Privacy & Safety Policy"
    >
      <div className="bg-white w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5E3DC] flex items-start justify-between gap-4 bg-white">
          <div>
            <p className="text-xs font-semibold text-[#1B5E3F]">
              8420 Pages · Postmasburg Local Directory &amp; Marketplace
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Legal Terms, Liability Disclaimer &amp; Safety Policy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer shrink-0"
            aria-label="Close legal information"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#F0EEE8] bg-[#FAF9F6] flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onChangeTab('terms')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'terms'
                ? 'bg-[#181A1B] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
            }`}
          >
            <FileText size={15} />
            <span>Terms &amp; Disclaimer</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('prohibited')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'prohibited'
                ? 'bg-[#B91C1C] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#B91C1C]'
            }`}
          >
            <AlertTriangle size={15} />
            <span>Prohibited Items &amp; Safety</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('privacy')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'privacy'
                ? 'bg-[#1B5E3F] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
            }`}
          >
            <Lock size={15} />
            <span>Privacy &amp; POPIA</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-[#42464A] leading-relaxed">
          {activeTab === 'terms' && (
            <>
              <div className="p-4 rounded-xl bg-[#FEF9EC] border border-[#FDE68A] text-[#92400E] space-y-1.5">
                <p className="font-semibold text-[#181A1B] flex items-center gap-2">
                  <ShieldCheck size={17} className="text-[#D97706] shrink-0" />
                  <span>Important: Directory &amp; Advertising Intermediary Only</span>
                </p>
                <p className="text-xs sm:text-sm">
                  8420 Pages is solely an online local directory and community noticeboard for
                  Postmasburg (8420). We are <strong>not</strong> a party to, broker for, or
                  guarantor of any transaction, quote, job, delivery, or payment between buyers,
                  sellers, customers, or service advertisers.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  1. No Responsibility for Buyer, Seller &amp; Advertiser Transactions
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    All agreements, pricing, workmanship, warranties, item conditions, refunds, and
                    deliveries are strictly between the customer/buyer and the independent service
                    provider, advertiser, or private seller.
                  </li>
                  <li>
                    8420 Pages does not inspect goods, supervise work on site, hold escrow funds,
                    or verify trade licences/qualifications beyond basic listing checks.
                  </li>
                  <li>
                    To the fullest extent permitted by South African law, 8420 Pages and its
                    operators accept zero liability for any direct, indirect, incidental, or
                    consequential loss, financial damage, non-payment, defective work, property
                    damage, personal injury, or dispute arising out of any interaction or
                    transaction arranged through or outside this site.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  2. User &amp; Advertiser Obligations
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Advertisers &amp; Sellers:</strong> You warrant that your listings,
                    prices, qualifications, photos, and contact details are truthful, accurate, and
                    owned by you, and that you hold any legally required trade registrations or
                    certificates (such as PIRB, COC, or business licences) for the work you offer.
                  </li>
                  <li>
                    <strong>Buyers &amp; Customers:</strong> Always confirm written quotes upfront,
                    verify proof of identity or trade credentials where needed, inspect second-hand
                    goods in person in a safe public place, and avoid paying deposits to strangers
                    you have not verified.
                  </li>
                  <li>
                    <strong>Indemnity:</strong> By using 8420 Pages, you agree to indemnify and
                    hold harmless 8420 Pages and its owners against any claims, losses, or legal
                    costs arising from your listings, transactions, or violation of these terms.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  3. Listing Fees, Moderation &amp; Governing Law
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    Posting second-hand goods in Buy &amp; Sell is free. Paid business directory
                    subscriptions cover listing visibility only and do not guarantee leads or sales.
                  </li>
                  <li>
                    We reserve the right to edit, reject, suspend, or remove any listing, review,
                    or account that breaches our rules or receives verified safety flags.
                  </li>
                  <li>
                    These terms are governed by the laws of the Republic of South Africa.
                  </li>
                </ul>
              </section>
            </>
          )}

          {activeTab === 'prohibited' && (
            <>
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] space-y-1.5">
                <p className="font-semibold flex items-center gap-2">
                  <AlertTriangle size={17} className="shrink-0" />
                  <span>Restriction Mode Active · Zero Tolerance for Illegal Content</span>
                </p>
                <p className="text-xs sm:text-sm">
                  8420 Pages runs an automated Restriction Mode alongside manual moderation and
                  community reporting. Any attempt to advertise or sell prohibited items or illegal
                  services is automatically blocked and may result in permanent account removal and
                  reporting to the South African Police Service (SAPS).
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  Strictly Prohibited Goods &amp; Services
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Illegal Drugs &amp; Controlled Substances:</strong> Dagga/cannabis sales,
                    edibles, tik, nyaope, mandrax, cocaine, heroin, ecstasy, prescription-only
                    medicines, steroids, and drug paraphernalia.
                  </li>
                  <li>
                    <strong>Prostitution &amp; Adult Services:</strong> Escorting, prostitution,
                    sex work, erotic/sensual massages, sexually explicit content, or paid
                    companionship.
                  </li>
                  <li>
                    <strong>Weapons &amp; Explosives:</strong> Firearms, handguns, rifles,
                    ammunition, unlicensed weapons, tasers, fireworks, or explosives.
                  </li>
                  <li>
                    <strong>Stolen, Counterfeit &amp; Fraudulent Activity:</strong> Stolen goods,
                    fake IDs, passports, driver&apos;s licences, forged certificates, pirated
                    goods, card-skimming devices, pyramid/Ponzi schemes, and protected wildlife
                    products.
                  </li>
                  <li>
                    <strong>Harassment &amp; Scams:</strong> Fake listings, impersonation of local
                    businesses, advance-fee fraud, or abusive messages.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  Safe Trading in Postmasburg (8420)
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>Meet buyers or sellers in well-lit, busy public areas during daylight hours.</li>
                  <li>Inspect items and test electronics before handing over cash or EFT proof.</li>
                  <li>Use the &ldquo;Report / Flag&rdquo; button on any suspicious listing immediately.</li>
                </ul>
              </section>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  POPIA Privacy Notice (South Africa)
                </h3>
                <p>
                  8420 Pages respects your privacy in line with the Protection of Personal
                  Information Act (POPIA) of South Africa.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  What Information We Collect &amp; Why
                </h3>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>Account Information:</strong> When you sign in with Google, we store
                    your display name, email address, and optional cellphone number and neighbourhood
                    area so you can post listings, request quotes, leave verified reviews, and chat.
                  </li>
                  <li>
                    <strong>Public Listing Details:</strong> Business profiles, service prices, work
                    photos, Buy &amp; Sell listings, and approved customer reviews are publicly
                    visible to Postmasburg visitors so customers can contact you.
                  </li>
                  <li>
                    <strong>Messages &amp; Requests:</strong> In-app chat messages and service
                    requests are stored securely and visible only to the two participants and
                    authorized site administrators for moderation.
                  </li>
                  <li>
                    <strong>No Sale of Personal Data:</strong> We never sell or rent your personal
                    contact details to third-party marketers or data brokers.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display font-bold text-base text-[#181A1B]">
                  Your Rights &amp; Contact
                </h3>
                <p>
                  You can update your name, area, phone number, or delete your Buy &amp; Sell items
                  at any time from your dashboard. To request removal of your account or listings,
                  email the site administrator at{' '}
                  <span className="font-semibold text-[#181A1B]">mypostcodepages@gmail.com</span>.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-[#E5E3DC] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#5E6266]">
            8420 Pages · Built for Postmasburg (8420), Northern Cape
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[#181A1B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
