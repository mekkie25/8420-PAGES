import React, { useState } from 'react';
import { ArrowRight, Bookmark, MapPin, Star } from 'lucide-react';
import { ProviderProfile } from '../types';
import { getCategoryIcon, ProviderAvatar, SVG_PRESETS } from './PortfolioVisual';
import { formatServicePriceDisplay } from '../utils/categoryExperiences';
import {
  getActiveSpecialOccasionForDate,
  SPECIAL_OCCASION_REASON_LABELS,
} from '../utils/workingSchedule';

interface ProviderCardProps {
  provider: ProviderProfile;
  avgRating: number;
  reviewCount: number;
  matchReason?: string;
  isRecommended?: boolean;
  isSaved?: boolean;
  onToggleSave?: (provider: ProviderProfile) => void;
  onSelect: (provider: ProviderProfile) => void;
}

const CATEGORY_SHOWCASE_THEMES: Record<string, { bg: string; fg: string }> = {
  Plumbing: { bg: '#EBF4F0', fg: '#1B5E3F' },
  Electrical: { bg: '#EDF2F7', fg: '#1E3A5F' },
  'Solar & Backup Power': { bg: '#FEF5E7', fg: '#B45309' },
  'Baking & Catering': { bg: '#FDF1EE', fg: '#9B2226' },
  Tutoring: { bg: '#EEF2FA', fg: '#2B4C7E' },
  Mechanics: { bg: '#EFF1F4', fg: '#27272A' },
  'Auto Body & Tyres': { bg: '#EFF1F4', fg: '#27272A' },
  'Beauty & Hair': { bg: '#FBF0F4', fg: '#9D174D' },
  Cleaning: { bg: '#ECF6F5', fg: '#115E59' },
  Photography: { bg: '#F4F2EE', fg: '#3F4E4F' },
  'Accounting & Tax': { bg: '#EEF2F6', fg: '#1F3A52' },
  Gardening: { bg: '#EEF5EF', fg: '#1B5E3F' },
};

/**
 * Dual-layout ProviderCard:
 * - Mobile (< md): clean, unobstructed banner photo + Name & Save button + Location + Quick description.
 * - PC / Desktop (md+): full rich directory card with banner badges, rating/years row, avatar, top services & prices, and View & Book footer.
 */
export const ProviderCard: React.FC<ProviderCardProps> = ({
  provider,
  avgRating,
  reviewCount,
  matchReason,
  isRecommended = false,
  isSaved = false,
  onToggleSave,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const primaryArea = provider.serviceArea.split(',')[0]?.trim() || provider.serviceArea;

  const realWorkPhoto = provider.workPhotos.find(
    (wp) => wp.url && !wp.url.startsWith('svg:')
  );
  const heroImageUrl =
    (provider.coverPhoto && !provider.coverPhoto.startsWith('svg:')
      ? provider.coverPhoto
      : '') ||
    realWorkPhoto?.url ||
    (provider.profilePhoto &&
    !provider.profilePhoto.startsWith('avatar:') &&
    !provider.profilePhoto.startsWith('svg:')
      ? provider.profilePhoto
      : '');

  const svgWorkTile = provider.workPhotos.find((wp) => wp.url.startsWith('svg:'));
  const svgPreset = svgWorkTile ? SVG_PRESETS[svgWorkTile.url] : undefined;
  const categoryTheme = CATEGORY_SHOWCASE_THEMES[provider.category] || {
    bg: '#EFF4F1',
    fg: '#1B5E3F',
  };
  const showcaseBg = svgPreset?.bg || categoryTheme.bg;
  const showcaseFg = svgPreset?.fg || categoryTheme.fg;
  const showcaseCaption =
    svgWorkTile?.caption ||
    provider.workPhotos[0]?.caption ||
    provider.services[0]?.name ||
    provider.category;

  const CategoryIcon = getCategoryIcon(provider.category);
  const previewServices = provider.services.slice(0, 2);
  const remainingServicesCount = Math.max(0, provider.services.length - previewServices.length);
  const activeSpecialOccasion = getActiveSpecialOccasionForDate(provider.specialOccasions, new Date());
  const shortDescription =
    provider.description?.trim() ||
    provider.services.map((s) => s.name).filter(Boolean).slice(0, 3).join(', ') ||
    provider.category;

  return (
    <article
      onClick={() => onSelect(provider)}
      className={`group bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
        isRecommended
          ? 'border-[#1B5E3F] ring-1 ring-[#1B5E3F]/25 shadow-sm'
          : 'border-[#E5E3DC] hover:border-[#BDB8AA]'
      }`}
    >
      <div>
        {/* Banner Photo — completely clean on mobile, rich with corner icon & save on PC */}
        <div className="relative h-32 sm:h-36 md:h-40 w-full overflow-hidden bg-[#F3F2EE] border-b border-[#EFECE6]">
          {/* PC-only top-left category icon badge */}
          <div
            className="hidden md:flex absolute top-2.5 left-2.5 z-20 w-9 h-9 rounded-xl bg-white/95 border border-black/10 items-center justify-center shadow-sm"
            title={provider.category}
            aria-label={provider.category}
          >
            <CategoryIcon className="w-[18px] h-[18px]" style={{ color: showcaseFg }} />
          </div>

          {heroImageUrl && !imgFailed ? (
            provider.coverFitMode === 'contain_border' && heroImageUrl === provider.coverPhoto ? (
              <div className="relative w-full h-full bg-[#181A1B] flex items-center justify-center">
                <img
                  src={heroImageUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
                />
                <img
                  src={heroImageUrl}
                  alt={`${provider.businessName} banner`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="relative z-10 max-w-full max-h-full object-contain p-1.5"
                />
                <div
                  className="hidden md:block absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 via-black/15 to-transparent z-20 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            ) : (
              <>
                <img
                  src={heroImageUrl}
                  alt={`${provider.businessName} banner`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <div
                  className="hidden md:block absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 via-black/15 to-transparent"
                  aria-hidden="true"
                />
              </>
            )
          ) : (
            <div
              className="w-full h-full relative"
              style={{
                background: `linear-gradient(135deg, ${showcaseBg} 0%, #FFFFFF 100%)`,
              }}
            >
              {/* Mobile: calm faint icon only (no clutter text over banner) */}
              <div className="md:hidden w-full h-full flex items-center justify-center">
                <CategoryIcon className="w-9 h-9 opacity-25" style={{ color: showcaseFg }} />
              </div>
              {/* PC: showcase caption */}
              <div className="hidden md:flex w-full h-full px-4 pb-4 pt-14 flex-col justify-end">
                <span
                  className="text-[11px] font-semibold tracking-tight opacity-85 truncate"
                  style={{ color: showcaseFg }}
                >
                  {svgPreset?.label || provider.category}
                </span>
                <p className="text-sm font-medium text-[#181A1B] line-clamp-2 leading-snug mt-0.5">
                  {showcaseCaption}
                </p>
              </div>
            </div>
          )}

          {/* PC-only top-right floating bookmark */}
          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(provider);
              }}
              className={`hidden md:flex absolute top-2.5 right-2.5 z-20 min-h-[38px] min-w-[38px] rounded-xl border items-center justify-center cursor-pointer transition-colors shadow-xs ${
                isSaved
                  ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                  : 'bg-white/95 border-white/80 text-[#181A1B] hover:bg-[#EEF5F0]'
              }`}
              aria-label={isSaved ? 'Remove from Saved' : 'Save business profile'}
            >
              <Bookmark size={15} className={isSaved ? 'fill-white' : ''} />
            </button>
          )}
        </div>

        {/* MOBILE BODY (< md): Business Name + Save button, Location, Quick Description */}
        <div className="md:hidden p-3 flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display font-bold text-[15px] text-[#181A1B] group-hover:text-[#1B5E3F] transition-colors leading-snug line-clamp-2 min-w-0">
              {provider.businessName}
            </h3>
            {onToggleSave && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSave(provider);
                }}
                className={`min-h-[34px] min-w-[34px] -mt-0.5 -mr-1 rounded-lg border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                  isSaved
                    ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                    : 'bg-white border-[#E5E3DC] text-[#5E6266] hover:border-[#1B5E3F] hover:text-[#1B5E3F]'
                }`}
                aria-label={isSaved ? 'Remove from Saved' : 'Save business'}
                title={isSaved ? 'Saved' : 'Save'}
              >
                <Bookmark size={15} className={isSaved ? 'fill-white' : ''} />
              </button>
            )}
          </div>

          <p className="inline-flex items-center gap-1 text-xs text-[#5E6266] truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6B7075]" />
            <span className="truncate">{primaryArea}</span>
          </p>

          <p className="text-xs text-[#42464A] line-clamp-2 leading-relaxed">
            {shortDescription}
          </p>

          {matchReason && (
            <p className="mt-1 text-xs font-medium text-[#1B5E3F] bg-[#EEF5F0] rounded-lg px-2.5 py-1.5 leading-snug">
              {matchReason}
            </p>
          )}
        </div>

        {/* PC / DESKTOP BODY (md+): Full Rich Card */}
        <div className="hidden md:block p-4 space-y-2.5">
          {/* Metadata Line */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#5E6266]">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {isRecommended && (
                <>
                  <span className="font-bold text-[#1B5E3F] shrink-0">Best match</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="font-medium text-[#181A1B] truncate">{provider.category}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">
                {provider.yearsExperience} yrs
              </span>
            </div>

            {reviewCount === 0 ? (
              <span className="text-xs font-semibold text-[#1B5E3F] whitespace-nowrap shrink-0">
                New
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#181A1B] tabular-nums whitespace-nowrap shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                {avgRating.toFixed(1)}
                <span className="font-normal text-[#5E6266]">({reviewCount})</span>
              </span>
            )}
          </div>

          {/* Business Identity */}
          <div className="flex items-center gap-3">
            <ProviderAvatar
              src={provider.profilePhoto}
              name={provider.businessName}
              sizeClass="w-11 h-11"
              shape={provider.avatarShape}
            />
            <div className="min-w-0 flex-1">
              <h3 className="font-display font-bold text-[17px] text-[#181A1B] group-hover:text-[#1B5E3F] transition-colors leading-tight truncate">
                {provider.businessName}
              </h3>
              <p className="text-xs text-[#5E6266] truncate">{provider.ownerName}</p>
            </div>
          </div>

          {/* Today's Special Occasion Notice */}
          {activeSpecialOccasion && (
            <p className="text-[11px] font-medium text-[#78350F] bg-[#FEF9EC] border border-[#F5E0A3] rounded-lg px-2.5 py-1 leading-snug">
              Today:{' '}
              {activeSpecialOccasion.title ||
                SPECIAL_OCCASION_REASON_LABELS[activeSpecialOccasion.reasonType]}
            </p>
          )}

          {/* Smart Search Match Reason */}
          {matchReason && (
            <p className="text-xs font-medium text-[#1B5E3F] bg-[#EEF5F0] rounded-xl px-3 py-2 leading-snug">
              {matchReason}
            </p>
          )}

          {/* Featured Services & Transparent Prices Preview */}
          {previewServices.length > 0 ? (
            <div className="pt-2 border-t border-[#F0EEE8] space-y-1.5">
              {previewServices.map((svc) => (
                <div key={svc.id} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[#42464A] truncate">{svc.name}</span>
                  <span className="font-semibold text-[#181A1B] tabular-nums whitespace-nowrap shrink-0">
                    {formatServicePriceDisplay(svc)}
                  </span>
                </div>
              ))}
              {remainingServicesCount > 0 && (
                <p className="text-[11px] text-[#6B7075]">
                  +{remainingServicesCount} more service{remainingServicesCount === 1 ? '' : 's'}
                </p>
              )}
            </div>
          ) : (
            <p className="pt-2 border-t border-[#F0EEE8] text-xs text-[#42464A] line-clamp-2 leading-relaxed">
              {provider.description}
            </p>
          )}
        </div>
      </div>

      {/* PC / DESKTOP Footer Action */}
      <div className="hidden md:flex px-4 pb-4 pt-2 border-t border-[#F0EEE8] items-center justify-between gap-2 bg-[#FCFBF9]">
        <span className="inline-flex items-center gap-1 text-xs text-[#5E6266] truncate">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6B7075]" />
          <span className="truncate">{primaryArea}</span>
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#1B5E3F] group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
          <span>View &amp; Book</span>
          <ArrowRight className="w-4 h-4" />
        </span>
      </div>
    </article>
  );
};
