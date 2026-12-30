import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bookmark,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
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
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
    setImgFailed(false);
    setIsImageExpanded(false);
  }, [product.id]);

  const publicProducts = useMemo(
    () => allProducts.filter((p) => !p.hiddenFromPublic || p.id === product.id),
    [allProducts, product.id]
  );

  // Available fixed categories that have at least 1 listing for quick category swiping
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

  // Sequence of products to swipe through based on selected scope ('All' or specific category)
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

  const goPrevPhoto = () => {
    if (product.photos.length <= 1) return;
    setImgFailed(false);
    setSelectedIdx((prev) => (prev - 1 + product.photos.length) % product.photos.length);
  };

  const goNextPhoto = () => {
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:px-16 md:py-5"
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
              className="absolute left-2 md:-left-14 top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/95 hover:bg-white text-[#181A1B] border border-[#E5E3DC] shadow-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Previous product"
              title="Previous product"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-2 md:-right-14 top-1/2 -translate-y-1/2 z-30 w-10 h-10 md:w-11 md:h-11 rounded-full bg-white/95 hover:bg-white text-[#181A1B] border border-[#E5E3DC] shadow-xl flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              aria-label="Next product"
              title="Next product"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        <div
          className={`relative bg-white w-full max-h-[92vh] rounded-t-3xl md:rounded-2xl border border-[#E5E3DC] shadow-2xl flex flex-col overflow-hidden ${
            isImageExpanded ? 'h-[85vh] md:h-[82vh]' : ''
          }`}
        >
          {/* Expanded Photo Lightbox inside the Quick Look window */}
          {isImageExpanded && activePhoto && (
            <div className="absolute inset-0 z-40 bg-[#121314] text-white flex flex-col">
              <div className="px-4 sm:px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3 shrink-0 bg-black/35">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-white/65">
                    Photo {selectedIdx + 1} of {product.photos.length}
                  </p>
                  <p className="text-sm font-semibold text-white truncate">{product.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsImageExpanded(false)}
                    className="min-h-[36px] px-3 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Minimize2 size={14} />
                    <span>Back to details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsImageExpanded(false)}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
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

              {product.photos.length > 1 && (
                <div className="px-4 py-2.5 border-t border-white/15 bg-black/40 flex items-center gap-2 overflow-x-auto shrink-0">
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
                          : 'border-white/20 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Top Navigation & Category Swipe Bar */}
          <div className="bg-white border-b border-[#E5E3DC] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(product)}
                  className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                    isSaved
                      ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                      : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F]'
                  }`}
                  aria-label={isSaved ? 'Remove item from Saved' : 'Save item to Saved tab'}
                >
                  <Bookmark size={14} className={isSaved ? 'fill-white' : ''} />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}
              <span className="text-xs font-semibold text-[#1B5E3F] truncate">
                Quick Look · {product.category}
              </span>
              <span className="text-xs text-[#6B7075] hidden sm:inline">
                · Posted {product.createdAt}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
              {/* Swipe Scope / Category List Dropdown */}
              <div className="flex items-center gap-1">
                <Layers size={14} className="text-[#5E6266] hidden sm:block shrink-0" />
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
                  className="min-h-[36px] max-w-[140px] sm:max-w-[180px] px-2 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] text-xs font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
                >
                  <option value="All">All items ({publicProducts.length})</option>
                  {categoriesWithCounts.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.count})
                    </option>
                  ))}
                </select>
              </div>

              {canSwipe && (
                <span className="px-2 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[11px] font-semibold text-[#5E6266] tabular-nums">
                  {currentPos + 1}/{swipeList.length}
                </span>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[#E5E3DC] hover:bg-[#F3F2EE] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
                aria-label="Close quick look"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto flex-1 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
            {/* Photo Gallery with Click-to-Expand */}
            <div className="space-y-2.5">
              <div
                className={`aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#EFECE6] relative border border-[#E5E3DC] ${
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
                aria-label={activePhoto ? 'Expand photo to Quick Look window size' : undefined}
              >
                {activePhoto ? (
                  <>
                    <img
                      src={activePhoto}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className={`w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02] ${
                        isSold ? 'opacity-75' : ''
                      }`}
                    />
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-xs">
                      <Maximize2 size={12} />
                      <span>Click to expand</span>
                    </span>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7075]">
                    <Camera size={32} />
                    <span className="text-sm font-medium">No photo provided</span>
                  </div>
                )}

                {isSold && (
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-extrabold tracking-wide shadow-xs">
                    SOLD
                  </div>
                )}
              </div>

              {product.photos.length > 1 && (
                <div className="grid grid-cols-4 gap-2 max-h-[180px] overflow-y-auto pr-0.5">
                  {product.photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setImgFailed(false);
                        setSelectedIdx(idx);
                      }}
                      className={`aspect-[4/3] rounded-xl overflow-hidden border-2 cursor-pointer ${
                        idx === selectedIdx ? 'border-[#1B5E3F]' : 'border-[#E5E3DC]'
                      }`}
                    >
                      <img src={src} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Info Column (No Contact Details Shown Here) */}
            <div className="flex flex-col justify-between gap-4">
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

                {/* Essential Summary Facts: Area, Condition, Seller */}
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

                {/* Structured Specs for Vehicles, Clothing, or Property */}
                {specRows.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC]">
                    {specRows.slice(0, 6).map((row) => (
                      <div key={row.label} className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5E6266] truncate">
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
                        ? 'Similar-item alert active ✓ (Tap to turn off)'
                        : 'Notify me when something similar comes through'}
                    </span>
                  </button>
                )}
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[11px] text-[#7F1D1D] flex items-start gap-2 leading-relaxed">
                  <AlertTriangle size={14} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <span>
                    <strong>Stay safe:</strong> Meet in a busy daylight public place (never sketchy
                    areas), inspect before paying, never send upfront deposits/eWallet, and beware
                    fake EFT screenshots. We ban reported scammers, so flag anything suspicious.
                  </span>
                </div>
                <p className="text-xs text-[#5E6266]">
                  Open the full profile page to see complete product details, seller profile, seller
                  reviews, and contact options.
                </p>
              </div>
            </div>
          </div>

          {/* Footer CTA */}
          <div className="px-4 sm:px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E3DC] flex items-center justify-end shrink-0">
            <button
              type="button"
              onClick={() => onOpenFullProfile(product)}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>View Full Product &amp; Seller Profile</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
