import React, { useState } from 'react';
import { CheckCircle2, Send, ShieldAlert } from 'lucide-react';
import { BanAppeal, BanRecord } from '../types';
import { HumanCheckBox } from './HumanCheckBox';
import { validatePhoneNumber } from '../utils/contactValidation';

interface BanNoticeCardProps {
  ban: BanRecord;
  existingAppeals?: BanAppeal[];
  onSubmitAppeal: (payload: {
    ban: BanRecord;
    message: string;
    phone?: string;
  }) => Promise<void>;
  onBack?: () => void;
}

export const BanNoticeCard: React.FC<BanNoticeCardProps> = ({
  ban,
  existingAppeals = [],
  onSubmitAppeal,
  onBack,
}) => {
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [notRobot, setNotRobot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const openAppeal = existingAppeals.find(
    (a) => a.banId === ban.id && a.status === 'open'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (message.trim().length < 10) {
      setError('Please write a clear explanation (at least 10 characters) for the website owner.');
      return;
    }
    if (phone.trim()) {
      const phoneCheck = validatePhoneNumber(phone, {
        required: false,
        label: 'Contact number',
      });
      if (!phoneCheck.valid) {
        setError(phoneCheck.error || 'Enter a valid phone number.');
        return;
      }
    }
    if (!notRobot) {
      setError('Please tick the "I\'m not a robot" check before submitting your appeal.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitAppeal({
        ban,
        message: message.trim(),
        phone: phone.trim() || undefined,
      });
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send appeal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#FECACA] p-6 md:p-8 space-y-5 shadow-xs">
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
          <ShieldAlert size={26} />
        </div>
        <div className="space-y-1 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-[#B91C1C]">
            Account Blocked / Suspended
          </p>
          <h2 className="font-display text-2xl font-bold text-[#181A1B]">
            Your account is currently restricted from creating or managing listings
          </h2>
          <p className="text-xs text-[#5E6266]">
            Action recorded on <span className="font-mono">{ban.createdAt}</span>
            {ban.targetBusinessName ? ` · Related listing: ${ban.targetBusinessName}` : ''}
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#7F1D1D] space-y-1">
        <p className="font-semibold text-[#181A1B]">Reason stated by Website Owner:</p>
        <p>{ban.reason}</p>
      </div>

      {openAppeal || submitted ? (
        <div className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-start gap-3 text-sm text-[#1B5E3F]">
          <CheckCircle2 size={20} className="shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#181A1B]">Appeal submitted for admin review</p>
            <p className="text-xs text-[#42464A]">
              Your appeal has been logged for review by the Website Owner. If reinstated, your
              ability to sign up or manage listings will be restored automatically.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-[#F0EEE8]">
          <div>
            <h3 className="font-display text-lg font-bold text-[#181A1B]">
              Submit an Appeal
            </h3>
            <p className="text-xs text-[#5E6266]">
              If you believe this restriction was a mistake or have corrected the issue, explain your
              case below for review.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A1B] mb-1">
              Your appeal explanation *
            </label>
            <textarea
              rows={3}
              maxLength={800}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explain why your account should be reinstated..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#181A1B] mb-1">
              Contact number (optional)
            </label>
            <input
              type="tel"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 082 123 4567"
              className="w-full sm:w-64 min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
            />
          </div>

          <div>
            <HumanCheckBox checked={notRobot} onChange={setNotRobot} id="ban-appeal-human-check" />
          </div>

          {error && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] px-3 py-2 rounded-lg border border-[#FECACA]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Send size={15} />
              <span>{submitting ? 'Sending appeal...' : 'Submit Appeal'}</span>
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
              >
                Back to Directory
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
