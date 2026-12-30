import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Maximize2,
  Minimize2,
  Phone,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { ProviderProfile, Review } from '../types';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { evaluateContactChannels, evaluateScheduleWindow } from '../utils/contactAvailability';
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

const APP_SHARE_URL = 'https://8420.pages.dev';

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
  const [heroPhotoIdx, setHeroPhotoIdx] = useState(0);
  const [expandedPhotoIdx, setExpandedPhotoIdx] = useState<number | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setHeroPhotoIdx(0);
    setExpandedPhotoIdx(null);
    setCopiedShare(false);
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

  const safeHeroIdx = zoomablePhotos.length > 0 ? Math.min(heroPhotoIdx, zoomablePhotos.length - 1) : 0;
  const activeHeroPhoto = zoomablePhotos[safeHeroIdx] ?? null;

  const openStatus = useMemo(() => {
    const schedule = evaluateScheduleWindow(
      {
        workingHours: provider.workingHours,
        workingSchedule: provider.workingSchedule,
        specialOccasions: provider.specialOccasions,
        publicHolidayPolicy: provider.publicHolidayPolicy,
        contactStartTime: provider.contactStartTime,
        contactEndTime: provider.contactEndTime,
      },
      new Date()
    );
    const isExplicit247 = schedule.hoursLabel.toLowerCase().includes('24/7');
    if (!schedule.hasRestrictedHours && !isExplicit247) return null;
    return {
      isOpen: schedule.isWithinHours,
      label: isExplicit247 ? 'Open 24/7' : schedule.isWithinHours ? 'Open now' : 'Closed',
      detail: schedule.hoursLabel,
    };
  }, [
    provider.workingHours,
    provider.workingSchedule,
    provider.specialOccasions,
    provider.publicHolidayPolicy,
    provider.contactStartTime,
    provider.contactEndTime,
  ]);

  const handleShare = async () => {
    const shareText = `${provider.businessName} (${provider.category}) in ${provider.serviceArea} — find them on 8420 Pages Postmasburg: ${APP_SHARE_URL}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${provider.businessName} · 8420 Pages`,
          text: `${provider.businessName} (${provider.category}) in ${provider.serviceArea}`,
          url: APP_SHARE_URL,
        });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // Fallback: ignore if clipboard API unavailable
    }
  };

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

  const goPrevHeroPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (zoomablePhotos.length <= 1) return;
    setHeroPhotoIdx((prev) => (prev - 1 + zoomablePhotos.length) % zoomablePhotos.length);
  };

  const goNextHeroPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (zoomablePhotos.length <= 1) return;
    setHeroPhotoIdx((prev) => (prev + 1) % zoomablePhotos.length);
  };

  const goPrevPhoto = () => {
    if (zoomablePhotos.length <= 1) return;
    setExpandedPhotoIdx((prev) =>
      prev === null ? 0 : (prev - 1 + zoomablePhotos.length) % zoomablePhotos.length
    );
  };

  const goNextPhoto = () => {
    if (zoomablePhotos.length <= 1) return;
    setExpandedPhotoIdx((prev) => (prev === null ? 0 : (prev + 1) % zoomablePhotos.length));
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
  const hasRealProfilePhoto = Boolean(
    provider.profilePhoto && !provider.profilePhoto.startsWith('avatar:')
  );
  const hasHeroGallery = zoomablePhotos.length > 0 && activeHeroPhoto !== null;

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

  const glassCircleBtnClass =
    'w-10 h-10 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-sm flex items-center justify-center cursor-pointer transition-all active:scale-95 shrink-0';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:px-16 md:py-6"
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
              className="hidden md:flex absolute -left-14 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.22)] items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Previous service business"
              title="Previous business"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="hidden md:flex absolute -right-14 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.22)] items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Next service business"
              title="Next business"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        <div
          className={`relative bg-white w-full max-h-[92vh] rounded-t-3xl md:rounded-2xl border border-[#E5E3DC]/90 flex flex-col overflow-hidden shadow-[0_24px_60px_-20px_rgba(24,26,27,0.3)] ${
            activeZoomPhoto ? 'h-[85vh] md:h-[80vh]' : ''
          }`}
        >
          {/* Full Quick-Look-Window Photo Lightbox */}
          {activeZoomPhoto && expandedPhotoIdx !== null && (
            <div className="absolute inset-0 z-40 bg-[#121314] text-white flex flex-col">
              <div className="px-4 sm:px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3 shrink-0 bg-black/35">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-white/70 tabular-nums">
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
                    className="min-h-[38px] px-3 rounded-full border border-white/25 bg-white/12 hover:bg-white/20 backdrop-blur-md text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Minimize2 size={14} />
                    <span className="hidden sm:inline">Back to Quick View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedPhotoIdx(null)}
                    className="w-9 h-9 rounded-full border border-white/25 bg-white/12 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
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
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/25 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={goNextPhoto}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/25 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Next photo"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              {zoomablePhotos.length > 1 && (
                <div className="px-4 py-2.5 border-t border-white/15 bg-black/40 flex items-center justify-center gap-2 overflow-x-auto shrink-0">
                  {zoomablePhotos.map((zp, idx) => (
                    <button
                      key={zp.id}
                      type="button"
                      onClick={() => setExpandedPhotoIdx(idx)}
                      className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                        idx === expandedPhotoIdx
                          ? 'border-[#34D399] opacity-100'
                          : 'border-white/20 opacity-55 hover:opacity-100'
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

          {/* Header bar when provider has NO gallery photos */}
          {!hasHeroGallery && (
            <div className="px-5 pt-3 pb-3 border-b border-[#EFECE6] shrink-0">
              <div className="md:hidden w-10 h-1 rounded-full bg-black/15 mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#5E6266] truncate">
                    {provider.category}
                    {canSwipe && (
                      <span className="tabular-nums"> · {currentPos + 1} of {swipeList.length}</span>
                    )}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#181A1B] truncate">
                      {provider.businessName}
                    </h2>
                    {openStatus && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                          openStatus.isOpen ? 'text-[#1B5E3F]' : 'text-[#5E6266]'
                        }`}
                        title={openStatus.detail}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            openStatus.isOpen ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'
                          }`}
                        />
                        {openStatus.label}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="w-10 h-10 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] hover:bg-[#F0EEE8] text-[#181A1B] flex items-center justify-center cursor-pointer transition-colors"
                    aria-label="Share business"
                    title={copiedShare ? 'Link copied!' : 'Share business'}
                  >
                    {copiedShare ? <Check size={17} className="text-[#1B5E3F]" /> : <Share2 size={17} />}
                  </button>
                  {onToggleSave && (
                    <button
                      type="button"
                      onClick={() => onToggleSave(provider)}
                      className={`hidden md:inline-flex w-10 h-10 rounded-full border items-center justify-center cursor-pointer transition-colors ${
                        isSaved
                          ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                          : 'bg-[#FAF9F6] border-[#E5E3DC] text-[#181A1B] hover:border-[#1B5E3F]'
                      }`}
                      aria-label={isSaved ? 'Remove from saved' : 'Save business'}
                      title={isSaved ? 'Saved' : 'Save business'}
                    >
                      <Bookmark size={17} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-10 h-10 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] hover:bg-[#F0EEE8] flex items-center justify-center text-[#181A1B] cursor-pointer"
                    aria-label="Close quick view"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Scrollable Body */}
          <div className="overflow-y-auto flex-1">
            {/* Hero Gallery Carousel with Floating Glass Controls + Dots & Thumbnails */}
            {hasHeroGallery && activeHeroPhoto && (
              <div className="relative bg-[#F5F3EE]">
                {/* Mobile bottom-sheet grab handle */}
                <div className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 z-20 w-10 h-1 rounded-full bg-white/75 shadow-xs pointer-events-none" />

                <div
                  className="relative w-full h-52 sm:h-60 overflow-hidden bg-[#E7E4DC] cursor-zoom-in group"
                  onClick={() => setExpandedPhotoIdx(safeHeroIdx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpandedPhotoIdx(safeHeroIdx);
                    }
                  }}
                  aria-label="Expand photo"
                >
                  {activeHeroPhoto.url.startsWith('svg:') ? (
                    <WorkPhotoTile
                      url={activeHeroPhoto.url}
                      caption={activeHeroPhoto.caption}
                      aspectClass="w-full h-full"
                    />
                  ) : (
                    <img
                      src={activeHeroPhoto.url}
                      alt={activeHeroPhoto.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  )}

                  {/* Measured top & bottom gradient scrims for glass legibility */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" />

                  {/* Top-left subtle counter when browsing multiple businesses */}
                  {canSwipe && (
                    <div
                      className="absolute top-3.5 left-3.5 z-20 flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={goPrev}
                        className="md:hidden w-8 h-8 rounded-full bg-white/85 backdrop-blur-md border border-white/60 text-[#181A1B] flex items-center justify-center shadow-sm cursor-pointer"
                        aria-label="Previous business"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[11px] font-medium tabular-nums">
                        {currentPos + 1} / {swipeList.length}
                      </span>
                      <button
                        type="button"
                        onClick={goNext}
                        className="md:hidden w-8 h-8 rounded-full bg-white/85 backdrop-blur-md border border-white/60 text-[#181A1B] flex items-center justify-center shadow-sm cursor-pointer"
                        aria-label="Next business"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}

                  {/* Top-right floating glass action cluster: Share, Save (desktop), Close */}
                  <div
                    className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={handleShare}
                      className={glassCircleBtnClass}
                      aria-label="Share business"
                      title={copiedShare ? 'Link copied!' : 'Share business'}
                    >
                      {copiedShare ? <Check size={17} className="text-[#1B5E3F]" /> : <Share2 size={17} />}
                    </button>
                    {onToggleSave && (
                      <button
                        type="button"
                        onClick={() => onToggleSave(provider)}
                        className={`hidden md:flex ${glassCircleBtnClass} ${
                          isSaved ? 'text-[#1B5E3F]' : ''
                        }`}
                        aria-label={isSaved ? 'Remove from saved' : 'Save business'}
                        title={isSaved ? 'Saved' : 'Save business'}
                      >
                        <Bookmark size={17} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className={glassCircleBtnClass}
                      aria-label="Close quick view"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Subtle glass prev/next photo arrows */}
                  {zoomablePhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goPrevHeroPhoto}
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/60 shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={goNextHeroPhoto}
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/60 shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                        aria-label="Next photo"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </>
                  )}

                  {/* Photo indicator dots centered on the bottom seam */}
                  {zoomablePhotos.length > 1 && (
                    <div
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {zoomablePhotos.slice(0, 8).map((zp, idx) => (
                        <button
                          key={zp.id}
                          type="button"
                          onClick={() => setHeroPhotoIdx(idx)}
                          aria-label={`View photo ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === safeHeroIdx
                              ? 'w-5 bg-white shadow-xs'
                              : 'w-1.5 bg-white/60 hover:bg-white/90'
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Minimal glass expand button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedPhotoIdx(safeHeroIdx);
                    }}
                    className="absolute bottom-2.5 right-3 z-10 h-8 px-2.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                    aria-label="Expand photo full screen"
                  >
                    <Maximize2 size={12} />
                    <span className="hidden sm:inline">Expand</span>
                  </button>
                </div>

                {/* Mini thumbnail strip underneath when multiple photos exist */}
                {zoomablePhotos.length > 1 && (
                  <div className="px-4 sm:px-5 py-2.5 bg-white border-b border-[#F0EEE8] flex items-center gap-2 overflow-x-auto">
                    {zoomablePhotos.map((zp, idx) => (
                      <button
                        key={zp.id}
                        type="button"
                        onClick={() => setHeroPhotoIdx(idx)}
                        className={`w-14 h-10 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer transition-all ${
                          idx === safeHeroIdx
                            ? 'border-[#1B5E3F] opacity-100 scale-[1.02]'
                            : 'border-transparent opacity-60 hover:opacity-100'
                        }`}
                        title={zp.caption}
                      >
                        {zp.url.startsWith('svg:') ? (
                          <div className="w-full h-full bg-[#1B5E3F] text-white text-[8px] font-semibold flex items-center justify-center px-1 text-center leading-tight">
                            {zp.caption.slice(0, 12)}
                          </div>
                        ) : (
                          <img
                            src={zp.url}
                            alt={zp.caption}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {copiedShare && (
                  <div className="absolute top-15 right-3.5 z-30 px-3 py-1.5 rounded-full bg-[#181A1B]/90 backdrop-blur-md text-white text-xs font-medium shadow-md">
                    Link copied for WhatsApp
                  </div>
                )}
              </div>
            )}

            {/* Main Info Section */}
            <div className="p-5 space-y-4">
              {/* Business Name + Live Open/Closed indicator (when hero gallery is shown) */}
              {hasHeroGallery && (
                <div className="flex items-start gap-3.5">
                  {hasRealProfilePhoto ? (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = zoomablePhotos.findIndex((p) => p.id === 'profile-photo');
                        if (idx >= 0) setExpandedPhotoIdx(idx);
                      }}
                      className="shrink-0 cursor-zoom-in rounded-xl"
                      title="Expand business photo"
                    >
                      <ProviderAvatar
                        src={provider.profilePhoto}
                        name={provider.businessName}
                        sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                        shape={provider.avatarShape}
                      />
                    </button>
                  ) : (
                    <ProviderAvatar
                      src={provider.profilePhoto}
                      name={provider.businessName}
                      sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                      shape={provider.avatarShape}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B] leading-tight">
                        {provider.businessName}
                      </h2>
                      {openStatus && (
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                            openStatus.isOpen ? 'text-[#1B5E3F]' : 'text-[#5E6266]'
                          }`}
                          title={openStatus.detail}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              openStatus.isOpen ? 'bg-[#16A34A]' : 'bg-[#9CA3AF]'
                            }`}
                          />
                          {openStatus.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5E6266] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{provider.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{provider.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{provider.yearsExperience} yrs exp</span>
                      <span aria-hidden="true">·</span>
                      {avgRating ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B] tabular-nums">
                          <Star size={12} className="fill-[#D97706] text-[#D97706]" />
                          {avgRating} ({visibleReviews.length})
                        </span>
                      ) : (
                        <span className="font-semibold text-[#1B5E3F]">New</span>
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Identity row when NO hero gallery is shown */}
              {!hasHeroGallery && (
                <div className="flex items-center gap-3">
                  <ProviderAvatar
                    src={provider.profilePhoto}
                    name={provider.businessName}
                    sizeClass="w-12 h-12"
                    shape={provider.avatarShape}
                  />
                  <div className="text-xs text-[#42464A] space-y-0.5 min-w-0">
                    <p className="font-medium truncate">
                      {provider.ownerName} · {provider.yearsExperience} yrs exp
                    </p>
                    {avgRating ? (
                      <p className="inline-flex items-center gap-1 font-semibold text-[#181A1B] tabular-nums">
                        <Star size={13} className="fill-[#D97706] text-[#D97706]" />
                        {avgRating} ({visibleReviews.length}{' '}
                        {visibleReviews.length === 1 ? 'review' : 'reviews'})
                      </p>
                    ) : (
                      <p className="font-semibold text-[#1B5E3F]">New on 8420 Pages</p>
                    )}
                  </div>
                </div>
              )}

              {matchReason && (
                <p className="text-xs font-medium text-[#1B5E3F] bg-[#EEF5F0] rounded-lg px-3 py-1.5">
                  {matchReason}
                </p>
              )}

              <p className="text-sm text-[#2D3134] leading-relaxed">{provider.description}</p>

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
                <h3 className="text-xs font-semibold text-[#5E6266]">
                  Popular services &amp; guide prices
                </h3>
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
                  className="w-full min-h-[40px] px-3.5 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0] hover:bg-[#DFECE3] text-[#1B5E3F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>
                    {provider.services.length > popularServices.length
                      ? `See all ${provider.services.length} services & prices`
                      : 'See full services & instant estimator'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {/* Direct Booking / External Links */}
              {externalBookingLinks.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-2">
                  <p className="text-xs font-semibold text-[#1B5E3F]">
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
                <h3 className="text-xs font-semibold text-[#5E6266]">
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

              {/* Optional Mini Work Preview */}
              {showRecentWork && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#5E6266]">
                      Recent work ({provider.workPhotos.length} photos)
                    </h3>
                    <span className="text-[11px] font-medium text-[#1B5E3F]">
                      Tap photo to expand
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
                          <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/50 backdrop-blur-xs text-white flex items-center justify-center opacity-85 group-hover:opacity-100">
                            <Maximize2 size={11} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Pinned Bottom Action Bar (Save + Full Profile on mobile; Full Profile on desktop) */}
          <div className="px-4 sm:px-5 py-3 bg-white/95 backdrop-blur-md border-t border-[#ECEAE3] flex items-center gap-2.5 shrink-0">
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(provider)}
                className={`md:hidden min-h-[48px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  isSaved
                    ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                    : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#181A1B]'
                }`}
                aria-label={isSaved ? 'Remove from saved' : 'Save business'}
              >
                <Bookmark size={17} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenFullProfile(provider)}
              className="flex-1 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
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
