import React from 'react';
import { Globe, Plus, Trash2 } from 'lucide-react';
import { ExternalLinkItem } from '../types';

interface CustomLinksEditorProps {
  customLinks?: ExternalLinkItem[];
  legacyWebsiteUrl?: string;
  category?: string;
  onChange: (nextLinks: ExternalLinkItem[], primaryUrl: string) => void;
  maxLinks?: number;
}

const BNB_BOOKING_PRESETS = ['Booking.com', 'Airbnb', 'NightsBridge', 'LekkeSlaap', 'Direct Booking Website'];

export function resolveEditableLinks(
  customLinks?: ExternalLinkItem[],
  legacyWebsiteUrl?: string
): ExternalLinkItem[] {
  if (Array.isArray(customLinks) && customLinks.length > 0) {
    return customLinks;
  }
  const trimmed = (legacyWebsiteUrl || '').trim();
  if (trimmed) {
    return [{ id: 'link-1', label: 'Website', url: trimmed }];
  }
  return [];
}

export const CustomLinksEditor: React.FC<CustomLinksEditorProps> = ({
  customLinks,
  legacyWebsiteUrl,
  category,
  onChange,
  maxLinks = 12,
}) => {
  const links = resolveEditableLinks(customLinks, legacyWebsiteUrl);
  const isBnbCategory =
    category === 'B&Bs & Guest Houses' ||
    (category || '').toLowerCase().includes('b&b') ||
    (category || '').toLowerCase().includes('guest house');

  const emitChange = (next: ExternalLinkItem[]) => {
    const firstValid = next.find((l) => l.url.trim().length > 0)?.url.trim() || '';
    onChange(next, firstValid);
  };

  const handleAdd = (presetLabel?: string) => {
    if (links.length >= maxLinks) return;
    emitChange([
      ...links,
      {
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: presetLabel || (links.length === 0 ? (isBnbCategory ? 'Booking.com' : 'Website') : ''),
        url: '',
      },
    ]);
  };

  const handleUpdate = (id: string, patch: Partial<ExternalLinkItem>) => {
    emitChange(links.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleRemove = (id: string) => {
    emitChange(links.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-[#E5E3DC]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
            <Globe size={14} className="text-[#1B5E3F]" />
            <span>
              {isBnbCategory
                ? 'Direct Room Booking & Guest House Links (Booking.com, Airbnb, NightsBridge, Website)'
                : 'Website & Custom Links (optional · e.g. Google Docs, Portfolio, Facebook)'}
            </span>
          </p>
          <p className="text-[11px] text-[#5E6266]">
            {isBnbCategory
              ? 'Paste your Booking.com, Airbnb, NightsBridge, LekkeSlaap, or own booking page URL so guests can book a room in 1 tap from your profile.'
              : 'Give each link your own label so customers know whether it opens your website, Google Docs gallery, Facebook page, or price brochure.'}
          </p>
        </div>
        {links.length < maxLinks && (
          <button
            type="button"
            onClick={() => handleAdd()}
            className="min-h-[34px] px-3 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus size={13} />
            <span>{isBnbCategory ? 'Add booking link' : 'Add link'}</span>
          </button>
        )}
      </div>

      {isBnbCategory && links.length < maxLinks && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#5E6266]">Quick add:</span>
          {BNB_BOOKING_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleAdd(preset)}
              className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] hover:bg-[#DCECE1] border border-[#C6DFCD] text-[11px] font-semibold text-[#1B5E3F] cursor-pointer"
            >
              + {preset}
            </button>
          ))}
        </div>
      )}

      {links.length === 0 ? (
        <div className="p-3 rounded-xl bg-white border border-dashed border-[#D4D0C5] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E6266]">
          <span>
            {isBnbCategory
              ? 'No direct booking links added yet.'
              : 'No website or portfolio links added yet.'}
          </span>
          <button
            type="button"
            onClick={() => handleAdd()}
            className="font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
          >
            {isBnbCategory ? '+ Add Booking.com / Room link' : '+ Add your first link'}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {links.map((link, idx) => (
            <div
              key={link.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-white border border-[#E5E3DC] items-center"
            >
              <div className="sm:col-span-4">
                <label className="sr-only">Link name {idx + 1}</label>
                <input
                  type="text"
                  maxLength={60}
                  value={link.label}
                  onChange={(e) => handleUpdate(link.id, { label: e.target.value })}
                  placeholder={
                    isBnbCategory
                      ? 'Label (e.g. Booking.com, Airbnb)'
                      : 'Label (e.g. Google Docs, Website)'
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-7">
                <label className="sr-only">Link URL {idx + 1}</label>
                <input
                  type="url"
                  maxLength={240}
                  value={link.url}
                  onChange={(e) => handleUpdate(link.id, { url: e.target.value })}
                  placeholder={
                    isBnbCategory ? 'https://www.booking.com/hotel/za/...' : 'https://...'
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemove(link.id)}
                  aria-label="Remove link"
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
