import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  MapPin,
  Star,
  User,
  X,
} from 'lucide-react';
import { MarketplaceProduct, SellerReview } from '../types';
import { formatZarPrice } from './ProductsMarketplace';

interface ProductDetailModalProps {
  product: MarketplaceProduct;
  allProducts: MarketplaceProduct[];
  sellerReviews: SellerReview[];
  swipeCategory: string;
  onChangeSwipeCategory: (category: string) => void;
  onNavigateProduct: (product: MarketplaceProduct) => void;
  onOpenFullProfile: (product: MarketplaceProduct) => void;
  onClose: () => void;
  onFlagProduct: (product: MarketplaceProduct) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts,
  sellerReviews,
  swipeCategory,
  onChangeSwipeCategory,
  onNavigateProduct,
  onOpenFullProfile,
  onClose,
  onFlagProduct,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedIdx(0);
    setImgFailed(false);
  }, [product.id]);

  // Available categories that have at least 1 listing for quick category swiping
  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of allProducts) {
      map.set(item.category, (map.get(item.category) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [allProducts]);

  // Sequence of products to swipe through based on selected scope ('All' or specific category)
  const swipeList = useMemo(() => {
    if (swipeCategory === 'All') return allProducts;
    const catItems = allProducts.filter((p) => p.category === swipeCategory);
    return catItems.length > 0 ? catItems : allProducts;
  }, [allProducts, swipeCategory]);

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

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (swipeList.length > 1) {
          const nextIdx = (currentPos + 1) % swipeList.length;
          onNavigateProduct(swipeList[nextIdx]);
        }
      } else if (e.key === 'ArrowLeft') {
        if (swipeList.length > 1) {
          const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
          onNavigateProduct(swipeList[prevIdx]);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentPos, onClose, onNavigateProduct, swipeList]);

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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick look: ${product.title}`}
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-2xl border border-[#E5E3DC] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartXRef.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 55) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
      >
        {/* Top Navigation & Category Swipe Bar */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E3DC] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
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
                    const firstInCat = allProducts.find((p) => p.category === nextCat);
                    if (firstInCat && product.category !== nextCat) {
                      onNavigateProduct(firstInCat);
                    }
                  }
                }}
                className="min-h-[36px] max-w-[140px] sm:max-w-[180px] px-2 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] text-xs font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
              >
                <option value="All">All items ({allProducts.length})</option>
                {categoriesWithCounts.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </select>
            </div>

            {canSwipe && (
              <div className="inline-flex items-center border border-[#D4D0C5] rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={goPrev}
                  className="min-h-[36px] px-2 hover:bg-[#F3F2EE] text-[#181A1B] flex items-center justify-center cursor-pointer"
                  aria-label="Previous product"
                  title="Previous product"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="px-2 text-[11px] font-semibold text-[#5E6266] tabular-nums border-x border-[#E5E3DC]">
                  {currentPos + 1}/{swipeList.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  className="min-h-[36px] px-2 hover:bg-[#F3F2EE] text-[#181A1B] flex items-center justify-center cursor-pointer"
                  aria-label="Next product"
                  title="Next product"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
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

        {/* Body */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
          {/* Photo Gallery with Prev/Next click arrows */}
          <div className="space-y-2.5">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#EFECE6] relative border border-[#E5E3DC]">
              {activePhoto ? (
                <img
                  src={activePhoto}
                  alt={product.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className={`w-full h-full object-cover ${isSold ? 'opacity-75' : ''}`}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7075]">
                  <Camera size={32} />
                  <span className="text-sm font-medium">No photo provided</span>
                </div>
              )}

              {isSold && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#181A1B]/90 text-white text-xs font-bold">
                  SOLD
                </div>
              )}

              {canSwipe && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    aria-label="Previous product"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-md flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                    aria-label="Next product"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>

            {product.photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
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
                <div className="flex items-baseline gap-2.5">
                  <span
                    className={`font-display text-2xl sm:text-3xl font-bold tabular-nums ${
                      product.priceZar <= 0 ? 'text-[#1B5E3F]' : 'text-[#181A1B]'
                    }`}
                  >
                    {formatZarPrice(product.priceZar)}
                  </span>
                  {isSold && (
                    <span className="text-xs font-bold text-[#B91C1C]">· Marked as Sold</span>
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

              {/* Short Description */}
              <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm text-[#2D3134] leading-relaxed">
                <p className="line-clamp-4">{product.description}</p>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-xs text-[#5E6266]">
                Open the full profile page to see complete product details, seller profile, seller
                reviews, and contact options.
              </p>
              <button
                type="button"
                onClick={() => onFlagProduct(product)}
                className="text-xs font-semibold text-[#5E6266] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
              >
                <Flag size={13} />
                <span>Flag / Report item</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#FAF9F6] border-t border-[#E5E3DC] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white text-sm font-medium text-[#42464A] cursor-pointer"
            >
              Close
            </button>
            {canSwipe && (
              <button
                type="button"
                onClick={goNext}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-sm font-medium text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Next item</span>
                <ChevronRight size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenFullProfile(product)}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>View Full Product &amp; Seller Profile</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
};
