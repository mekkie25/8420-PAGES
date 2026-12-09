import React from 'react';
import {
  ArrowRight,
  Award,
  Bookmark,
  Clock,
  Flag,
  MapPin,
  Phone,
  Star,
  X,
} from 'lucide-react';
import { ProviderProfile, Review } from '../types';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { formatServicePriceDisplay } from '../utils/categoryExperiences';

interface ProviderQuickViewModalProps {
  provider: ProviderProfile;
  reviews: Review[];
  matchReason?: string;
  isSaved?: boolean;
  onToggleSave?: (provider: ProviderProfile) => void;
  onSaveNumber?: (provider: ProviderProfile) => void;
  onClose: () => void;
  onOpenFullProfile: (provider: ProviderProfile) => void;
  onContactInApp: (provider: ProviderProfile) => void | Promise<void>;
  onFlagProvider: (provider: ProviderProfile) => void;
}

export const ProviderQuickViewModal: React.FC<ProviderQuickViewModalProps> = ({
  provider,
  reviews,
  matchReason,
  isSaved = false,
  onToggleSave,
  onSaveNumber,
  onClose,
  onOpenFullProfile,
  onContactInApp,
  onFlagProvider,
}) => {
  const visibleReviews = reviews.filter((r) => r.providerId === provider.id && !r.hiddenByAdmin);
  const avgRating =
    visibleReviews.length > 0
      ? (visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length).toFixed(1)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view for ${provider.businessName}`}
    >
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-t-3xl md:rounded-2xl border border-[#E5E3DC] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E3DC] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5E6266]">
              Quick Summary · {provider.category}
            </p>
            <h2 className="font-display text-xl font-bold text-[#181A1B] truncate">
              {provider.businessName}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(provider)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isSaved
                    ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                    : 'border-[#E5E3DC] text-[#181A1B] hover:border-[#1B5E3F]'
                }`}
              >
                <Bookmark size={15} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] hover:bg-[#F3F2EE] flex items-center justify-center text-[#181A1B] cursor-pointer shrink-0"
              aria-label="Close quick view"
            >
              <X size={19} />
            </button>
          </div>
        </div>

        {/* Summary Content */}
        <div className="overflow-y-auto p-5 space-y-4">
          {/* Identity & rating */}
          <div className="flex items-start gap-4">
            <ProviderAvatar
              src={provider.profilePhoto}
              name={provider.businessName}
              sizeClass="w-14 h-14"
              shape={provider.avatarShape}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-medium text-[#42464A]">
                  {provider.ownerName} · {provider.yearsExperience} yrs exp
                </span>
                {avgRating ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B] tabular-nums">
                    <Star size={14} className="fill-[#D97706] text-[#D97706]" />
                    {avgRating} ({visibleReviews.length}{' '}
                    {visibleReviews.length === 1 ? 'review' : 'reviews'})
                  </span>
                ) : (
                  <span className="font-semibold text-[#1B5E3F]">New on 8420 Pages</span>
                )}
              </div>

              {matchReason && (
                <p className="text-xs font-medium text-[#1B5E3F] bg-[#EEF5F0] rounded-lg px-3 py-1.5">
                  {matchReason}
                </p>
              )}

              <p className="text-sm text-[#2D3134] leading-relaxed">{provider.description}</p>
            </div>
          </div>

          {/* Key facts grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-xs text-[#42464A]">
            <div className="flex items-start gap-2">
              <Clock size={15} className="text-[#1B5E3F] shrink-0 mt-0.5" />
              <div>
                <span className="block text-[#6B7075]">Working hours</span>
                <span className="font-medium text-[#181A1B]">{provider.workingHours}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <MapPin size={15} className="text-[#1B5E3F] shrink-0 mt-0.5" />
              <div>
                <span className="block text-[#6B7075]">Service area</span>
                <span className="font-medium text-[#181A1B]">{provider.serviceArea}</span>
              </div>
            </div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <Phone size={15} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                <div>
                  <span className="block text-[#6B7075]">Contact number</span>
                  <span className="font-mono font-medium text-[#181A1B]">{provider.phone}</span>
                </div>
              </div>
              {onSaveNumber && provider.phone && (
                <button
                  type="button"
                  onClick={() => onSaveNumber(provider)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-[11px] font-semibold text-[#1B5E3F] cursor-pointer shrink-0"
                >
                  Save No.
                </button>
              )}
            </div>
            <div className="flex items-start gap-2">
              <Award size={15} className="text-[#B45309] shrink-0 mt-0.5" />
              <div>
                <span className="block text-[#6B7075]">Qualifications</span>
                <span className="font-medium text-[#181A1B] line-clamp-2">
                  {provider.qualifications}
                </span>
              </div>
            </div>
          </div>

          {/* Top services preview */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
              Popular services &amp; guide prices
            </h3>
            <div className="divide-y divide-[#F0EEE8] border border-[#E5E3DC] rounded-xl px-3.5">
              {provider.services.slice(0, 3).map((srv) => (
                <div key={srv.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#181A1B] truncate">{srv.name}</span>
                  <span className="font-semibold text-[#181A1B] tabular-nums whitespace-nowrap shrink-0">
                    {formatServicePriceDisplay(srv)}
                  </span>
                </div>
              ))}
              {provider.services.length > 3 && (
                <p className="py-2 text-xs text-[#5E6266]">
                  + {provider.services.length - 3} more service
                  {provider.services.length - 3 === 1 ? '' : 's'} on full profile
                </p>
              )}
            </div>
          </div>

          {/* Direct Contact Options */}
          <div className="p-4 rounded-xl bg-white border border-[#E5E3DC] space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
              Contact {provider.businessName}
            </h3>
            <ContactOptionsPanel
              compact
              target={{
                displayName: provider.businessName,
                phone: provider.phone,
                email: provider.email,
                websiteUrl: provider.websiteUrl,
                workingHours: provider.workingHours,
                contactStartTime: provider.contactStartTime,
                contactEndTime: provider.contactEndTime,
                allowInAppChat: provider.allowInAppChat,
                allowCall: provider.allowCall,
                allowWhatsApp: provider.allowWhatsApp,
                allowEmail: provider.allowEmail,
                contactInstructions: provider.contactInstructions,
                contextLabel: provider.businessName,
              }}
              onContactInApp={() => onContactInApp(provider)}
            />
          </div>

          {/* Mini work preview */}
          {provider.workPhotos.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                Recent work ({provider.workPhotos.length} photos on full profile)
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {provider.workPhotos.slice(0, 3).map((photo) => (
                  <WorkPhotoTile key={photo.id} url={photo.url} caption={photo.caption} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-[#FAF9F6] border-t border-[#E5E3DC] flex flex-col-reverse md:flex-row items-stretch md:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white text-sm font-medium text-[#42464A] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onFlagProvider(provider)}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag size={14} />
              <span>Report</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenFullProfile(provider)}
            className="w-full md:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>View Full Profile &amp; Book</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
};
