import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Camera, ChevronDown, MapPin, Search, Star, X } from 'lucide-react';
import { MarketplaceProduct, ProductCondition, SellerReview } from '../types';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import {
  BrowseMode,
  BrowseModeToggle,
  LISTINGS_PER_PAGE,
  PaginationBar,
} from './PaginationControls';
import { filterCategoriesSmart, getSmartProductScore } from '../utils/smartSearch';
import {
  CLOTHING_TARGETS,
  getProductSpecChips,
  getProductSpecKind,
  PROPERTY_LISTING_TYPES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_TRANSMISSIONS,
} from '../utils/productSpecs';

const FIXED_NON_OTHER_PRODUCT_CATEGORIES = new Set(
  PRODUCT_CATEGORIES.filter((c) => c !== 'Other')
);

export type ProductSortOption =
  | 'newest'
  | 'oldest'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'price_asc'
  | 'price_desc'
  | 'rating_desc'
  | 'rating_asc';

const PRESET_PRODUCT_CONDITION_FILTERS: ProductCondition[] = [
  'New',
  'Like New',
  'Good Used',
  'Fair',
  'Old / Worn',
  'For Parts / Damaged',
];

export function formatZarPrice(priceZar: number): string {
  if (priceZar <= 0) return 'Free';
  return `R${Math.round(priceZar).toLocaleString('en-ZA')}`;
}

export function getSellerRatingStats(sellerUid: string, sellerReviews: SellerReview[]) {
  const visible = sellerReviews.filter((r) => r.sellerUid === sellerUid && !r.hiddenByAdmin);
  if (visible.length === 0) return { avgRating: 0, reviewCount: 0 };
  const avg = visible.reduce((sum, r) => sum + r.rating, 0) / visible.length;
  return { avgRating: Number(avg.toFixed(1)), reviewCount: visible.length };
}

interface ProductCardProps {
  product: MarketplaceProduct;
  avgRating?: number;
  reviewCount?: number;
  isSaved?: boolean;
  onToggleSave?: (product: MarketplaceProduct) => void;
  onSelect: (product: MarketplaceProduct) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  avgRating = 0,
  reviewCount = 0,
  isSaved = false,
  onToggleSave,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const firstPhoto = !imgFailed ? product.photos[0] : '';
  const isSold = product.status === 'sold';
  const specChips = getProductSpecChips(product);

  return (
    <article className="min-w-0 bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1B5E3F]/50 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="text-left w-full min-w-0 flex-1 flex flex-col cursor-pointer"
      >
        <div className="aspect-[4/3] w-full bg-[#EFECE6] relative overflow-hidden">
          {firstPhoto ? (
            <img
              src={firstPhoto}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover ${isSold ? 'opacity-65 grayscale-[30%]' : ''}`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#6B7075]">
              <Camera className="w-5 h-5 md:w-7 md:h-7" />
              <span className="text-[10px] md:text-xs font-medium">No photo</span>
            </div>
          )}

          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(product);
              }}
              className={`absolute top-2 left-2 md:top-3 md:left-3 min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer shadow-xs ${
                isSaved
                  ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                  : 'bg-white/95 border-white/80 text-[#181A1B] hover:bg-[#EEF5F0]'
              }`}
              aria-label={isSaved ? 'Remove item from Saved' : 'Save item'}
            >
              <Bookmark size={14} className={isSaved ? 'fill-white' : ''} />
            </button>
          )}

          {isSold && (
            <div className="absolute top-2 right-2 md:top-3 md:right-3 px-2 py-0.5 md:px-2.5 md:py-1 rounded-md md:rounded-lg bg-[#DC2626] text-white text-[10px] md:text-xs font-extrabold tracking-wide shadow-xs">
              SOLD
            </div>
          )}

          {product.photos.length > 1 && (
            <div className="absolute bottom-1.5 right-1.5 md:bottom-2.5 md:right-2.5 px-1.5 py-0.5 md:px-2 rounded-md md:rounded-lg bg-[#181A1B]/75 text-white text-[10px] md:text-[11px] font-medium tabular-nums">
              {product.photos.length} photos
            </div>
          )}
        </div>

        <div className="p-2.5 md:p-4 flex-1 flex flex-col justify-between gap-1.5 md:gap-2">
          <div>
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex flex-col">
                {!isSold &&
                  product.previousPriceZar !== undefined &&
                  product.previousPriceZar > 0 &&
                  product.previousPriceZar !== product.priceZar && (
                    <span className="text-[11px] md:text-xs text-[#6B7075] line-through tabular-nums leading-tight">
                      {formatZarPrice(product.previousPriceZar)}
                    </span>
                  )}
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span
                    className={`font-display text-sm sm:text-lg md:text-xl font-bold tabular-nums ${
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
                    <span className="text-[11px] sm:text-xs md:text-sm font-extrabold text-[#DC2626] tracking-wide">
                      SOLD!
                    </span>
                  )}
                </div>
              </div>
              <span className="text-[10px] md:text-xs text-[#5E6266] truncate pt-0.5">
                {product.category}
              </span>
            </div>

            <h3 className="font-display font-semibold text-xs sm:text-sm md:text-base text-[#181A1B] mt-0.5 md:mt-1 line-clamp-1">
              {product.title}
            </h3>

            {specChips.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {specChips.map((chip, idx) => (
                  <span
                    key={`${chip}-${idx}`}
                    className="px-1.5 py-0.5 rounded-md bg-[#FAF9F6] border border-[#E5E3DC] text-[10px] md:text-[11px] font-medium text-[#42464A] truncate max-w-[140px]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] md:text-xs text-[#5E6266] mt-1">
              <span className="truncate font-medium text-[#2D3134]">{product.sellerName}</span>
              {reviewCount > 0 && (
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#181A1B] tabular-nums shrink-0">
                  <Star className="w-2.5 h-2.5 md:w-3 md:h-3 fill-[#D97706] text-[#D97706]" />
                  {avgRating} ({reviewCount})
                </span>
              )}
            </div>
          </div>

          <p className="text-[10px] md:text-xs text-[#5E6266] truncate pt-1.5 md:pt-2 border-t border-[#F0EEE8] flex items-center gap-1 md:gap-1.5">
            <MapPin className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 shrink-0 text-[#7A7E82]" />
            <span className="truncate">
              {product.area} · {product.condition}
            </span>
          </p>
        </div>
      </button>
    </article>
  );
};

interface ProductsMarketplaceProps {
  products: MarketplaceProduct[];
  sellerReviews: SellerReview[];
  currentUserUid: string | null;
  savedProductIds?: Set<string>;
  onToggleSaveProduct?: (product: MarketplaceProduct) => void;
  onOpenSellModal: () => void;
  searchText?: string;
  onSearchTextChange?: (value: string) => void;
  onSelectProduct: (
    product: MarketplaceProduct,
    activeCategoryScope: string,
    orderedProducts: MarketplaceProduct[]
  ) => void;
}

const PRODUCTS_VIEW_STATE_KEY = '8420_products_browse_state_v1';

interface StoredProductsViewState {
  searchText?: string;
  selectedCategories?: string[];
  selectedCondition?: 'All' | ProductCondition;
  sortBy?: ProductSortOption;
  showSold?: boolean;
  currentPage?: number;
}

function readStoredProductsViewState(): StoredProductsViewState {
  try {
    const raw = sessionStorage.getItem(PRODUCTS_VIEW_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const ProductsMarketplace: React.FC<ProductsMarketplaceProps> = ({
  products,
  sellerReviews,
  currentUserUid,
  savedProductIds,
  onToggleSaveProduct,
  onOpenSellModal,
  searchText: controlledSearchText,
  onSearchTextChange,
  onSelectProduct,
}) => {
  const initialStored = useMemo(() => readStoredProductsViewState(), []);
  const [internalSearchText, setInternalSearchText] = useState(initialStored.searchText || '');
  const searchText = controlledSearchText !== undefined ? controlledSearchText : internalSearchText;
  const setSearchText = (val: string) => {
    if (onSearchTextChange) {
      onSearchTextChange(val);
    } else {
      setInternalSearchText(val);
    }
  };
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    Array.isArray(initialStored.selectedCategories) ? initialStored.selectedCategories : []
  );
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [catSearchText, setCatSearchText] = useState('');
  const [selectedCondition, setSelectedCondition] = useState<'All' | ProductCondition>(
    initialStored.selectedCondition || 'All'
  );
  const [sortBy, setSortBy] = useState<ProductSortOption>(initialStored.sortBy || 'newest');
  const [showSold, setShowSold] = useState(Boolean(initialStored.showSold));
  const [propertyListingFilter, setPropertyListingFilter] = useState<string>('All');
  const [vehicleTransFilter, setVehicleTransFilter] = useState<string>('All');
  const [vehicleFuelFilter, setVehicleFuelFilter] = useState<string>('All');
  const [clothingTargetFilter, setClothingTargetFilter] = useState<string>('All');
  const [browseMode, setBrowseMode] = useState<BrowseMode>(() => {
    try {
      return localStorage.getItem('8420_products_browse_mode') === 'continuous'
        ? 'continuous'
        : 'paged';
    } catch {
      return 'paged';
    }
  });
  const [currentPage, setCurrentPage] = useState(
    typeof initialStored.currentPage === 'number' && initialStored.currentPage > 0
      ? initialStored.currentPage
      : 1
  );
  const listingsSectionRef = useRef<HTMLDivElement | null>(null);
  const catDropdownRef = useRef<HTMLDivElement | null>(null);
  const didMountFilterResetRef = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        PRODUCTS_VIEW_STATE_KEY,
        JSON.stringify({
          searchText,
          selectedCategories,
          selectedCondition,
          sortBy,
          showSold,
          currentPage,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [searchText, selectedCategories, selectedCondition, sortBy, showSold, currentPage]);

  useEffect(() => {
    if (!catMenuOpen) return;
    const handleClickOutside = (ev: MouseEvent) => {
      if (catDropdownRef.current && !catDropdownRef.current.contains(ev.target as Node)) {
        setCatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [catMenuOpen]);

  const publicProducts = useMemo(
    () => products.filter((p) => !p.hiddenFromPublic),
    [products]
  );

  const conditionFilterOptions = useMemo(() => {
    const extra = Array.from(
      new Set(
        publicProducts
          .map((p) => p.condition)
          .filter((c) => c && !PRESET_PRODUCT_CONDITION_FILTERS.includes(c))
      )
    );
    return ['All', ...PRESET_PRODUCT_CONDITION_FILTERS, ...extra] as Array<
      'All' | ProductCondition
    >;
  }, [publicProducts]);

  const myListingsCount = currentUserUid
    ? publicProducts.filter((p) => p.sellerUid === currentUserUid).length
    : 0;

  const allProductCategories = PRODUCT_CATEGORIES;

  const activeSpecKind = useMemo(() => {
    if (selectedCategories.length === 0) return null;
    const kinds = new Set(
      selectedCategories
        .map((c) => getProductSpecKind(c))
        .filter((k): k is NonNullable<typeof k> => Boolean(k))
    );
    return kinds.size === 1 ? Array.from(kinds)[0] : null;
  }, [selectedCategories]);

  useEffect(() => {
    if (activeSpecKind !== 'property') setPropertyListingFilter('All');
    if (activeSpecKind !== 'vehicle') {
      setVehicleTransFilter('All');
      setVehicleFuelFilter('All');
    }
    if (activeSpecKind !== 'clothing') setClothingTargetFilter('All');
  }, [activeSpecKind]);

  const visibleProductCategories = useMemo(
    () => filterCategoriesSmart(allProductCategories, catSearchText, 'product'),
    [allProductCategories, catSearchText]
  );

  const filteredProducts = useMemo(() => {
    const q = searchText.trim();
    const list = publicProducts.filter((p) => {
      if (!showSold && p.status === 'sold') return false;
      if (selectedCategories.length > 0) {
        const matchesMyListings =
          selectedCategories.includes('My Listings') &&
          Boolean(currentUserUid) &&
          p.sellerUid === currentUserUid;
        const matchesDirect = selectedCategories.includes(p.category);
        const matchesOtherFallback =
          selectedCategories.includes('Other') &&
          !FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(p.category);
        if (!matchesMyListings && !matchesDirect && !matchesOtherFallback) return false;
      }
      if (selectedCondition !== 'All' && p.condition !== selectedCondition) {
        return false;
      }
      if (activeSpecKind === 'property' && propertyListingFilter !== 'All') {
        if (p.specs?.propertyListingType !== propertyListingFilter) return false;
      }
      if (activeSpecKind === 'vehicle') {
        if (vehicleTransFilter !== 'All' && p.specs?.vehicleTransmission !== vehicleTransFilter) {
          return false;
        }
        if (vehicleFuelFilter !== 'All' && p.specs?.vehicleFuelType !== vehicleFuelFilter) {
          return false;
        }
      }
      if (activeSpecKind === 'clothing' && clothingTargetFilter !== 'All') {
        if (p.specs?.clothingTarget !== clothingTargetFilter) return false;
      }
      if (q) {
        if (getSmartProductScore(p, q) <= 0) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'alpha_asc':
          return a.title.localeCompare(b.title);
        case 'alpha_desc':
          return b.title.localeCompare(a.title);
        case 'price_asc':
          if (a.priceZar !== b.priceZar) return a.priceZar - b.priceZar;
          return a.title.localeCompare(b.title);
        case 'price_desc':
          if (b.priceZar !== a.priceZar) return b.priceZar - a.priceZar;
          return a.title.localeCompare(b.title);
        case 'rating_desc': {
          const ra = getSellerRatingStats(a.sellerUid, sellerReviews);
          const rb = getSellerRatingStats(b.sellerUid, sellerReviews);
          if (rb.avgRating !== ra.avgRating) return rb.avgRating - ra.avgRating;
          if (rb.reviewCount !== ra.reviewCount) return rb.reviewCount - ra.reviewCount;
          return a.title.localeCompare(b.title);
        }
        case 'rating_asc': {
          const ra = getSellerRatingStats(a.sellerUid, sellerReviews);
          const rb = getSellerRatingStats(b.sellerUid, sellerReviews);
          if (ra.avgRating !== rb.avgRating) return ra.avgRating - rb.avgRating;
          return a.title.localeCompare(b.title);
        }
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt);
        case 'newest':
        default:
          if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [
    publicProducts,
    searchText,
    selectedCategories,
    selectedCondition,
    activeSpecKind,
    propertyListingFilter,
    vehicleTransFilter,
    vehicleFuelFilter,
    clothingTargetFilter,
    sortBy,
    showSold,
    currentUserUid,
    sellerReviews,
  ]);

  useEffect(() => {
    if (!didMountFilterResetRef.current) {
      didMountFilterResetRef.current = true;
      return;
    }
    setCurrentPage(1);
  }, [
    searchText,
    selectedCategories,
    selectedCondition,
    propertyListingFilter,
    vehicleTransFilter,
    vehicleFuelFilter,
    clothingTargetFilter,
    sortBy,
    showSold,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / LISTINGS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const visibleProducts = useMemo(() => {
    if (browseMode === 'continuous') return filteredProducts;
    const start = (safePage - 1) * LISTINGS_PER_PAGE;
    return filteredProducts.slice(start, start + LISTINGS_PER_PAGE);
  }, [browseMode, filteredProducts, safePage]);

  const handleBrowseModeChange = (mode: BrowseMode) => {
    setBrowseMode(mode);
    setCurrentPage(1);
    try {
      localStorage.setItem('8420_products_browse_mode', mode);
    } catch {
      // Ignore storage failures
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    listingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleCategoryFromList = (cat: string) => {
    if (cat === 'All') {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const hasActiveFilters =
    Boolean(searchText) ||
    selectedCategories.length > 0 ||
    selectedCondition !== 'All' ||
    propertyListingFilter !== 'All' ||
    vehicleTransFilter !== 'All' ||
    vehicleFuelFilter !== 'All' ||
    clothingTargetFilter !== 'All' ||
    sortBy !== 'newest' ||
    showSold;

  const activeSwipeScope =
    selectedCategories.length === 1 && selectedCategories[0] !== 'My Listings'
      ? selectedCategories[0]
      : 'All';

  return (
    <div className="space-y-3 md:space-y-4">
      {/* Compact Filter Bar (Search & banner sit full-width right beneath the header) */}
      <section className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] p-2 sm:p-2.5 md:p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1.5 md:gap-2 w-full">
            <div className="relative col-span-2 sm:min-w-[200px]" ref={catDropdownRef}>
              <button
                type="button"
                id="prod-cat-select"
                aria-label="Filter by category"
                onClick={() => setCatMenuOpen((prev) => !prev)}
                className={`w-full min-h-[34px] md:min-h-[38px] px-2.5 rounded-lg md:rounded-xl border text-xs font-medium text-[#181A1B] flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                  selectedCategories.length > 0
                    ? 'border-[#1B5E3F] bg-[#EEF5F0]/50'
                    : 'border-[#D4D0C5] bg-white hover:border-[#1B5E3F]'
                }`}
              >
                <span className="truncate">
                  {selectedCategories.length === 0
                    ? `All categories (${publicProducts.length})`
                    : selectedCategories.length === 1
                    ? selectedCategories[0]
                    : `${selectedCategories.length} categories`}
                </span>
                <ChevronDown size={15} className="shrink-0 text-[#1B5E3F]" />
              </button>

              {catMenuOpen && (
                <div className="absolute left-0 right-0 sm:right-auto sm:w-80 mt-1.5 z-30 bg-white rounded-xl border border-[#D4D0C5] shadow-xl p-2 space-y-1.5 max-h-80 overflow-y-auto">
                  <div className="sticky top-0 bg-white pt-0.5 pb-1.5 space-y-1.5 border-b border-[#F0EEE8] z-10">
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D4D0C5] focus-within:border-[#1B5E3F] bg-[#FAF9F6]">
                      <Search size={13} className="text-[#5E6266] shrink-0" />
                      <input
                        type="text"
                        value={catSearchText}
                        onChange={(e) => setCatSearchText(e.target.value)}
                        placeholder="Smart search categories (e.g. car, solar)..."
                        aria-label="Search product categories"
                        className="w-full text-xs text-[#181A1B] placeholder:text-[#7A7E82] bg-transparent focus:outline-none"
                      />
                      {catSearchText && (
                        <button
                          type="button"
                          onClick={() => setCatSearchText('')}
                          className="text-[#5E6266] hover:text-[#181A1B] cursor-pointer"
                          aria-label="Clear category search"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center justify-between px-1 text-[11px]">
                      <span className="font-semibold text-[#5E6266]">
                        {catSearchText.trim()
                          ? `${visibleProductCategories.length} matching categories`
                          : `All categories (${allProductCategories.length})`}
                      </span>
                      {selectedCategories.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategories([])}
                          className="font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                  </div>

                  {!catSearchText.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategories([]);
                        setCatMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer ${
                        selectedCategories.length === 0
                          ? 'bg-[#EEF5F0] text-[#1B5E3F] font-semibold'
                          : 'hover:bg-[#FAF9F6] text-[#181A1B]'
                      }`}
                    >
                      <span>All categories</span>
                      <span className="tabular-nums">{publicProducts.length}</span>
                    </button>
                  )}

                  {currentUserUid && !catSearchText.trim() && (
                    <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[#FAF9F6] text-xs cursor-pointer">
                      <span className="flex items-center gap-2 font-medium text-[#1B5E3F]">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes('My Listings')}
                          onChange={() => handleToggleCategoryFromList('My Listings')}
                          className="accent-[#1B5E3F] w-4 h-4"
                        />
                        <span>My Listings</span>
                      </span>
                      <span className="text-[#5E6266] tabular-nums">{myListingsCount}</span>
                    </label>
                  )}

                  {visibleProductCategories.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-[#5E6266] text-center">
                      No categories match &ldquo;{catSearchText}&rdquo;.
                    </p>
                  ) : (
                    visibleProductCategories.map((cat) => {
                      const count = publicProducts.filter((p) =>
                        cat === 'Other'
                          ? p.category === 'Other' ||
                            !FIXED_NON_OTHER_PRODUCT_CATEGORIES.has(p.category)
                          : p.category === cat
                      ).length;
                      const checked = selectedCategories.includes(cat);
                      return (
                        <label
                          key={cat}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-[#FAF9F6] text-xs cursor-pointer"
                        >
                          <span className="flex items-center gap-2 text-[#181A1B] min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleCategoryFromList(cat)}
                              className="accent-[#1B5E3F] w-4 h-4 shrink-0"
                            />
                            <span className="truncate">{cat}</span>
                          </span>
                          <span className="text-[#5E6266] tabular-nums shrink-0">{count}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <select
              id="prod-condition-select"
              aria-label="Filter by condition"
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value as 'All' | ProductCondition)}
              className="min-h-[34px] md:min-h-[38px] px-2 rounded-lg md:rounded-xl border border-[#D4D0C5] bg-white text-xs text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
            >
              {conditionFilterOptions.map((cond) => (
                <option key={cond} value={cond}>
                  {cond === 'All' ? 'Condition: All' : cond}
                </option>
              ))}
            </select>

            <select
              id="prod-sort-select"
              aria-label="Sort listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProductSortOption)}
              className="min-h-[34px] md:min-h-[38px] px-2 rounded-lg md:rounded-xl border border-[#D4D0C5] bg-white text-xs font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="alpha_asc">A → Z</option>
              <option value="alpha_desc">Z → A</option>
              <option value="price_asc">Price: Low</option>
              <option value="price_desc">Price: High</option>
              <option value="rating_desc">Rating: High</option>
              <option value="rating_asc">Rating: Low</option>
            </select>

            <label className="min-h-[34px] md:min-h-[38px] px-2.5 rounded-lg md:rounded-xl border border-[#D4D0C5] bg-white inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#42464A] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showSold}
                onChange={(e) => setShowSold(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#1B5E3F]"
              />
              <span>Sold</span>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchText('');
                  setSelectedCategories([]);
                  setCatMenuOpen(false);
                  setSelectedCondition('All');
                  setPropertyListingFilter('All');
                  setVehicleTransFilter('All');
                  setVehicleFuelFilter('All');
                  setClothingTargetFilter('All');
                  setSortBy('newest');
                  setShowSold(false);
                }}
                className="min-h-[34px] md:min-h-[38px] px-2.5 rounded-lg md:rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#42464A] cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>
        </div>

          {activeSpecKind === 'property' && (
            <div className="mt-3 pt-3 border-t border-[#F0EEE8] flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#5E6266]">Property filter:</span>
              {(['All', ...PROPERTY_LISTING_TYPES] as const).map((lt) => (
                <button
                  key={lt}
                  type="button"
                  onClick={() => setPropertyListingFilter(lt)}
                  className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    propertyListingFilter === lt
                      ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                      : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F]'
                  }`}
                >
                  {lt === 'All' ? 'All Property' : lt}
                </button>
              ))}
            </div>
          )}

          {activeSpecKind === 'vehicle' && (
            <div className="mt-3 pt-3 border-t border-[#F0EEE8] flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold text-[#5E6266]">Vehicle filters:</span>
              <select
                aria-label="Filter by transmission"
                value={vehicleTransFilter}
                onChange={(e) => setVehicleTransFilter(e.target.value)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] text-xs font-medium text-[#181A1B]"
              >
                <option value="All">Any transmission</option>
                {VEHICLE_TRANSMISSIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by fuel type"
                value={vehicleFuelFilter}
                onChange={(e) => setVehicleFuelFilter(e.target.value)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] text-xs font-medium text-[#181A1B]"
              >
                <option value="All">Any fuel</option>
                {VEHICLE_FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeSpecKind === 'clothing' && (
            <div className="mt-3 pt-3 border-t border-[#F0EEE8] flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#5E6266] mr-1">For who:</span>
              {(['All', ...CLOTHING_TARGETS] as const).map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => setClothingTargetFilter(target)}
                  className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    clothingTargetFilter === target
                      ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                      : 'bg-[#FAF9F6] border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F]'
                  }`}
                >
                  {target === 'All' ? 'Everyone' : target}
                </button>
              ))}
            </div>
          )}
      </section>

      {/* Listings Display Controls */}
      <div
        ref={listingsSectionRef}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 md:gap-3 scroll-mt-4"
      >
        <p className="text-xs md:text-sm font-medium text-[#5E6266] tabular-nums">
          {filteredProducts.length === 0
            ? '0 items matching'
            : browseMode === 'continuous'
            ? `Showing all ${filteredProducts.length} items`
            : `Showing ${(safePage - 1) * LISTINGS_PER_PAGE + 1}–${Math.min(
                safePage * LISTINGS_PER_PAGE,
                filteredProducts.length
              )} of ${filteredProducts.length} items`}
        </p>
        <BrowseModeToggle mode={browseMode} onChange={handleBrowseModeChange} />
      </div>

      {/* Listings Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-7 sm:p-10 text-center space-y-3.5">
          <p className="font-display text-lg sm:text-xl font-bold text-[#181A1B]">
            No matching items found right now
          </p>
          <p className="text-sm text-[#5E6266] max-w-md mx-auto">
            {selectedCategories.length === 1 && selectedCategories[0] === 'My Listings'
              ? 'You have not posted any Buy & Sell listings yet.'
              : 'Try clearing or adjusting your category or condition filter to see more items.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setSelectedCategories([]);
                setCatMenuOpen(false);
                setSelectedCondition('All');
                setPropertyListingFilter('All');
                setVehicleTransFilter('All');
                setVehicleFuelFilter('All');
                setClothingTargetFilter('All');
                setSortBy('newest');
                setShowSold(false);
              }}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer"
            >
              Show all items
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 md:space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5">
            {visibleProducts.map((prod) => {
              const stats = getSellerRatingStats(prod.sellerUid, sellerReviews);
              return (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  avgRating={stats.avgRating}
                  reviewCount={stats.reviewCount}
                  isSaved={Boolean(savedProductIds?.has(prod.id))}
                  onToggleSave={onToggleSaveProduct}
                  onSelect={(item) =>
                    onSelectProduct(item, activeSwipeScope, filteredProducts)
                  }
                />
              );
            })}
          </div>

          {browseMode === 'paged' && (
            <PaginationBar
              currentPage={safePage}
              totalItems={filteredProducts.length}
              onPageChange={handlePageChange}
              itemLabel="items"
            />
          )}
        </div>
      )}
    </div>
  );
};
