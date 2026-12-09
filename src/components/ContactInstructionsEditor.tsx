import React from 'react';
import { MessageSquareText, RotateCcw, Sparkles } from 'lucide-react';

interface ContactInstructionsEditorProps {
  value: string;
  onChange: (nextValue: string) => void;
  userInfo: {
    name?: string;
    phone?: string;
    email?: string;
    area?: string;
    hoursLabel?: string;
    contextTitle?: string;
    mode?: 'service' | 'product';
  };
}

interface PresetOption {
  id: string;
  label: string;
  buildText: (info: ContactInstructionsEditorProps['userInfo']) => string;
}

const PRESET_OPTIONS: PresetOption[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp preferred',
    buildText: ({ name, phone, hoursLabel, contextTitle, mode }) => {
      const who = name?.trim() ? `I'm ${name.trim()}. ` : '';
      const phoneStr = phone?.trim() ? ` on ${phone.trim()}` : '';
      const hoursStr = hoursLabel?.trim() ? ` (${hoursLabel.trim()})` : '';
      const subject = contextTitle?.trim()
        ? ` Please mention "${contextTitle.trim()}" when messaging.`
        : mode === 'product'
        ? ' Please mention the item you are asking about.'
        : ' Please share a short description or photos of the job.';
      return `Hi! ${who}I prefer to be contacted on WhatsApp${phoneStr}${hoursStr}.${subject}`.slice(
        0,
        500
      );
    },
  },
  {
    id: 'in_app',
    label: '8420 App chat preferred',
    buildText: ({ name, hoursLabel, contextTitle, mode }) => {
      const who = name?.trim() ? `Hi, this is ${name.trim()}. ` : 'Hi! ';
      const hoursStr = hoursLabel?.trim() ? ` I usually reply during ${hoursLabel.trim()}.` : '';
      const target =
        contextTitle?.trim() && mode === 'product'
          ? ` about "${contextTitle.trim()}"`
          : contextTitle?.trim()
          ? ` regarding ${contextTitle.trim()}`
          : '';
      return `${who}Please send me a message through the 8420 Pages app${target} first.${hoursStr} I check my app messages regularly and will reply quickly.`.slice(
        0,
        500
      );
    },
  },
  {
    id: 'email',
    label: 'Email preferred',
    buildText: ({ name, email, contextTitle }) => {
      const who = name?.trim() ? `Hi, this is ${name.trim()}. ` : 'Hi! ';
      const emailStr = email?.trim() ? ` at ${email.trim()}` : '';
      const about = contextTitle?.trim() ? ` regarding "${contextTitle.trim()}"` : '';
      return `${who}I prefer to be contacted via email${emailStr}${about}. Please include your name, area in Postmasburg, and a brief note so I can respond properly.`.slice(
        0,
        500
      );
    },
  },
  {
    id: 'call',
    label: 'Phone call preferred',
    buildText: ({ name, phone, hoursLabel, contextTitle }) => {
      const who = name?.trim() ? `Ask for ${name.trim()} — ` : '';
      const phoneStr = phone?.trim() ? ` on ${phone.trim()}` : '';
      const hoursStr = hoursLabel?.trim() ? ` between ${hoursLabel.trim()}` : '';
      const about = contextTitle?.trim() ? ` about ${contextTitle.trim()}` : '';
      return `${who}Please give me a direct call${phoneStr}${hoursStr}${about} for the fastest response.`.slice(
        0,
        500
      );
    },
  },
  {
    id: 'viewing_quote',
    label: 'Arrange first / quote note',
    buildText: ({ phone, area, hoursLabel, contextTitle, mode }) => {
      const phoneStr = phone?.trim() ? ` on ${phone.trim()}` : ' on 8420 Pages';
      const areaStr = area?.trim() ? ` in ${area.trim()}` : ' in Postmasburg';
      const hoursStr = hoursLabel?.trim() ? ` (${hoursLabel.trim()})` : '';
      if (mode === 'product') {
        const item = contextTitle?.trim() ? `"${contextTitle.trim()}"` : 'this item';
        return `Please WhatsApp or message me${phoneStr} before coming over${areaStr}${hoursStr} so I can confirm ${item} is still available and set a time.`.slice(
          0,
          500
        );
      }
      return `Please WhatsApp or chat with me${phoneStr}${hoursStr} before booking so we can confirm availability${areaStr} and prepare an accurate quote.`.slice(
        0,
        500
      );
    },
  },
];

export const ContactInstructionsEditor: React.FC<ContactInstructionsEditorProps> = ({
  value,
  onChange,
  userInfo,
}) => {
  const remaining = 500 - value.length;

  return (
    <div className="pt-3 border-t border-[#ECEAE3] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
          <MessageSquareText size={14} className="text-[#1B5E3F]" />
          <span>Special contact message for buyers / customers (optional)</span>
        </label>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs font-semibold text-[#B91C1C] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Remove message</span>
          </button>
        )}
      </div>

      <p className="text-[11px] text-[#5E6266] leading-relaxed">
        Tap a preset below to autofill using your details, edit or add to it, or leave blank so
        nothing extra appears under Contact Seller.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_OPTIONS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange(preset.buildText(userInfo))}
            className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#C6DFCD] bg-[#EEF5F0]/75 hover:bg-[#DFECE3] text-[11px] font-semibold text-[#1B5E3F] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Sparkles size={11} />
            <span>{preset.label}</span>
          </button>
        ))}
      </div>

      <textarea
        rows={3}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g. I prefer to be contacted on WhatsApp 082... Please mention the item name so I can reply faster."
        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-xs sm:text-sm text-[#181A1B] placeholder:text-[#8D9297] focus:outline-none focus:border-[#1B5E3F]"
      />
      <div className="flex items-center justify-between text-[11px] text-[#6B7075]">
        <span>
          {value.trim().length > 0
            ? 'Shown with a one-click Copy button alongside WhatsApp.'
            : 'Currently blank — nothing will be shown to buyers.'}
        </span>
        <span className="tabular-nums">{remaining} chars left</span>
      </div>
    </div>
  );
};
