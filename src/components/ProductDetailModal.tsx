import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Share2,
  Star,
  User,
  X,
} from 'lucide-react';
import { MarketplaceProduct, SellerReview } from '../types';
import { formatZarPrice } from './ProductsMarketplace';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { getProductSpecRows } from '../utils/productSpecs';
import { sanitizeExternalWebsiteUrl } from '../utils/contactAvailability';

const FIXED_NON_OTHER_PRODUCT_CATEGORIES = new Set(
  PRODUCT_CATEGORIES.filter((c) => c !== 'Other')
);

const APP_SHARE_URL = 'https://8420.pages.dev';

interface ProductDetailModalProps {
  product: MarketplaceProduct;
  allProducts: MarketplaceProduct[];
  sellerReviews: SellerReview[];
  swipeCategory: string;
  isSaved?: boolean;
  onToggleSave?: (product: MarketplaceProduct) => void;
  hasSimilarAlert?: boolean;
  onToggleSimilarAlert?: (product: MarketplaceProduct) => void;
  onChangeSwipeCategory: (category: string) => void;
  onNavigateProduct: (product: MarketplaceProduct) => void;
  onOpenFullProfile: (product: MarketplaceProduct) => void;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts,
  sellerReviews,
  swipeCategory,
  isSaved = false,
  onToggleSave,
  hasSimilarAlert = false,
  onToggleSimilarAlert,
  onChangeSwipeCategory,
  onNavigateProduct,
  onOpenFullProfile,
  onClose,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [isImageExpanded, setIsImageExpanded] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
    setImgFailed(false);
    setIsImageExpanded(false);
    setCopiedShare(false);
  }, [product.id]);

  const publicProducts = useMemo(
    () => allProducts.filter((p) => !p.hiddenFromPublic || p.id === product.id),
    [allProducts, product.id]
  );

  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of publicProducts) {
      const displayCat = FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(item.category)
        ? item.category
        : 'Other';
      map.set(displayCat, (map.get(displayCat) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [publicProducts]);

  const swipeList = useMemo(() => {
    if (swipeCategory === 'All') return publicProducts;
    const catItems = publicProducts.filter((p) =>
      swipeCategory === 'Other'
        ? p.category === 'Other' || !FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(p.category)
        : p.category === swipeCategory
    );
    return catItems.length > 0 ? catItems : publicProducts;
  }, [publicProducts, swipeCategory]);

  const currentPos = useMemo(() => {
    const idx = swipeList.findIndex((p) => p.id === product.id);
    return idx >= 0 ? idx : 0;
  }, [swipeList, product.id]);

  const canSwipe = swipeList.length > 1;

  const handleShare = async () => {
    const priceLabel = formatZarPrice(product.priceZar);
    const shareText = `${product.title} — ${priceLabel} (${product.area}) on 8420 Pages Postmasburg: ${APP_SHARE_URL}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${product.title} · ${priceLabel}`,
          text: `${product.title} — ${priceLabel} in ${product.area}`,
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
      // Clipboard unavailable
    }
  };

  const goPrev = () => {
    if (!canSwipe) return;
    const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
    onNavigateProduct(swipeList[prevIdx]);
  };

  const goNext = () => {
    if (!canSwipe) return;
    const nextIdx = (currentPos + 1) % swipeList.length;
    onNavigateProduct(swipeList[nextIdx]);
  };

  const goPrevPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (product.photos.length <= 1) return;
    setImgFailed(false);
    setSelectedIdx((prev) => (prev - 1 + product.photos.length) % product.photos.length);
  };

  const goNextPhoto = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (product.photos.length <= 1) return;
    setImgFailed(false);
    setSelectedIdx((prev) => (prev + 1) % product.photos.length);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isImageExpanded) {
          setIsImageExpanded(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight') {
        if (isImageExpanded) {
          if (product.photos.length > 1) {
            setImgFailed(false);
            setSelectedIdx((prev) => (prev + 1) % product.photos.length);
          }
        } else if (swipeList.length > 1) {
          const nextIdx = (currentPos + 1) % swipeList.length;
          onNavigateProduct(swipeList[nextIdx]);
        }
      } else if (e.key === 'ArrowLeft') {
        if (isImageExpanded) {
          if (product.photos.length > 1) {
            setImgFailed(false);
            setSelectedIdx((prev) => (prev - 1 + product.photos.length) % product.photos.length);
          }
        } else if (swipeList.length > 1) {
          const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
          onNavigateProduct(swipeList[prevIdx]);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentPos, isImageExpanded, onClose, onNavigateProduct, product.photos.length, swipeList]);

  const sellerListingCount = useMemo(
    () => allProducts.filter((p) => p.sellerUid === product.sellerUid).length,
    [allProducts, product.sellerUid]
  );

  const visibleSellerReviews = useMemo(
    () => sellerReviews.filter((r) => r.sellerUid === product.sellerUid && !r.hiddenByAdmin),
    [sellerReviews, product.sellerUid]
  );

  const sellerAvgRating =
    visibleSellerReviews.length > 0
      ? (
          visibleSellerReviews.reduce((sum, r) => sum + r.rating, 0) /
          visibleSellerReviews.length
        ).toFixed(1)
      : null;

  const activePhoto = !imgFailed ? product.photos[selectedIdx] || product.photos[0] : '';
  const isSold = product.status === 'sold';
  const specRows = useMemo(() => getProductSpecRows(product), [product]);
  const externalListingHref = useMemo(
    () => sanitizeExternalWebsiteUrl(product.specs?.externalUrl),
    [product.specs?.externalUrl]
  );

  const glassCircleBtnClass =
    'w-10 h-10 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-sm flex items-center justify-center cursor-pointer transition-all active:scale-95 shrink-0';

  const categorySelectControl = (
    <div className="flex items-center gap-1.5">
      <Layers size={14} className="text-[#5E6266] shrink-0" />
      <select
        aria-label="Choose category list to swipe through"
        value={swipeCategory}
        onChange={(e) => {
          const nextCat = e.target.value;
          onChangeSwipeCategory(nextCat);
          if (nextCat !== 'All') {
            const firstInCat = publicProducts.find((p) => p.category === nextCat);
            if (firstInCat && product.category !== nextCat) {
              onNavigateProduct(firstInCat);
            }
          }
        }}
        className="min-h-[36px] max-w-[180px] px-2.5 rounded-lg border border-[#DDDAD2] bg-[#FAF9F6] text-xs font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
      >
        <option value="All">All items ({publicProducts.length})</option>
        {categoriesWithCounts.map((c) => (
          <option key={c.name} value={c.name}>
            {c.name} ({c.count})
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/52 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:px-16 md:py-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick look: ${product.title}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null || isImageExpanded) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 55) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
      >
        {canSwipe && !isImageExpanded && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="hidden md:flex absolute -left-14 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.22)] items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Previous product"
              title="Previous product"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="hidden md:flex absolute -right-14 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/88 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/70 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.22)] items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Next product"
              title="Next product"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        <div
          className={`relative bg-white w-full max-h-[92vh] rounded-t-3xl md:rounded-2xl border border-[#E5E3DC]/90 shadow-[0_24px_60px_-20px_rgba(24,26,27,0.3)] flex flex-col overflow-hidden ${
            isImageExpanded ? 'h-[85vh] md:h-[82vh]' : ''
          }`}
        >
          {/* Expanded Photo Lightbox */}
          {isImageExpanded && activePhoto && (
            <div className="absolute inset-0 z-40 bg-[#121314] text-white flex flex-col">
              <div className="px-4 sm:px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3 shrink-0 bg-black/35">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-white/70 tabular-nums">
                    Photo {selectedIdx + 1} of {product.photos.length}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">{product.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsImageExpanded(false)}
                    className="min-h-[38px] px-3 rounded-full border border-white/25 bg-white/12 hover:bg-white/20 backdrop-blur-md text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Minimize2 size={14} />
                    <span className="hidden sm:inline">Back to details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsImageExpanded(false)}
                    className="w-9 h-9 rounded-full border border-white/25 bg-white/12 hover:bg-white/20 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                    aria-label="Close expanded photo"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 relative flex items-center justify-center p-3 sm:p-5 select-none">
                <img
                  src={activePhoto}
                  alt={`${product.title} — Photo ${selectedIdx + 1}`}
                  referrerPolicy="no-referrer"
                  onClick={() => setIsImageExpanded(false)}
                  className="max-w-full max-h-full w-auto h-auto object-contain cursor-zoom-out"
                />

                {product.photos.length > 1 && (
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

              {product.photos.length > 1 && (
                <div className="px-4 py-2.5 border-t border-white/15 bg-black/40 flex items-center justify-center gap-2 overflow-x-auto shrink-0">
                  {product.photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setImgFailed(false);
                        setSelectedIdx(idx);
                      }}
                      className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                        idx === selectedIdx
                          ? 'border-[#34D399] opacity-100'
                          : 'border-white/20 opacity-55 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Desktop Top Bar (clean single row) */}
          <div className="hidden md:flex bg-white border-b border-[#EFECE6] px-5 py-3 items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-[#1B5E3F] truncate">
                {product.category}
              </span>
              <span className="text-xs text-[#6B7075] whitespace-nowrap">
                · Posted {product.createdAt}
              </span>
              {canSwipe && (
                <span className="text-xs font-medium text-[#5E6266] tabular-nums whitespace-nowrap">
                  · {currentPos + 1} / {swipeList.length}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {categorySelectControl}
              <button
                type="button"
                onClick={handleShare}
                className="w-9 h-9 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] hover:bg-[#F0EEE8] text-[#181A1B] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Share item"
                title={copiedShare ? 'Link copied!' : 'Share item'}
              >
                {copiedShare ? <Check size={16} className="text-[#1B5E3F]" /> : <Share2 size={16} />}
              </button>
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(product)}
                  className={`min-h-[36px] px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isSaved
                      ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                      : 'bg-[#FAF9F6] border-[#E5E3DC] text-[#181A1B] hover:border-[#1B5E3F]'
                  }`}
                  aria-label={isSaved ? 'Remove item from Saved' : 'Save item'}
                >
                  <Bookmark size={14} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] hover:bg-[#F0EEE8] flex items-center justify-center text-[#181A1B] cursor-pointer"
                aria-label="Close quick look"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto flex-1 md:p-6 md:grid md:grid-cols-2 md:gap-6">
            {/* Photo Gallery — full-bleed on mobile with floating glass controls; rounded column on desktop */}
            <div className="relative md:space-y-2.5">
              {/* Mobile bottom-sheet grab handle */}
              <div className="md:hidden absolute top-2 left-1/2 -translate-x-1/2 z-20 w-10 h-1 rounded-full bg-white/80 shadow-xs pointer-events-none" />

              <div
                className={`aspect-[4/3] w-full md:rounded-2xl overflow-hidden bg-[#EFECE6] relative md:border md:border-[#E5E3DC] ${
                  activePhoto ? 'group cursor-zoom-in' : ''
                }`}
                onClick={() => {
                  if (activePhoto) setIsImageExpanded(true);
                }}
                onKeyDown={(e) => {
                  if (activePhoto && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setIsImageExpanded(true);
                  }
                }}
                role={activePhoto ? 'button' : undefined}
                tabIndex={activePhoto ? 0 : undefined}
                aria-label={activePhoto ? 'Expand photo to full screen' : undefined}
              >
                {activePhoto ? (
                  <>
                    <img
                      src={activePhoto}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                        isSold ? 'opacity-75' : ''
                      }`}
                    />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent md:hidden" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsImageExpanded(true);
                      }}
                      className="absolute bottom-2.5 right-3 z-10 h-8 px-2.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                      aria-label="Expand photo"
                    >
                      <Maximize2 size={12} />
                      <span className="hidden sm:inline">Expand</span>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7075]">
                    <Camera size={32} />
                    <span className="text-sm font-medium">No photo provided</span>
                  </div>
                )}

                {/* Mobile floating top-left prev/next item pill & SOLD badge */}
                <div
                  className="absolute top-3.5 left-3.5 z-20 flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isSold && (
                    <span className="px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-[11px] font-extrabold tracking-wide shadow-sm">
                      SOLD
                    </span>
                  )}
                  {canSwipe && (
                    <div className="md:hidden flex items-center gap-1">
                      <button
                        type="button"
                        onClick={goPrev}
                        className="w-8 h-8 rounded-full bg-white/85 backdrop-blur-md border border-white/60 text-[#181A1B] flex items-center justify-center shadow-sm cursor-pointer"
                        aria-label="Previous item"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span className="px-2 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[11px] font-medium tabular-nums">
                        {currentPos + 1}/{swipeList.length}
                      </span>
                      <button
                        type="button"
                        onClick={goNext}
                        className="w-8 h-8 rounded-full bg-white/85 backdrop-blur-md border border-white/60 text-[#181A1B] flex items-center justify-center shadow-sm cursor-pointer"
                        aria-label="Next item"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Mobile floating top-right glass Share + Close */}
                <div
                  className="md:hidden absolute top-3.5 right-3.5 z-20 flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handleShare}
                    className={glassCircleBtnClass}
                    aria-label="Share item"
                  >
                    {copiedShare ? <Check size={17} className="text-[#1B5E3F]" /> : <Share2 size={17} />}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className={glassCircleBtnClass}
                    aria-label="Close quick look"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Glass prev/next photo arrows */}
                {product.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrevPhoto}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/82 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/60 shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={goNextPhoto}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/82 hover:bg-white text-[#181A1B] backdrop-blur-md border border-white/60 shadow-sm flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                      aria-label="Next photo"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}

                {/* Progress dots centered on bottom edge */}
                {product.photos.length > 1 && (
                  <div
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {product.photos.slice(0, 8).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setImgFailed(false);
                          setSelectedIdx(idx);
                        }}
                        aria-label={`View photo ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === selectedIdx
                            ? 'w-5 bg-white shadow-xs'
                            : 'w-1.5 bg-white/60 hover:bg-white/90'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Compact scrollable mini thumbnail strip */}
              {product.photos.length > 1 && (
                <div className="px-4 py-2.5 md:p-0 border-b border-[#F0EEE8] md:border-b-0 flex items-center gap-2 overflow-x-auto bg-white">
                  {product.photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setImgFailed(false);
                        setSelectedIdx(idx);
                      }}
                      className={`w-14 h-11 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                        idx === selectedIdx
                          ? 'border-[#1B5E3F] opacity-100 scale-[1.02]'
                          : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Mobile Category swipe control cleanly below gallery */}
              <div className="md:hidden px-4 pt-3 flex items-center justify-between gap-2 text-xs text-[#5E6266]">
                <span className="truncate font-medium text-[#1B5E3F]">{product.category}</span>
                {categorySelectControl}
              </div>

              {copiedShare && (
                <div className="fixed md:absolute top-16 md:top-3 right-4 md:right-3 z-30 px-3 py-1.5 rounded-full bg-[#181A1B]/90 backdrop-blur-md text-white text-xs font-medium shadow-md pointer-events-none">
                  Link copied for WhatsApp
                </div>
              )}
            </div>

            {/* Quick Info Column */}
            <div className="p-4 sm:p-5 md:p-0 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div>
                  {!isSold &&
                    product.previousPriceZar !== undefined &&
                    product.previousPriceZar > 0 &&
                    product.previousPriceZar !== product.priceZar && (
                      <p className="text-sm text-[#6B7075] line-through tabular-nums">
                        {formatZarPrice(product.previousPriceZar)}
                      </p>
                    )}
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      className={`font-display text-2xl sm:text-3xl font-bold tabular-nums ${
                        isSold
                          ? 'line-through text-[#6B7075]'
                          : product.priceZar <= 0
                          ? 'text-[#1B5E3F]'
                          : 'text-[#181A1B]'
                      }`}
                    >
                      {formatZarPrice(product.priceZar)}
                    </span>
                    {isSold && (
                      <span className="text-base sm:text-lg font-extrabold text-[#DC2626] tracking-wide">
                        SOLD!
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B] mt-1 leading-snug">
                    {product.title}
                  </h2>
                </div>

                {/* Essential Summary Facts */}
                <div className="space-y-2 text-sm text-[#42464A] pt-3 border-t border-[#F0EEE8]">
                  <p className="flex items-center gap-2">
                    <MapPin size={15} className="text-[#1B5E3F] shrink-0" />
                    <span>
                      <strong className="text-[#181A1B]">Area:</strong> {product.area}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-[#1B5E3F] shrink-0" />
                    <span>
                      <strong className="text-[#181A1B]">Condition:</strong> {product.condition}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex items-center gap-2">
                      <User size={15} className="text-[#1B5E3F] shrink-0" />
                      <span>
                        <strong className="text-[#181A1B]">Seller:</strong> {product.sellerName}
                      </span>
                    </span>
                    <span className="text-xs text-[#5E6266] tabular-nums">
                      · {sellerListingCount} {sellerListingCount === 1 ? 'listing' : 'listings'}
                    </span>
                    {sellerAvgRating && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#181A1B] tabular-nums">
                        · <Star size={13} className="fill-[#D97706] text-[#D97706]" />
                        {sellerAvgRating} ({visibleSellerReviews.length})
                      </span>
                    )}
                  </div>
                </div>

                {/* Structured Specs */}
                {specRows.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC]">
                    {specRows.slice(0, 6).map((row) => (
                      <div key={row.label} className="min-w-0">
                        <p className="text-[11px] font-medium text-[#5E6266] truncate">
                          {row.label}
                        </p>
                        <p className="text-xs font-semibold text-[#181A1B] truncate">{row.value}</p>
                      </div>
                    ))}
                  </div>
                )}

                {externalListingHref && (
                  <a
                    href={externalListingHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-xs font-semibold text-[#1B5E3F] inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={14} />
                    <span>Open External Listing / Booking Link</span>
                  </a>
                )}

                {/* Short Description */}
                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm text-[#2D3134] leading-relaxed">
                  <p className="line-clamp-4">{product.description}</p>
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                {isSold && onToggleSimilarAlert && (
                  <button
                    type="button"
                    onClick={() => onToggleSimilarAlert(product)}
                    className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      hasSimilarAlert
                        ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                        : 'bg-[#FFFBEB] border-[#F59E0B] text-[#78350F] hover:bg-[#FEF3C7]'
                    }`}
                  >
                    <BellRing size={15} />
                    <span>
                      {hasSimilarAlert
                        ? 'Similar-item alert active (tap to turn off)'
                        : 'Notify me when something similar comes through'}
                    </span>
                  </button>
                )}
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[11px] text-[#7F1D1D] flex items-start gap-2 leading-relaxed">
                  <AlertTriangle size={14} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <span>
                    <strong>Stay safe:</strong> Meet in a busy daylight public place, inspect
                    before paying, never send upfront deposits/eWallet, and beware fake EFT
                    screenshots. We ban reported scammers.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Pinned Bottom Action Bar (Save + Full Profile on mobile; Full Profile on desktop) */}
          <div className="px-4 sm:px-6 py-3 bg-white/95 backdrop-blur-md border-t border-[#ECEAE3] flex items-center justify-end gap-2.5 shrink-0">
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(product)}
                className={`md:hidden min-h-[48px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  isSaved
                    ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                    : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#181A1B]'
                }`}
                aria-label={isSaved ? 'Remove item from Saved' : 'Save item'}
              >
                <Bookmark size={17} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenFullProfile(product)}
              className="flex-1 md:flex-none min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
            >
              <span className="md:hidden">View Full Profile &amp; Contact</span>
              <span className="hidden md:inline">View Full Product &amp; Seller Profile</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
