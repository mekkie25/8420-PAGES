import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Star,
  X,
} from 'lucide-react';
import { ProviderProfile, Review } from '../types';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { evaluateContactChannels } from '../utils/contactAvailability';
import { formatServicePriceDisplay } from '../utils/categoryExperiences';

interface ProviderQuickViewModalProps {
  provider: ProviderProfile;
  allProviders?: ProviderProfile[];
  reviews: Review[];
  matchReason?: string;
  isSaved?: boolean;
  onToggleSave?: (provider: ProviderProfile) => void;
  onSaveNumber?: (provider: ProviderProfile) => void;
  onClose: () => void;
  onNavigateProvider?: (provider: ProviderProfile) => void;
  onOpenFullProfile: (provider: ProviderProfile) => void;
  onOpenProviderServices?: (provider: ProviderProfile) => void;
  onContactInApp: (provider: ProviderProfile) => void | Promise<void>;
}

export const ProviderQuickViewModal: React.FC<ProviderQuickViewModalProps> = ({
  provider,
  allProviders = [],
  reviews,
  matchReason,
  isSaved = false,
  onToggleSave,
  onSaveNumber,
  onClose,
  onNavigateProvider,
  onOpenFullProfile,
  onOpenProviderServices,
  onContactInApp,
}) => {
  const touchStartXRef = useRef<number | null>(null);
  const [expandedPhotoIdx, setExpandedPhotoIdx] = useState<number | null>(null);

  useEffect(() => {
    setExpandedPhotoIdx(null);
  }, [provider.id]);

  const visibleReviews = reviews.filter((r) => r.providerId === provider.id && !r.hiddenByAdmin);
  const avgRating =
    visibleReviews.length > 0
      ? (visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length).toFixed(1)
      : null;

  const swipeList = useMemo(
    () => (allProviders.length > 0 ? allProviders : [provider]),
    [allProviders, provider]
  );

  const currentPos = useMemo(() => {
    const idx = swipeList.findIndex((p) => p.id === provider.id);
    return idx >= 0 ? idx : 0;
  }, [swipeList, provider.id]);

  const canSwipe = swipeList.length > 1 && Boolean(onNavigateProvider);

  const zoomablePhotos = useMemo(() => {
    const list: Array<{ id: string; url: string; caption: string; workPhotoId?: string }> = [];
    if (provider.coverPhoto && !provider.coverPhoto.startsWith('avatar:')) {
      list.push({
        id: 'cover-photo',
        url: provider.coverPhoto,
        caption: `${provider.businessName} — Cover photo`,
      });
    }
    if (provider.profilePhoto && !provider.profilePhoto.startsWith('avatar:')) {
      list.push({
        id: 'profile-photo',
        url: provider.profilePhoto,
        caption: `${provider.businessName} — Business logo / photo`,
      });
    }
    provider.workPhotos.forEach((p) => {
      list.push({
        id: p.id,
        url: p.url,
        caption: p.caption || `${provider.businessName} — Recent work`,
        workPhotoId: p.id,
      });
    });
    return list;
  }, [provider.businessName, provider.coverPhoto, provider.profilePhoto, provider.workPhotos]);

  const goPrev = () => {
    if (!canSwipe || !onNavigateProvider) return;
    const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
    onNavigateProvider(swipeList[prevIdx]);
  };

  const goNext = () => {
    if (!canSwipe || !onNavigateProvider) return;
    const nextIdx = (currentPos + 1) % swipeList.length;
    onNavigateProvider(swipeList[nextIdx]);
  };

  const goPrevPhoto = () => {
    if (zoomablePhotos.length <= 1) return;
    setExpandedPhotoIdx((prev) =>
      prev === null ? 0 : (prev - 1 + zoomablePhotos.length) % zoomablePhotos.length
    );
  };

  const goNextPhoto = () => {
    if (zoomablePhotos.length <= 1) return;
    setExpandedPhotoIdx((prev) =>
      prev === null ? 0 : (prev + 1) % zoomablePhotos.length
    );
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (expandedPhotoIdx !== null) {
          setExpandedPhotoIdx(null);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight') {
        if (expandedPhotoIdx !== null) {
          if (zoomablePhotos.length > 1) {
            setExpandedPhotoIdx((prev) =>
              prev === null ? 0 : (prev + 1) % zoomablePhotos.length
            );
          }
        } else if (canSwipe && onNavigateProvider) {
          const nextIdx = (currentPos + 1) % swipeList.length;
          onNavigateProvider(swipeList[nextIdx]);
        }
      } else if (e.key === 'ArrowLeft') {
        if (expandedPhotoIdx !== null) {
          if (zoomablePhotos.length > 1) {
            setExpandedPhotoIdx((prev) =>
              prev === null ? 0 : (prev - 1 + zoomablePhotos.length) % zoomablePhotos.length
            );
          }
        } else if (canSwipe && onNavigateProvider) {
          const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
          onNavigateProvider(swipeList[prevIdx]);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    canSwipe,
    currentPos,
    expandedPhotoIdx,
    onClose,
    onNavigateProvider,
    swipeList,
    zoomablePhotos.length,
  ]);

  const popularServices = useMemo(() => {
    const selectedIds = Array.isArray(provider.popularServiceIds)
      ? provider.popularServiceIds
      : [];
    if (selectedIds.length > 0) {
      const byId = new Map(provider.services.map((s) => [s.id, s]));
      const picked = selectedIds
        .map((id) => byId.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      if (picked.length > 0) {
        return picked.slice(0, 4);
      }
    }
    return provider.services.slice(0, 4);
  }, [provider.popularServiceIds, provider.services]);

  const showRecentWork =
    provider.workPhotos.length > 0 && provider.showRecentWorkInQuickView !== false;

  const openServicesTab = () => {
    if (onOpenProviderServices) {
      onOpenProviderServices(provider);
    } else {
      onOpenFullProfile(provider);
    }
  };

  const activeZoomPhoto =
    expandedPhotoIdx !== null ? zoomablePhotos[expandedPhotoIdx] ?? null : null;
  const hasRealCover = Boolean(provider.coverPhoto && !provider.coverPhoto.startsWith('avatar:'));
  const hasRealProfilePhoto = Boolean(
    provider.profilePhoto && !provider.profilePhoto.startsWith('avatar:')
  );
  const externalBookingLinks = useMemo(
    () =>
      evaluateContactChannels(
        {
          displayName: provider.businessName,
          websiteUrl: provider.websiteUrl,
          customLinks: provider.customLinks,
        },
        new Date()
      ).links,
    [provider.businessName, provider.websiteUrl, provider.customLinks]
  );
  const isBnbCategory =
    provider.category === 'B&Bs & Guest Houses' ||
    provider.category.toLowerCase().includes('b&b') ||
    provider.category.toLowerCase().includes('guest house');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:px-16 md:py-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view for ${provider.businessName}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null || !canSwipe || expandedPhotoIdx !== null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 55) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
      >
        {canSwipe && expandedPhotoIdx === null && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-2 md:-left-14 top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/95 hover:bg-white text-[#181A1B] border border-[#E5E3DC] shadow-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Previous service business"
              title="Previous business"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-2 md:-right-14 top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/95 hover:bg-white text-[#181A1B] border border-[#E5E3DC] shadow-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Next service business"
              title="Next business"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        <div
          className={`relative bg-white w-full max-h-[90vh] rounded-t-3xl md:rounded-2xl border border-[#E5E3DC] flex flex-col overflow-hidden shadow-xl ${
            activeZoomPhoto ? 'h-[85vh] md:h-[80vh]' : ''
          }`}
        >
          {/* Full Quick-Look-Window Photo Lightbox */}
          {activeZoomPhoto && expandedPhotoIdx !== null && (
            <div className="absolute inset-0 z-40 bg-[#121314] text-white flex flex-col">
              <div className="px-4 sm:px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3 shrink-0 bg-black/35">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-white/65">
                    Photo {expandedPhotoIdx + 1} of {zoomablePhotos.length}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">
                    {activeZoomPhoto.caption}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setExpandedPhotoIdx(null)}
                    className="min-h-[36px] px-3 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Minimize2 size={14} />
                    <span>Back to Quick View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedPhotoIdx(null)}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                    aria-label="Close expanded photo"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 relative flex items-center justify-center p-3 sm:p-5 select-none">
                {activeZoomPhoto.url.startsWith('svg:') ? (
                  <div
                    className="w-full max-w-lg cursor-zoom-out"
                    onClick={() => setExpandedPhotoIdx(null)}
                  >
                    <WorkPhotoTile
                      url={activeZoomPhoto.url}
                      caption={activeZoomPhoto.caption}
                      aspectClass="aspect-[4/3]"
                    />
                  </div>
                ) : (
                  <img
                    src={activeZoomPhoto.url}
                    alt={activeZoomPhoto.caption}
                    referrerPolicy="no-referrer"
                    onClick={() => setExpandedPhotoIdx(null)}
                    className="max-w-full max-h-full w-auto h-auto object-contain cursor-zoom-out"
                  />
                )}

                {zoomablePhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrevPhoto}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={goNextPhoto}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Next photo"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              {zoomablePhotos.length > 1 && (
                <div className="px-4 py-2.5 border-t border-white/15 bg-black/40 flex items-center gap-2 overflow-x-auto shrink-0">
                  {zoomablePhotos.map((zp, idx) => (
                    <button
                      key={zp.id}
                      type="button"
                      onClick={() => setExpandedPhotoIdx(idx)}
                      className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                        idx === expandedPhotoIdx
                          ? 'border-[#34D399] opacity-100'
                          : 'border-white/20 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {zp.url.startsWith('svg:') ? (
                        <div className="w-full h-full bg-[#1B5E3F] text-white text-[9px] font-semibold flex items-center justify-center px-1 text-center leading-tight">
                          {zp.caption.slice(0, 14)}
                        </div>
                      ) : (
                        <img src={zp.url} alt={zp.caption} className="w-full h-full object-cover" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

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
              {canSwipe && (
                <span className="px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[11px] font-semibold text-[#5E6266] tabular-nums">
                  {currentPos + 1}/{swipeList.length}
                </span>
              )}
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
            {/* Optional Cover Banner Preview (Clickable to Expand) */}
            {hasRealCover && (
              <button
                type="button"
                onClick={() => {
                  const idx = zoomablePhotos.findIndex((p) => p.id === 'cover-photo');
                  if (idx >= 0) setExpandedPhotoIdx(idx);
                }}
                className="w-full h-36 sm:h-44 rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#EFECE6] relative group cursor-zoom-in block text-left"
              >
                <img
                  src={provider.coverPhoto}
                  alt={`${provider.businessName} cover`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                  <Maximize2 size={11} />
                  <span>Expand cover</span>
                </span>
              </button>
            )}

            {/* Identity & rating */}
            <div className="flex items-start gap-4">
              {hasRealProfilePhoto ? (
                <button
                  type="button"
                  onClick={() => {
                    const idx = zoomablePhotos.findIndex((p) => p.id === 'profile-photo');
                    if (idx >= 0) setExpandedPhotoIdx(idx);
                  }}
                  className="shrink-0 cursor-zoom-in group relative"
                  title="Click to expand business photo"
                >
                  <ProviderAvatar
                    src={provider.profilePhoto}
                    name={provider.businessName}
                    sizeClass="w-14 h-14"
                    shape={provider.avatarShape}
                  />
                </button>
              ) : (
                <ProviderAvatar
                  src={provider.profilePhoto}
                  name={provider.businessName}
                  sizeClass="w-14 h-14"
                  shape={provider.avatarShape}
                />
              )}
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
                <div className="flex items-start gap-2 min-w-0">
                  <Phone size={15} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[#6B7075]">Contact</span>
                    <span className="font-mono font-medium text-[#181A1B] break-all">
                      {provider.phone || provider.email || 'Message in App'}
                    </span>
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
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                  Popular services &amp; guide prices
                </h3>
              </div>
              <div className="divide-y divide-[#F0EEE8] border border-[#E5E3DC] rounded-xl px-3.5">
                {popularServices.map((srv) => (
                  <div key={srv.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#181A1B] truncate">{srv.name}</span>
                    <span className="font-semibold text-[#181A1B] tabular-nums whitespace-nowrap shrink-0">
                      {formatServicePriceDisplay(srv)}
                    </span>
                  </div>
                ))}
                {popularServices.length === 0 && (
                  <p className="py-3 text-xs text-[#5E6266]">
                    Open full profile for full price list &amp; custom quotes.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={openServicesTab}
                className="w-full min-h-[38px] px-3.5 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0] hover:bg-[#DFECE3] text-[#1B5E3F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>
                  {provider.services.length > popularServices.length
                    ? `More (+${provider.services.length - popularServices.length} more services on full profile)`
                    : 'More — See Full Services & Instant Estimator'}
                </span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Direct Booking / External Links (highlighted especially for B&Bs & Guest Houses) */}
            {externalBookingLinks.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
                  {isBnbCategory ? 'Direct Room Booking Links' : 'Website & External Links'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {externalBookingLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink size={14} />
                      <span>{isBnbCategory ? `Book via ${link.label}` : link.label}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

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
                  customLinks: provider.customLinks,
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
              <p className="text-[11px] text-[#7F1D1D] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 flex items-start gap-1.5 leading-relaxed">
                <AlertTriangle size={13} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>
                  We ban reported scammers, but stay cautious: confirm quotes in writing, avoid
                  large upfront deposits before materials reach your gate, and report suspicious
                  activity.
                </span>
              </p>
            </div>

            {/* Optional Mini Work Preview (Click any tile to expand) */}
            {showRecentWork && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                    Recent work ({provider.workPhotos.length} photos)
                  </h3>
                  <span className="text-[11px] font-medium text-[#1B5E3F]">
                    Click photo to expand
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {provider.workPhotos.slice(0, 3).map((photo) => {
                    const zoomIdx = zoomablePhotos.findIndex((zp) => zp.workPhotoId === photo.id);
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => {
                          if (zoomIdx >= 0) setExpandedPhotoIdx(zoomIdx);
                        }}
                        className="relative group cursor-zoom-in rounded-xl overflow-hidden text-left focus:outline-none focus:ring-2 focus:ring-[#1B5E3F]"
                        title={`Expand ${photo.caption || 'photo'}`}
                      >
                        <WorkPhotoTile url={photo.url} caption={photo.caption} />
                        <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center opacity-85 group-hover:opacity-100">
                          <Maximize2 size={12} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-5 py-4 bg-[#FAF9F6] border-t border-[#E5E3DC] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenFullProfile(provider)}
              className="w-full min-h-[46px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>View Full Profile &amp; Book</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


