import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Globe,
  Mail,
  MessageCircle,
  MessageSquare,
  MessageSquareText,
  Phone,
} from 'lucide-react';
import { ContactTargetProfile, evaluateContactChannels } from '../utils/contactAvailability';
import { hasSeenContactSafetyTips, runWithOneTimeSafetyCheck } from '../utils/safetyPrompt';

interface ContactOptionsPanelProps {
  target: ContactTargetProfile;
  onContactInApp: () => void | Promise<void>;
  compact?: boolean;
  secondaryActions?: React.ReactNode;
}

export const ContactOptionsPanel: React.FC<ContactOptionsPanelProps> = ({
  target,
  onContactInApp,
  compact = false,
  secondaryActions,
}) => {
  const [tick, setTick] = useState(0);
  const [notice, setNotice] = useState<{
    channel: 'inApp' | 'call' | 'whatsapp' | 'email';
    message: string;
    suggestInApp: boolean;
  } | null>(null);
  const [openingChat, setOpeningChat] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | 'instructions' | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Re-evaluate live schedule against current local time
  void tick;
  const evaluation = evaluateContactChannels(target, new Date());

  const handleInAppClick = async () => {
    const fresh = evaluateContactChannels(target, new Date());
    if (!fresh.inApp.available) {
      setNotice({
        channel: 'inApp',
        message: fresh.inApp.reason || 'Messaging not available.',
        suggestInApp: false,
      });
      return;
    }
    setNotice(null);
    const launchChat = async () => {
      setOpeningChat(true);
      try {
        await onContactInApp();
      } catch (err) {
        setNotice({
          channel: 'inApp',
          message:
            err instanceof Error && !err.message.startsWith('{')
              ? err.message
              : 'Could not open messenger right now. Please try again.',
          suggestInApp: false,
        });
      } finally {
        setOpeningChat(false);
      }
    };
    runWithOneTimeSafetyCheck(() => {
      void launchChat();
    });
  };

  const handleUnavailableClick = (
    channel: 'call' | 'whatsapp' | 'email',
    reason: string,
    isHoursBlock: boolean
  ) => {
    setNotice({
      channel,
      message: reason,
      suggestInApp: isHoursBlock && evaluation.inApp.available,
    });
  };

  const handleCopy = async (kind: 'phone' | 'email' | 'instructions', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const trimmedInstructions = (target.contactInstructions || '').trim();

  const isCallHoursBlocked =
    evaluation.call.configured &&
    !evaluation.call.availableNow &&
    Boolean(evaluation.call.reason?.includes('Available hours'));
  const isWaHoursBlocked =
    evaluation.whatsapp.configured &&
    !evaluation.whatsapp.availableNow &&
    Boolean(evaluation.whatsapp.reason?.includes('Available hours'));

  return (
    <div className="space-y-3">
      {/* Contact hours live status indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 font-medium ${
            evaluation.schedule.hasRestrictedHours && !evaluation.schedule.isWithinHours
              ? 'text-[#B45309]'
              : 'text-[#1B5E3F]'
          }`}
        >
          <Clock size={14} className="shrink-0" />
          <span>
            {evaluation.schedule.hasRestrictedHours
              ? evaluation.schedule.isWithinHours
                ? `Available now · Contact hours ${evaluation.schedule.hoursLabel}`
                : `Outside contact hours · Available ${evaluation.schedule.hoursLabel}`
              : `Contact hours: ${evaluation.schedule.hoursLabel}`}
          </span>
        </span>
      </div>

      {/* Seller / Business Special Contact Message (hidden completely if blank) */}
      {trimmedInstructions.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3F]">
            <MessageSquareText size={14} className="shrink-0" />
            <span>Note from {target.displayName}</span>
          </div>
          <p className="text-xs sm:text-sm text-[#181A1B] leading-relaxed whitespace-pre-line">
            {trimmedInstructions}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => handleCopy('instructions', trimmedInstructions)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedField === 'instructions' ? (
                <>
                  <Check size={13} className="text-[#1B5E3F]" />
                  <span className="text-[#1B5E3F]">Message copied</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span>Copy message</span>
                </>
              )}
            </button>

            {evaluation.whatsapp.availableNow && evaluation.whatsapp.href && (
              <a
                href={evaluation.whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!hasSeenContactSafetyTips() && evaluation.whatsapp.href) {
                    e.preventDefault();
                    runWithOneTimeSafetyCheck(() => {}, {
                      kind: 'link',
                      href: evaluation.whatsapp.href,
                      target: '_blank',
                    });
                  }
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-xs font-semibold text-[#1B5E3F] inline-flex items-center gap-1.5"
              >
                <MessageCircle size={13} />
                <span>Open WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Primary Contact Options Grid */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {/* 1. Contact through App (Built-in Messenger) */}
        <button
          type="button"
          onClick={handleInAppClick}
          disabled={openingChat}
          className={`min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            evaluation.inApp.available
              ? 'bg-[#1B5E3F] hover:bg-[#154A31] text-white'
              : 'bg-[#F3F2EE] border border-[#D4D0C5] text-[#6B7075]'
          }`}
        >
          <MessageSquare size={17} className="shrink-0" />
          <span className="truncate">
            {openingChat ? 'Opening chat...' : 'Contact through App'}
          </span>
        </button>

        {/* 2. Call */}
        {evaluation.call.availableNow && evaluation.call.href ? (
          <a
            href={evaluation.call.href}
            onClick={(e) => {
              const fresh = evaluateContactChannels(target, new Date());
              if (!fresh.call.availableNow) {
                e.preventDefault();
                handleUnavailableClick(
                  'call',
                  fresh.call.reason || 'User is not available.',
                  Boolean(fresh.call.reason?.includes('Available hours'))
                );
              } else {
                setNotice(null);
                if (!hasSeenContactSafetyTips() && fresh.call.href) {
                  e.preventDefault();
                  runWithOneTimeSafetyCheck(() => {}, {
                    kind: 'link',
                    href: fresh.call.href,
                  });
                }
              }
            }}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Phone size={16} className="shrink-0" />
            <span className="truncate">Call {target.phone || ''}</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              handleUnavailableClick(
                'call',
                evaluation.call.reason || 'User is not available.',
                isCallHoursBlocked
              )
            }
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#D4D0C5] hover:border-[#181A1B] text-[#5E6266] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Phone size={16} className="shrink-0" />
            <span className="truncate">
              {isCallHoursBlocked ? 'Call (Unavailable now)' : 'Call'}
            </span>
          </button>
        )}

        {/* 3. WhatsApp */}
        {evaluation.whatsapp.availableNow && evaluation.whatsapp.href ? (
          <a
            href={evaluation.whatsapp.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              const fresh = evaluateContactChannels(target, new Date());
              if (!fresh.whatsapp.availableNow) {
                e.preventDefault();
                handleUnavailableClick(
                  'whatsapp',
                  fresh.whatsapp.reason || "User's WhatsApp is not available.",
                  Boolean(fresh.whatsapp.reason?.includes('Available hours'))
                );
              } else {
                setNotice(null);
                if (!hasSeenContactSafetyTips() && fresh.whatsapp.href) {
                  e.preventDefault();
                  runWithOneTimeSafetyCheck(() => {}, {
                    kind: 'link',
                    href: fresh.whatsapp.href,
                    target: '_blank',
                  });
                }
              }
            }}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-[#1B5E3F] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle size={17} className="shrink-0" />
            <span>WhatsApp</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              handleUnavailableClick(
                'whatsapp',
                evaluation.whatsapp.reason || "User's WhatsApp is not available.",
                isWaHoursBlocked
              )
            }
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#D4D0C5] hover:border-[#181A1B] text-[#5E6266] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageCircle size={17} className="shrink-0" />
            <span className="truncate">
              {isWaHoursBlocked ? 'WhatsApp (Unavailable)' : 'WhatsApp'}
            </span>
          </button>
        )}

        {/* 4. Email */}
        {evaluation.email.availableNow && evaluation.email.href ? (
          <a
            href={evaluation.email.href}
            onClick={(e) => {
              setNotice(null);
              if (!hasSeenContactSafetyTips() && evaluation.email.href) {
                e.preventDefault();
                runWithOneTimeSafetyCheck(() => {}, {
                  kind: 'link',
                  href: evaluation.email.href,
                });
              }
            }}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-[#181A1B] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Mail size={16} className="shrink-0 text-[#1B5E3F]" />
            <span>Email</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() =>
              handleUnavailableClick(
                'email',
                evaluation.email.reason || 'User is not available.',
                false
              )
            }
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F3F2EE] border border-[#D4D0C5] hover:border-[#181A1B] text-[#5E6266] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Mail size={16} className="shrink-0" />
            <span>Email</span>
          </button>
        )}
      </div>

      {/* Inline availability feedback message (exact requested messages) */}
      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#7F1D1D] flex items-start gap-2.5"
        >
          <AlertCircle size={17} className="text-[#DC2626] shrink-0 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <p className="font-semibold text-[#181A1B]">{notice.message}</p>
            {notice.suggestInApp && (
              <button
                type="button"
                onClick={handleInAppClick}
                className="text-xs font-semibold text-[#1B5E3F] underline underline-offset-2 cursor-pointer"
              >
                Send an in-app message instead →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional External Links, Copy Contact helpers, or Caller-provided actions */}
      {(evaluation.links.length > 0 ||
        (!compact && (evaluation.call.configured || evaluation.email.configured)) ||
        secondaryActions) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {evaluation.links.map((link) => (
            <a
              key={link.id}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5"
            >
              <Globe size={14} className="text-[#1B5E3F] shrink-0" />
              <span className="truncate max-w-[200px]">{link.label}</span>
            </a>
          ))}

          {!compact && evaluation.call.configured && target.phone && (
            <button
              type="button"
              onClick={() => handleCopy('phone', target.phone || '')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#181A1B] text-xs font-medium text-[#42464A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedField === 'phone' ? (
                <>
                  <Check size={13} className="text-[#1B5E3F]" />
                  <span>Phone copied</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span>Copy number</span>
                </>
              )}
            </button>
          )}

          {!compact && evaluation.email.configured && target.email && (
            <button
              type="button"
              onClick={() => handleCopy('email', target.email || '')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#181A1B] text-xs font-medium text-[#42464A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedField === 'email' ? (
                <>
                  <Check size={13} className="text-[#1B5E3F]" />
                  <span>Email copied</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span>Copy email</span>
                </>
              )}
            </button>
          )}

          {secondaryActions}
        </div>
      )}
    </div>
  );
};
