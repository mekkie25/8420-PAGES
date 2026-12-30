import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bookmark,
  Building2,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Layers,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  RotateCcw,
  Send,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  MarketplaceProduct,
  ProviderProfile,
  SellerReview,
} from '../types';
import { formatZarPrice } from './ProductsMarketplace';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { getProductSpecRows } from '../utils/productSpecs';
import { sanitizeExternalWebsiteUrl } from '../utils/contactAvailability';

const FIXED_NON_OTHER_PRODUCT_CATEGORIES = new Set(
  PRODUCT_CATEGORIES.filter((c) => c !== 'Other')
);

type ProductProfileTab = 'details' | 'contact' | 'seller' | 'reviews';

interface ProductProfilePageProps {
  product: MarketplaceProduct;
  allProducts: MarketplaceProduct[];
  providers: ProviderProfile[];
  sellerReviews: SellerReview[];
  swipeCategory: string;
  currentUserUid: string | null;
  currentUserName: string;
  isSignedIn: boolean;
  canManage: boolean;
  onBack: () => void;
  onChangeSwipeCategory: (category: string) => void;
  onNavigateProduct: (product: MarketplaceProduct) => void;
  onContactSellerInApp: (product: MarketplaceProduct, initialDraftMessage?: string) => void | Promise<void>;
  onEditProduct?: (product: MarketplaceProduct) => void;
  onToggleSold: (product: MarketplaceProduct) => Promise<void>;
  onToggleHiddenFromPublic?: (product: MarketplaceProduct) => Promise<void>;
  onDelete: (product: MarketplaceProduct) => Promise<void>;
  onFlagProduct: (product: MarketplaceProduct) => void;
  onOpenBusinessProfile: (providerId: string) => void;
  onSignIn: () => Promise<void>;
  onSubmitSellerReview: (payload: {
    sellerUid: string;
    sellerName: string;
    productId: string;
    productTitle: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onReplySellerReview: (reviewId: string, reply: string) => Promise<void>;
  isSaved?: boolean;
  onToggleSave?: (product: MarketplaceProduct) => void;
  hasSimilarAlert?: boolean;
  onToggleSimilarAlert?: (product: MarketplaceProduct) => void;
}

export const ProductProfilePage: React.FC<ProductProfilePageProps> = ({
  product,
  allProducts,
  providers,
  sellerReviews,
  swipeCategory,
  currentUserUid,
  isSignedIn,
  canManage,
  onBack,
  onChangeSwipeCategory,
  onNavigateProduct,
  onContactSellerInApp,
  onEditProduct,
  onToggleSold,
  onToggleHiddenFromPublic,
  onDelete,
  onFlagProduct,
  onOpenBusinessProfile,
  onSignIn,
  onSubmitSellerReview,
  onReplySellerReview,
  isSaved = false,
  onToggleSave,
  hasSimilarAlert = false,
  onToggleSimilarAlert,
}) => {
  const [activeTab, setActiveTab] = useState<ProductProfileTab>('details');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Seller review composer state
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  // Seller reply state
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedPhotoIdx(0);
    setImgFailed(false);
    setLightboxOpen(false);
    setConfirmRemove(false);
    setReviewError('');
    setReviewSuccess('');
  }, [product.id]);

  const visibleSwipeProducts = useMemo(
    () => allProducts.filter((p) => !p.hiddenFromPublic || p.id === product.id),
    [allProducts, product.id]
  );

  // Fixed categories available in Buy & Sell right now for swiping
  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of visibleSwipeProducts) {
      const displayCat = FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(item.category)
        ? item.category
        : 'Other';
      map.set(displayCat, (map.get(displayCat) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [visibleSwipeProducts]);

  // Swipe sequence across all products or strictly inside chosen category
  const swipeList = useMemo(() => {
    if (swipeCategory === 'All') return visibleSwipeProducts;
    const catItems = visibleSwipeProducts.filter((p) =>
      swipeCategory === 'Other'
        ? p.category === 'Other' || !FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(p.category)
        : p.category === swipeCategory
    );
    return catItems.length > 0 ? catItems : visibleSwipeProducts;
  }, [visibleSwipeProducts, swipeCategory]);

  const currentPos = useMemo(() => {
    const idx = swipeList.findIndex((p) => p.id === product.id);
    return idx >= 0 ? idx : 0;
  }, [swipeList, product.id]);

  const canSwipe = swipeList.length > 1;

  const goPrevProduct = () => {
    if (!canSwipe) return;
    const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
    onNavigateProduct(swipeList[prevIdx]);
  };

  const goNextProduct = () => {
    if (!canSwipe) return;
    const nextIdx = (currentPos + 1) % swipeList.length;
    onNavigateProduct(swipeList[nextIdx]);
  };

  const canCyclePhotos = product.photos.length > 1;

  const goPrevPhoto = () => {
    if (!canCyclePhotos) return;
    setImgFailed(false);
    setSelectedPhotoIdx((prev) => (prev - 1 + product.photos.length) % product.photos.length);
  };

  const goNextPhoto = () => {
    if (!canCyclePhotos) return;
    setImgFailed(false);
    setSelectedPhotoIdx((prev) => (prev + 1) % product.photos.length);
  };

  // Keyboard arrow navigation when not typing in inputs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (lightboxOpen) {
        if (e.key === 'Escape') {
          setLightboxOpen(false);
        } else if (e.key === 'ArrowRight' && product.photos.length > 1) {
          setImgFailed(false);
          setSelectedPhotoIdx((prev) => (prev + 1) % product.photos.length);
        } else if (e.key === 'ArrowLeft' && product.photos.length > 1) {
          setImgFailed(false);
          setSelectedPhotoIdx(
            (prev) => (prev - 1 + product.photos.length) % product.photos.length
          );
        }
        return;
      }
      if (e.key === 'ArrowRight' && swipeList.length > 1) {
        const nextIdx = (currentPos + 1) % swipeList.length;
        onNavigateProduct(swipeList[nextIdx]);
      } else if (e.key === 'ArrowLeft' && swipeList.length > 1) {
        const prevIdx = (currentPos - 1 + swipeList.length) % swipeList.length;
        onNavigateProduct(swipeList[prevIdx]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPos, lightboxOpen, onNavigateProduct, product.photos.length, swipeList]);

  // Seller statistics & listings (sellers see their own hidden sold history too; public sees non-hidden listings)
  const sellerListings = useMemo(
    () =>
      allProducts.filter(
        (p) => p.sellerUid === product.sellerUid && (canManage || !p.hiddenFromPublic || p.id === product.id)
      ),
    [allProducts, product.sellerUid, product.id, canManage]
  );
  const sellerAvailableListings = sellerListings.filter((p) => p.status === 'available');
  const sellerSoldListings = sellerListings.filter((p) => p.status === 'sold');

  const sellerDistinctAreas = useMemo(() => {
    const areas = Array.from(
      new Set(sellerListings.map((p) => p.area.trim()).filter(Boolean))
    );
    return areas.length > 0 ? areas.join(' · ') : product.area;
  }, [sellerListings, product.area]);

  const linkedBusiness = useMemo(
    () =>
      providers.find(
        (prov) =>
          prov.ownerUid === product.sellerUid &&
          prov.approvalStatus === 'approved' &&
          prov.subscriptionStatus === 'active'
      ) || null,
    [providers, product.sellerUid]
  );

  const visibleSellerReviews = useMemo(
    () =>
      sellerReviews
        .filter((r) => r.sellerUid === product.sellerUid && !r.hiddenByAdmin)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [sellerReviews, product.sellerUid]
  );

  const avgSellerRating =
    visibleSellerReviews.length > 0
      ? (
          visibleSellerReviews.reduce((sum, r) => sum + r.rating, 0) /
          visibleSellerReviews.length
        ).toFixed(1)
      : null;

  const isOwnListing = Boolean(currentUserUid && currentUserUid === product.sellerUid);
  const isSold = product.status === 'sold';
  const activePhoto = !imgFailed ? product.photos[selectedPhotoIdx] || product.photos[0] : '';
  const specRows = useMemo(() => getProductSpecRows(product), [product]);
  const externalListingHref = useMemo(
    () => sanitizeExternalWebsiteUrl(product.specs?.externalUrl),
    [product.specs?.externalUrl]
  );

  const initials = product.sellerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    if (commentInput.trim().length < 5) {
      setReviewError('Please write at least 5 characters describing your experience with this seller.');
      return;
    }
    setSubmittingReview(true);
    try {
      await onSubmitSellerReview({
        sellerUid: product.sellerUid,
        sellerName: product.sellerName,
        productId: product.id,
        productTitle: product.title,
        rating: ratingInput,
        comment: commentInput.trim(),
      });
      setCommentInput('');
      setRatingInput(5);
      setReviewSuccess('Thank you! Your review for this seller has been posted.');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not post seller review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSendReply = async (reviewId: string) => {
    setReplyError('');
    if (replyText.trim().length < 2) {
      setReplyError('Please enter at least 2 characters.');
      return;
    }
    setSendingReply(true);
    try {
      await onReplySellerReview(reviewId, replyText.trim());
      setReplyingId(null);
      setReplyText('');
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Could not save reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const tabs: Array<{ id: ProductProfileTab; label: string; icon: React.ReactNode }> = [
    { id: 'details', label: 'Product Details', icon: <Package size={17} /> },
    { id: 'contact', label: 'Contact Seller', icon: <Phone size={17} /> },
    {
      id: 'seller',
      label: `Seller Profile (${sellerListings.length})`,
      icon: <User size={17} />,
    },
    {
      id: 'reviews',
      label: `Seller Reviews (${visibleSellerReviews.length})`,
      icon: <Star size={17} />,
    },
  ];

  return (
    <div
      className="space-y-5 max-w-5xl mx-auto"
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
        const delta = endX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (Math.abs(delta) > 70) {
          if (delta < 0) goNextProduct();
          else goPrevProduct();
        }
      }}
    >
      {/* Top Back + Category List + Swipe Right / Left Controls */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Buy &amp; Sell</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <div className="flex items-center gap-1.5">
            <Layers size={15} className="text-[#1B5E3F] shrink-0" />
              <select
                aria-label="Choose category to swipe through"
                value={swipeCategory}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  onChangeSwipeCategory(nextCat);
                  if (nextCat !== 'All') {
                    const firstMatch = visibleSwipeProducts.find((p) => p.category === nextCat);
                    if (firstMatch && product.category !== nextCat) {
                      onNavigateProduct(firstMatch);
                    }
                  }
                }}
                className="min-h-[40px] px-2.5 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] text-xs sm:text-sm font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
              >
                <option value="All">Swipe All Categories ({visibleSwipeProducts.length})</option>
                {categoriesWithCounts.map((c) => (
                  <option key={c.name} value={c.name}>
                    Only {c.name} ({c.count})
                  </option>
                ))}
              </select>
          </div>

          {canSwipe && (
            <div className="inline-flex items-center rounded-xl border border-[#D4D0C5] overflow-hidden bg-white">
              <button
                type="button"
                onClick={goPrevProduct}
                className="min-h-[40px] px-3 hover:bg-[#F3F2EE] text-xs sm:text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
                title="Previous product"
              >
                <ChevronLeft size={16} />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <span className="px-2.5 text-xs font-semibold text-[#5E6266] tabular-nums border-x border-[#E5E3DC]">
                {currentPos + 1} / {swipeList.length}
              </span>
              <button
                type="button"
                onClick={goNextProduct}
                className="min-h-[40px] px-3 hover:bg-[#1B5E3F] hover:text-white text-xs sm:text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1 transition-colors cursor-pointer"
                title="Next product"
              >
                <span>Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* HERO PRODUCT & SELLER OVERVIEW CARD */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden">
        <div className="p-4 sm:p-6 md:p-7 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-7">
          {/* Left: Photo Gallery */}
          <div className="md:col-span-6 space-y-2.5">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#EFECE6] relative border border-[#E5E3DC] group">
              {activePhoto ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="w-full h-full block cursor-zoom-in"
                  aria-label="Inspect full size product photo"
                >
                  <img
                    src={activePhoto}
                    alt={product.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className={`w-full h-full object-cover ${isSold ? 'opacity-75' : ''}`}
                  />
                </button>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7075]">
                  <Camera size={34} />
                  <span className="text-sm font-medium">No photo provided</span>
                </div>
              )}

              {isSold && (
                <div className="absolute top-3 right-3 px-3 py-1 rounded-lg bg-[#DC2626] text-white text-xs font-extrabold tracking-wide shadow-xs">
                  SOLD
                </div>
              )}

              {canCyclePhotos && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goPrevPhoto();
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-md flex items-center justify-center cursor-pointer"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goNextPhoto();
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-md flex items-center justify-center cursor-pointer"
                    aria-label="Next photo"
                  >
                    <ChevronRight size={20} />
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
                      setSelectedPhotoIdx(idx);
                    }}
                    className={`aspect-[4/3] rounded-xl overflow-hidden border-2 cursor-pointer ${
                      idx === selectedPhotoIdx ? 'border-[#1B5E3F]' : 'border-[#E5E3DC]'
                    }`}
                  >
                    <img src={src} alt={`View ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Summary & Quick Jump Actions */}
          <div className="md:col-span-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1B5E3F]">
                  {product.category} · Listed {product.createdAt}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {onToggleSave && (
                    <button
                      type="button"
                      onClick={() => onToggleSave(product)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        isSaved
                          ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                          : 'bg-white border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
                      }`}
                    >
                      <Bookmark size={14} className={isSaved ? 'fill-[#1B5E3F]' : ''} />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onFlagProduct(product)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#FECACA] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Flag size={13} />
                    <span>Report</span>
                  </button>
                </div>
              </div>

              <div>
                {!isSold &&
                  product.previousPriceZar !== undefined &&
                  product.previousPriceZar > 0 &&
                  product.previousPriceZar !== product.priceZar && (
                    <p className="text-base sm:text-lg text-[#6B7075] line-through tabular-nums">
                      {formatZarPrice(product.previousPriceZar)}
                    </p>
                  )}
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span
                    className={`font-display text-3xl sm:text-4xl font-bold tabular-nums ${
                      isSold
                        ? 'line-through text-[#6B7075]'
                        : product.priceZar <= 0
                        ? 'text-[#1B5E3F]'
                        : 'text-[#181A1B]'
                    }`}
                  >
                    {formatZarPrice(product.priceZar)}
                  </span>
                  {isSold ? (
                    <span className="text-lg sm:text-xl font-extrabold text-[#DC2626] tracking-wide">
                      SOLD!
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-[#1B5E3F]">
                      · Available
                    </span>
                  )}
                </div>
                {product.hiddenFromPublic && (
                  <p className="mt-1 text-xs font-semibold text-[#78350F] inline-flex items-center gap-1">
                    <EyeOff size={13} />
                    <span>Stored in Sold History only (hidden from public Buy &amp; Sell)</span>
                  </p>
                )}
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A1B] mt-1 leading-tight">
                  {product.title}
                </h1>
              </div>

              {/* Unboxed Fact Line */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#42464A] pt-2 border-t border-[#F0EEE8]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-[#1B5E3F]" />
                  <span>{product.area}</span>
                </span>
                <span aria-hidden="true" className="text-[#C5C2B8]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-[#1B5E3F]" />
                  <span>{product.condition}</span>
                </span>
              </div>

              {/* Compact Seller Mini-Card inside Hero */}
              <button
                type="button"
                onClick={() => setActiveTab('seller')}
                className="w-full text-left p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] hover:border-[#1B5E3F] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#1B5E3F] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {initials || '84'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#181A1B] truncate">
                      {product.sellerName}
                    </p>
                    <p className="text-xs text-[#5E6266] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>Lives in {product.area}</span>
                      <span>·</span>
                      <span>
                        {sellerListings.length}{' '}
                        {sellerListings.length === 1 ? 'listing' : 'listings'}
                      </span>
                      {avgSellerRating && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B]">
                            <Star size={12} className="fill-[#D97706] text-[#D97706]" />
                            {avgSellerRating} ({visibleSellerReviews.length})
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-[#5E6266] shrink-0" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('contact')}
                className="flex-1 min-w-[160px] min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageSquare size={17} />
                <span>{isSold ? 'Contact Seller (Ask Availability)' : 'Contact Seller'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-sm font-semibold text-[#181A1B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Star size={16} className="text-[#D97706]" />
                <span>Seller Reviews ({visibleSellerReviews.length})</span>
              </button>
              {externalListingHref && (
                <a
                  href={externalListingHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-sm font-semibold text-[#1B5E3F] inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink size={16} />
                  <span>Open Listing / Booking Link</span>
                </a>
              )}
              {isSold && onToggleSimilarAlert && (
                <button
                  type="button"
                  onClick={() => onToggleSimilarAlert(product)}
                  className={`w-full min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    hasSimilarAlert
                      ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                      : 'bg-[#FFFBEB] border-[#F59E0B] text-[#78350F] hover:bg-[#FEF3C7]'
                  }`}
                >
                  <BellRing size={15} />
                  <span>
                    {hasSimilarAlert
                      ? 'Similar-item watch active ✓ (Notifications tab)'
                      : 'Notify me when something similar comes through'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* NAVIGATION TABS INSIDE THE PRODUCT & SELLER PROFILE */}
        <div className="border-t border-[#E5E3DC] bg-[#FAF9F6] px-2 sm:px-6 flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[50px] px-3.5 sm:px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1B5E3F] text-[#1B5E3F] bg-white'
                    : 'border-transparent text-[#5E6266] hover:text-[#181A1B]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: FULL PRODUCT DETAILS */}
      {activeTab === 'details' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE8] pb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Full Product Details
            </h2>
            <p className="text-sm text-[#5E6266]">
              Everything shared by {product.sellerName} about this listing.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
              Description
            </h3>
            <p className="text-base text-[#181A1B] leading-relaxed whitespace-pre-line">
              {product.description || 'No additional description provided.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Asking Price</p>
              {!isSold &&
                product.previousPriceZar !== undefined &&
                product.previousPriceZar > 0 &&
                product.previousPriceZar !== product.priceZar && (
                  <p className="text-xs text-[#6B7075] line-through tabular-nums mt-0.5">
                    {formatZarPrice(product.previousPriceZar)}
                  </p>
                )}
              <div className="flex items-baseline gap-2 mt-0.5">
                <p
                  className={`font-display text-xl font-bold tabular-nums ${
                    isSold ? 'line-through text-[#6B7075]' : 'text-[#181A1B]'
                  }`}
                >
                  {formatZarPrice(product.priceZar)}
                </p>
                {isSold && (
                  <span className="text-sm font-extrabold text-[#DC2626]">SOLD!</span>
                )}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Condition</p>
              <p className="font-semibold text-base text-[#181A1B] mt-0.5">{product.condition}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Category</p>
              <p className="font-semibold text-base text-[#181A1B] mt-0.5">{product.category}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Suburb / Area</p>
              <p className="font-semibold text-base text-[#181A1B] mt-0.5">{product.area}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Listed On</p>
              <p className="font-semibold text-base text-[#181A1B] mt-0.5 tabular-nums">
                {product.createdAt}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-xs text-[#5E6266]">Status</p>
              <p
                className={`font-semibold text-base mt-0.5 ${
                  isSold ? 'text-[#B91C1C]' : 'text-[#1B5E3F]'
                }`}
              >
                {isSold ? 'Sold' : 'Available'}
              </p>
            </div>
          </div>

          {specRows.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#F0EEE8]">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                Category Specifications
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {specRows.map((row) => (
                  <div
                    key={row.label}
                    className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]"
                  >
                    <p className="text-xs text-[#5E6266]">{row.label}</p>
                    <p className="font-semibold text-sm sm:text-base text-[#181A1B] mt-0.5">
                      {row.value}
                    </p>
                  </div>
                ))}
              </div>
              {externalListingHref && (
                <a
                  href={externalListingHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] px-4 py-2 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-sm font-semibold text-[#1B5E3F] items-center gap-2"
                >
                  <ExternalLink size={16} />
                  <span>Open External Property / Booking Link</span>
                </a>
              )}
            </div>
          )}

          {canManage && (
            <div className="pt-4 border-t border-[#E5E3DC] flex flex-wrap items-center gap-2.5">
              {onEditProduct && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onEditProduct(product)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#181A1B] bg-[#181A1B] text-white hover:bg-[#1B5E3F] hover:border-[#1B5E3F] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={15} />
                  <span>Edit Ad</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onToggleSold(product);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isSold ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
                <span>{isSold ? 'Mark as Available Again' : 'Mark as Sold'}</span>
              </button>

              {isSold && onToggleHiddenFromPublic && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onToggleHiddenFromPublic(product);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {product.hiddenFromPublic ? <Eye size={15} /> : <EyeOff size={15} />}
                  <span>
                    {product.hiddenFromPublic
                      ? 'Show in Public History Again'
                      : 'Keep in Backend Sold History Only'}
                  </span>
                </button>
              )}

              {!confirmRemove ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRemove(true)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={15} />
                  <span>Remove Listing</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onDelete(product);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {busy ? 'Removing...' : 'Confirm Remove'}
                </button>
              )}
            </div>
          )}

          <SafetyNoticeBanner
            variant="product"
            compact
            onReportClick={() => onFlagProduct(product)}
          />
        </section>
      )}

      {/* TAB 2: CONTACT SELLER */}
      {activeTab === 'contact' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE8] pb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Contact {product.sellerName}
            </h2>
            <p className="text-sm text-[#5E6266]">
              Choose how you would like to reach the seller regarding “{product.title}”.
            </p>
          </div>

          {isSold && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#7F1D1D] flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <p>
                  This item has been marked as <strong>Sold</strong> by the seller. You can still
                  contact {product.sellerName} below to ask if another unit is available, or view
                  the{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('seller')}
                    className="text-[#1B5E3F] font-semibold underline cursor-pointer"
                  >
                    Seller Profile
                  </button>{' '}
                  tab for more items.
                </p>
              </div>
            </div>
          )}

          <ContactOptionsPanel
            target={{
              displayName: product.sellerName,
              phone: product.sellerPhone,
              whatsappPhone: product.sellerWhatsApp || product.sellerPhone,
              email: product.sellerEmail,
              contactStartTime: product.contactStartTime,
              contactEndTime: product.contactEndTime,
              allowInAppChat: product.allowInAppChat,
              allowCall: product.allowCall,
              allowWhatsApp: product.allowWhatsApp,
              allowEmail: product.allowEmail,
              contactInstructions: product.contactInstructions,
              contextLabel: product.title,
            }}
            onContactInApp={() =>
              onContactSellerInApp(
                product,
                isSold
                  ? `Hi ${product.sellerName}, I saw "${product.title}" was marked as sold — is it still available or do you have another?`
                  : `Hi ${product.sellerName}, is "${product.title}" (${formatZarPrice(
                      product.priceZar
                    )}) still available in ${product.area}?`
              )
            }
          />

          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] space-y-1.5 leading-relaxed">
            <p className="font-semibold text-[#991B1B] inline-flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-[#DC2626]" />
              <span>Pickup Location &amp; Safe Exchange ({product.area})</span>
            </p>
            <p>
              We actively screen and ban scammers reported on 8420 Pages, but bad actors can still
              try to slip through. Meet only in busy daylight public spots (never isolated or
              sketchy areas), bring someone along for high-value items, never pay deposits/eWallet
              before inspecting in person, and sellers should wait for cleared funds in their bank
              app before handing over items.
            </p>
          </div>
        </section>
      )}

      {/* TAB 3: SELLER PROFILE (WHO, WHERE THEY LIVE, LISTINGS COUNT & ALL LISTINGS) */}
      {activeTab === 'seller' && (
        <section className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F0EEE8] pb-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#1B5E3F] text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
                  {initials || '84'}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                      {product.sellerName}
                    </h2>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E3F]">
                      <ShieldCheck size={14} />
                      8420 Local Seller
                    </span>
                  </div>
                  <p className="text-sm text-[#42464A] inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-[#1B5E3F]" />
                    <span>Lives / trades in {sellerDistinctAreas}</span>
                  </p>
                </div>
              </div>

              {avgSellerRating && (
                <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-center shrink-0">
                  <p className="font-display text-xl font-bold text-[#181A1B] tabular-nums inline-flex items-center gap-1.5">
                    <Star size={18} className="fill-[#D97706] text-[#D97706]" />
                    <span>{avgSellerRating} / 5</span>
                  </p>
                  <p className="text-[11px] text-[#5E6266] tabular-nums">
                    {visibleSellerReviews.length}{' '}
                    {visibleSellerReviews.length === 1 ? 'seller review' : 'seller reviews'}
                  </p>
                </div>
              )}
            </div>

            {/* Seller Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <p className="text-xs text-[#5E6266]">Where seller lives</p>
                <p className="font-semibold text-sm sm:text-base text-[#181A1B] mt-1">
                  {product.area}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <p className="text-xs text-[#5E6266]">Total listings</p>
                <p className="font-display text-2xl font-bold text-[#181A1B] mt-0.5 tabular-nums">
                  {sellerListings.length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <p className="text-xs text-[#5E6266]">Available now</p>
                <p className="font-display text-2xl font-bold text-[#1B5E3F] mt-0.5 tabular-nums">
                  {sellerAvailableListings.length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <p className="text-xs text-[#5E6266]">Items sold</p>
                <p className="font-display text-2xl font-bold text-[#181A1B] mt-0.5 tabular-nums">
                  {sellerSoldListings.length}
                </p>
              </div>
            </div>

            {linkedBusiness && (
              <div className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Store size={20} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#1B5E3F]">
                      Also runs a verified 8420 Pages service business
                    </p>
                    <p className="font-semibold text-sm text-[#181A1B]">
                      {linkedBusiness.businessName} · {linkedBusiness.category}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBusinessProfile(linkedBusiness.id)}
                  className="min-h-[38px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <Building2 size={14} />
                  <span>View Business Profile</span>
                </button>
              </div>
            )}

            {/* Seller's Listings List */}
            <div className="space-y-3 pt-2 border-t border-[#F0EEE8]">
              <h3 className="font-display text-lg font-bold text-[#181A1B]">
                All Listings by {product.sellerName} ({sellerListings.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {sellerListings.map((item) => {
                  const isCurrent = item.id === product.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigateProduct(item);
                        setActiveTab('details');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`text-left rounded-xl border overflow-hidden transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[#1B5E3F] bg-[#EEF5F0]/40'
                          : 'border-[#E5E3DC] bg-white hover:border-[#181A1B]'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full bg-[#EFECE6] relative overflow-hidden">
                        {item.photos[0] ? (
                          <img
                            src={item.photos[0]}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#6B7075]">
                            <Camera size={24} />
                          </div>
                        )}
                        {item.status === 'sold' && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-extrabold">
                            SOLD
                          </span>
                        )}
                        {isCurrent && (
                          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#1B5E3F] text-white text-[10px] font-semibold">
                            Viewing now
                          </span>
                        )}
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            {item.status !== 'sold' &&
                              item.previousPriceZar !== undefined &&
                              item.previousPriceZar > 0 &&
                              item.previousPriceZar !== item.priceZar && (
                                <span className="text-[11px] text-[#6B7075] line-through tabular-nums">
                                  {formatZarPrice(item.previousPriceZar)}
                                </span>
                              )}
                            <span
                              className={`font-display text-base font-bold tabular-nums ${
                                item.status === 'sold'
                                  ? 'line-through text-[#6B7075]'
                                  : 'text-[#181A1B]'
                              }`}
                            >
                              {formatZarPrice(item.priceZar)}
                            </span>
                            {item.status === 'sold' && (
                              <span className="text-xs font-extrabold text-[#DC2626]">
                                SOLD!
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#5E6266] truncate">
                            {item.category}
                          </span>
                        </div>
                        <p className="font-semibold text-sm text-[#181A1B] line-clamp-1">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#5E6266]">
                          {item.condition} · {item.area}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: SELLER REVIEWS */}
      {activeTab === 'reviews' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
                Reviews on {product.sellerName} ({visibleSellerReviews.length})
              </h2>
              <p className="text-sm text-[#42464A]">
                Feedback from Postmasburg residents who dealt with this seller.
              </p>
            </div>
            {avgSellerRating && (
              <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-center shrink-0">
                <p className="font-display text-2xl font-bold text-[#181A1B] tabular-nums inline-flex items-center gap-1.5">
                  <Star size={20} className="fill-[#D97706] text-[#D97706]" />
                  <span>{avgSellerRating} / 5</span>
                </p>
              </div>
            )}
          </div>

          {/* Leave a review form */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3.5">
            <h3 className="font-semibold text-base text-[#181A1B]">
              Rate or review {product.sellerName}
            </h3>

            {!isSignedIn ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-[#42464A]">
                  Sign in with your Google account to share honest feedback about this seller.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  Sign in to Review
                </button>
              </div>
            ) : isOwnListing ? (
              <p className="text-sm text-[#5E6266]">
                This is your own seller profile. Buyers who deal with you can leave reviews here,
                and you can post a reply to any review below.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#42464A]">Your rating:</span>
                  <div className="inline-flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${star} out of 5 stars`}
                      >
                        <Star
                          size={22}
                          className={
                            star <= ratingInput
                              ? 'fill-[#D97706] text-[#D97706]'
                              : 'text-[#C9C5B9]'
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#5E6266] tabular-nums">
                    {ratingInput} / 5
                  </span>
                </div>

                <textarea
                  rows={3}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={`Share how your experience was buying from or dealing with ${product.sellerName}...`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
                />

                {reviewError && <p className="text-xs font-medium text-[#B91C1C]">{reviewError}</p>}
                {reviewSuccess && (
                  <p className="text-xs font-medium text-[#1B5E3F]">{reviewSuccess}</p>
                )}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send size={15} />
                  <span>{submittingReview ? 'Posting...' : 'Submit Seller Review'}</span>
                </button>
              </form>
            )}
          </div>

          {visibleSellerReviews.length === 0 ? (
            <p className="text-sm text-[#5E6266] py-4">
              No reviews for {product.sellerName} yet. Be the first buyer to share feedback!
            </p>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {visibleSellerReviews.map((rev) => (
                <div key={rev.id} className="py-4 first:pt-1 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span className="font-semibold text-[#181A1B]">{rev.reviewerName}</span>
                      <span className="text-xs text-[#5E6266] tabular-nums">· {rev.createdAt}</span>
                    </div>
                    <div
                      className="inline-flex items-center gap-0.5"
                      aria-label={`${rev.rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={15}
                          className={
                            star <= rev.rating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#D4D0C5]'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  {rev.productTitle && (
                    <p className="text-xs text-[#5E6266]">Item: {rev.productTitle}</p>
                  )}

                  <p className="text-sm sm:text-base text-[#181A1B] leading-relaxed">
                    {rev.comment}
                  </p>

                  {rev.sellerReply && (
                    <div className="mt-2 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm space-y-1">
                      <p className="font-semibold text-xs text-[#181A1B]">
                        Reply from {product.sellerName} · {rev.sellerRepliedAt}
                      </p>
                      <p className="text-[#42464A]">{rev.sellerReply}</p>
                    </div>
                  )}

                  {isOwnListing && !rev.sellerReply && (
                    <div className="pt-1">
                      {replyingId === rev.id ? (
                        <div className="flex flex-col sm:flex-row gap-2 mt-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write your reply to this buyer..."
                            className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={sendingReply}
                              onClick={() => handleSendReply(rev.id)}
                              className="min-h-[40px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                            >
                              {sendingReply ? 'Saving...' : 'Send Reply'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingId(null);
                                setReplyText('');
                                setReplyError('');
                              }}
                              className="min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                          {replyError && (
                            <p className="text-xs text-[#B91C1C]">{replyError}</p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingId(rev.id);
                            setReplyText('');
                            setReplyError('');
                          }}
                          className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                        >
                          Reply as seller
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Bottom Back + Prev / Next Controls */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Buy &amp; Sell</span>
        </button>

        {canSwipe && (
          <div className="inline-flex items-center rounded-xl border border-[#D4D0C5] overflow-hidden bg-white ml-auto">
            <button
              type="button"
              onClick={() => {
                goPrevProduct();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[42px] px-3.5 hover:bg-[#F3F2EE] text-xs sm:text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
              title="Previous product"
            >
              <ChevronLeft size={16} />
              <span>Prev</span>
            </button>
            <span className="px-2.5 text-xs font-semibold text-[#5E6266] tabular-nums border-x border-[#E5E3DC]">
              {currentPos + 1} / {swipeList.length}
            </span>
            <button
              type="button"
              onClick={() => {
                goNextProduct();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-h-[42px] px-3.5 hover:bg-[#1B5E3F] hover:text-white text-xs sm:text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1 transition-colors cursor-pointer"
              title="Next product"
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Fullscreen Photo Lightbox with Photo Gallery Navigation */}
      {lightboxOpen && activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E5E3DC] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-sm text-[#181A1B] truncate">
                  {product.title}
                </span>
                {canCyclePhotos && (
                  <span className="text-xs font-semibold text-[#5E6266] tabular-nums shrink-0">
                    ({selectedPhotoIdx + 1} / {product.photos.length})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="min-h-[38px] px-3 rounded-xl border border-[#E5E3DC] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X size={16} />
                <span>Close</span>
              </button>
            </div>
            <div className="bg-[#111] relative flex items-center justify-center min-h-[300px] max-h-[78vh]">
              <img
                src={activePhoto}
                alt={`${product.title} — photo ${selectedPhotoIdx + 1}`}
                className="max-h-[78vh] w-auto object-contain"
              />
              {canCyclePhotos && (
                <>
                  <button
                    type="button"
                    onClick={goPrevPhoto}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-lg flex items-center justify-center cursor-pointer"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={goNextPhoto}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#181A1B] shadow-lg flex items-center justify-center cursor-pointer"
                    aria-label="Next photo"
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
