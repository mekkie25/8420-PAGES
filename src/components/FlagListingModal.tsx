import React, { useState } from 'react';
import { AlertTriangle, Flag, LogIn, ShieldAlert, X } from 'lucide-react';
import { ListingFlagReason, ListingFlagTargetType } from '../types';

export const FLAG_REASON_LABELS: Record<ListingFlagReason, string> = {
  suspected_scam: 'Scam / Deposit Fraud',
  fake_contact: 'Fake Info (Wrong phone, address, or registration claims)',
  unresponsive: 'Unresponsive (No reply or failed to pitch)',
  counterfeit_or_illegal: 'Counterfeit, stolen, or prohibited goods/service',
  impersonation: 'Impersonating another Postmasburg business',
  harassment_or_spam: 'Harassment, spam, or misleading pricing',
  other: 'Other safety or trust concern',
};

interface FlagListingModalProps {
  targetType: ListingFlagTargetType;
  targetName: string;
  isSignedIn: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSubmit: (reasonCategory: ListingFlagReason, details: string) => Promise<void>;
}

export const FlagListingModal: React.FC<FlagListingModalProps> = ({
  targetType,
  targetName,
  isSignedIn,
  onClose,
  onSignIn,
  onSubmit,
}) => {
  const [reasonCategory, setReasonCategory] = useState<ListingFlagReason>('suspected_scam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (details.trim().length < 5) {
      setErrorMsg('Please briefly describe what happened or why this looks suspicious (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(reasonCategory, details.trim());
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit report right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Report ${targetName}`}
    >
      <div className="bg-white w-full max-w-lg rounded-2xl border border-[#E5E3DC] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert size={19} className="text-[#B91C1C] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#5E6266]">
                Report {targetType === 'provider' ? 'Business Listing' : 'Buy & Sell Item'} / Suspicious Activity
              </p>
              <h2 className="font-display text-lg font-bold text-[#181A1B] truncate">
                {targetName}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] flex items-center justify-center cursor-pointer"
            aria-label="Close report dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {submitted ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm text-[#1B5E3F]">
                <p className="font-semibold">Report received for investigation</p>
                <p className="mt-1 text-[#2D3134]">
                  Thank you for helping keep Postmasburg safe. This listing has been flagged for
                  moderator review and possible suspension under our Notice &amp; Takedown Policy.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : !isSignedIn ? (
            <div className="space-y-4">
              <p className="text-sm text-[#42464A] leading-relaxed">
                Please sign in with Google first so our team can verify scam reports and prevent
                malicious complaints against honest local businesses.
              </p>
              <div className="flex flex-col md:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full md:w-auto min-h-[44px] px-5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn size={16} />
                  <span>Sign in with Google</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full md:w-auto min-h-[44px] px-4 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#181A1B]">
                  Reason for complaint
                </label>
                <select
                  value={reasonCategory}
                  onChange={(e) => setReasonCategory(e.target.value as ListingFlagReason)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                >
                  {(Object.keys(FLAG_REASON_LABELS) as ListingFlagReason[]).map((key) => (
                    <option key={key} value={key}>
                      {FLAG_REASON_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#181A1B]">
                  Explain what happened
                </label>
                <textarea
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={600}
                  placeholder="Share details (e.g. asked for an upfront deposit before arriving, fake number, no show)..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                />
              </div>

              {errorMsg && (
                <div className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg flex items-start gap-2">
                  <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-col-reverse md:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full md:w-auto min-h-[44px] px-4 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full md:w-auto min-h-[44px] px-5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Flag size={15} />
                  <span>{submitting ? 'Submitting...' : 'Submit Scam / Listing Report'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
