import React from 'react';
import { Clock, MapPin, Star, ArrowRight } from 'lucide-react';
import { ProviderProfile } from '../types';
import { ProviderAvatar } from './PortfolioVisual';
import { formatServicePriceDisplay } from '../utils/categoryExperiences';

interface ProviderCardProps {
  provider: ProviderProfile;
  avgRating: number;
  reviewCount: number;
  matchReason?: string;
  onSelect: (provider: ProviderProfile) => void;
}

export const ProviderCard: React.FC<ProviderCardProps> = ({
  provider,
  avgRating,
  reviewCount,
  matchReason,
  onSelect,
}) => {
  const firstPrice = provider.services[0]
    ? formatServicePriceDisplay(provider.services[0])
    : undefined;

  return (
    <article className="bg-white rounded-2xl border border-[#E5E3DC] p-5 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C9C5B9]">
      <div>
        {/* Clean unboxed metadata header line */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#5E6266] mb-3">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-medium text-[#181A1B] truncate">{provider.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">{provider.yearsExperience} yrs exp</span>
          </div>
          {reviewCount === 0 ? (
            <span className="text-xs font-semibold text-[#1B5E3F] whitespace-nowrap shrink-0">
              New
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#181A1B] tabular-nums whitespace-nowrap shrink-0">
              <Star size={14} className="fill-[#D97706] text-[#D97706]" />
              {avgRating.toFixed(1)}
              <span className="font-normal text-[#5E6266]">({reviewCount})</span>
            </span>
          )}
        </div>

        {/* Business identity */}
        <div className="flex items-start gap-3.5">
          <ProviderAvatar src={provider.profilePhoto} name={provider.businessName} />
          <div className="min-w-0 flex-1">
            <h3 className="font-display font-semibold text-lg text-[#181A1B] leading-snug">
              {provider.businessName}
            </h3>
            <p className="text-sm text-[#5E6266] truncate">{provider.ownerName}</p>
          </div>
        </div>

        {/* AI match reason when shown from smart search */}
        {matchReason && (
          <p className="mt-3 text-sm font-medium text-[#1B5E3F] bg-[#EEF5F0] rounded-xl px-3.5 py-2.5 leading-snug">
            {matchReason}
          </p>
        )}

        <p className="mt-3 text-sm text-[#42464A] leading-relaxed line-clamp-2">
          {provider.description}
        </p>

        {/* Key practical facts */}
        <div className="mt-4 pt-3 border-t border-[#F0EEE8] space-y-1.5 text-xs text-[#5E6266]">
          <div className="flex items-center gap-2">
            <Clock size={14} className="shrink-0 text-[#7A7E82]" />
            <span className="truncate">{provider.workingHours}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={14} className="shrink-0 text-[#7A7E82]" />
            <span className="truncate">{provider.serviceArea}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#F0EEE8] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[#6B7075]">Typical price</span>
          <span className="text-sm font-semibold text-[#181A1B] tabular-nums truncate block">
            {firstPrice || 'Ask for quote'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelect(provider)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Quick View</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </article>
  );
};
