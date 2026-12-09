import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, Layers, MapPin, Plus, Search, Star, X } from 'lucide-react';
import { MarketplaceProduct, ProductCondition, SellerReview } from '../types';
import { mergeCategoryLists, PRODUCT_CATEGORIES } from '../data/seedData';
import {
  BrowseMode,
  BrowseModeToggle,
  LISTINGS_PER_PAGE,
  PaginationBar,
} from './PaginationControls';

export type ProductSortOption =
  | 'newest'
  | 'oldest'
  | 'alpha_asc'
  | 'alpha_desc'
  | 'price_asc'
  | 'price_desc'
  | 'rating_desc'
  | 'rating_asc';

const PRODUCT_CONDITION_FILTERS: Array<'All' | ProductCondition> = [
  'All',
  'New',
  'Like New',
  'Good Used',
  'Fair',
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
  onSelect: (product: MarketplaceProduct) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  avgRating = 0,
  reviewCount = 0,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const firstPhoto = !imgFailed ? product.photos[0] : '';
  const isSold = product.status === 'sold';

  return (
    <article className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1B5E3F]/50 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="text-left w-full flex-1 flex flex-col cursor-pointer"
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

          {isSold && (
            <div className="absolute top-2 left-2 md:top-3 md:left-3 px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-md md:rounded-lg bg-[#181A1B]/90 text-white text-[10px] md:text-xs font-bold tracking-wide">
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
            <div className="flex items-baseline justify-between gap-1.5">
              <span
                className={`font-display text-sm sm:text-lg md:text-xl font-bold tabular-nums ${
                  product.priceZar <= 0 ? 'text-[#1B5E3F]' : 'text-[#181A1B]'
                }`}
              >
                {formatZarPrice(product.priceZar)}
              </span>
              <span className="text-[10px] md:text-xs text-[#5E6266] truncate">
                {product.category}
              </span>
            </div>

            <h3 className="font-display font-semibold text-xs sm:text-sm md:text-base text-[#181A1B] mt-0.5 md:mt-1 line-clamp-1">
              {product.title}
            </h3>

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
  onOpenSellModal: () => void;
  onSelectProduct: (
    product: MarketplaceProduct,
    activeCategoryScope: string,
    orderedProducts: MarketplaceProduct[]
  ) => void;
}

export const ProductsMarketplace: React.FC<ProductsMarketplaceProps> = ({
  products,
  sellerReviews,
  currentUserUid,
  onOpenSellModal,
  onSelectProduct,
}) => {
  const [searchText, setSearchText] = useState('');
  const [categoryScopeMode, setCategoryScopeMode] = useState<'all' | 'category'>('all');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [selectedCondition, setSelectedCondition] = useState<'All' | ProductCondition>('All');
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');
  const [showSold, setShowSold] = useState(true);
  const [showEmptyCategories, setShowEmptyCategories] = useState(false);
  const [browseMode, setBrowseMode] = useState<BrowseMode>(() => {
    try {
      return localStorage.getItem('8420_products_browse_mode') === 'continuous'
        ? 'continuous'
        : 'paged';
    } catch {
      return 'paged';
    }
  });
  const [currentPage, setCurrentPage] = useState(1);
  const listingsSectionRef = useRef<HTMLDivElement | null>(null);
  const catDropdownRef = useRef<HTMLDivElement | null>(null);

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

  const myListingsCount = currentUserUid
    ? products.filter((p) => p.sellerUid === currentUserUid).length
    : 0;

  const allProductCategories = useMemo(
    () => mergeCategoryLists(PRODUCT_CATEGORIES, products.map((p) => p.category)),
    [products]
  );

  const categoriesWithItems = useMemo(
    () => allProductCategories.filter((cat) => products.some((p) => p.category === cat)),
    [allProductCategories, products]
  );

  const displayedCategoryList = showEmptyCategories ? allProductCategories : categoriesWithItems;

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!showSold && p.status === 'sold') return false;
      if (selectedCategories.length > 0) {
        const matchesMyListings =
          selectedCategories.includes('My Listings') &&
          Boolean(currentUserUid) &&
          p.sellerUid === currentUserUid;
        const matchesCategory = selectedCategories.includes(p.category);
        if (!matchesMyListings && !matchesCategory) return false;
      }
      if (selectedCondition !== 'All' && p.condition !== selectedCondition) {
        return false;
      }
      if (q) {
        const hay =
          `${p.title} ${p.description} ${p.area} ${p.category} ${p.sellerName} ${p.condition}`.toLowerCase();
        if (!hay.includes(q)) return false;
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
    products,
    searchText,
    selectedCategories,
    selectedCondition,
    sortBy,
    showSold,
    currentUserUid,
    sellerReviews,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, selectedCategories, selectedCondition, sortBy, showSold]);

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
      setCategoryScopeMode('all');
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) => {
      const next = prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat];
      setCategoryScopeMode(next.length > 0 ? 'category' : 'all');
      return next;
    });
  };

  const hasActiveFilters =
    Boolean(searchText) ||
    categoryScopeMode !== 'all' ||
    selectedCategories.length > 0 ||
    selectedCondition !== 'All' ||
    sortBy !== 'newest' ||
    !showSold;

  const activeSwipeScope =
    selectedCategories.length === 1 && selectedCategories[0] !== 'My Listings'
      ? selectedCategories[0]
      : 'All';

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Clean Buy & Sell Intro Banner */}
      <section className="bg-white rounded-2xl md:rounded-3xl border border-[#E5E3DC] p-4 sm:p-6 md:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 md:space-y-1.5 max-w-2xl">
          <p className="text-xs md:text-sm font-semibold text-[#1B5E3F]">
            Postmasburg (8420) Buy &amp; Sell
          </p>
          <h1 className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-[#181A1B] leading-tight">
            Browse local items in 8420
          </h1>
          <p className="hidden sm:block text-sm md:text-base text-[#42464A] leading-relaxed">
            Pick a category to swipe right through electronics, furniture, appliances, or tools — or
            post your own item for free in seconds.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSellModal}
          className="min-h-[44px] md:min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Sell an Item (Free)</span>
        </button>
      </section>

      {/* Search + Clean Dropdown Filter & Sort Controls */}
      <section className="space-y-3">
        <div className="bg-white rounded-xl md:rounded-2xl border border-[#D4D0C5] px-3 md:px-3.5 flex items-center gap-2 focus-within:border-[#1B5E3F]">
          <Search className="w-4 h-4 md:w-[19px] md:h-[19px] text-[#5E6266] shrink-0" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search items for sale (e.g. dining table, inverter, braai, fridge)"
            aria-label="Search local products for sale"
            className="w-full min-h-[38px] md:min-h-[46px] text-sm md:text-base text-[#181A1B] placeholder:text-[#7A7E82] focus:outline-none bg-transparent"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#5E6266] hover:text-[#181A1B] cursor-pointer"
              aria-label="Clear item search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter & Sort Dropdown Bar */}
        <div className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] p-3 md:p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-end gap-2.5 md:gap-3">
            <div className="lg:min-w-[135px]">
              <label
                htmlFor="prod-scope-select"
                className="block text-[11px] font-semibold text-[#5E6266] mb-1"
              >
                Show
              </label>
              <select
                id="prod-scope-select"
                value={categoryScopeMode}
                onChange={(e) => {
                  const mode = e.target.value as 'all' | 'category';
                  setCategoryScopeMode(mode);
                  if (mode === 'all') {
                    setSelectedCategories([]);
                    setCatMenuOpen(false);
                  } else {
                    setCatMenuOpen(true);
                  }
                }}
                className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs md:text-sm font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
              >
                <option value="all">All ({products.length})</option>
                <option value="category">Categories</option>
              </select>
            </div>

            {categoryScopeMode === 'category' && (
              <div className="relative lg:min-w-[220px]" ref={catDropdownRef}>
                <span className="block text-[11px] font-semibold text-[#1B5E3F] mb-1">
                  Choose categories
                </span>
                <button
                  type="button"
                  id="prod-cat-select"
                  onClick={() => setCatMenuOpen((prev) => !prev)}
                  className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0]/40 text-xs md:text-sm font-medium text-[#181A1B] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">
                    {selectedCategories.length === 0
                      ? 'All categories'
                      : selectedCategories.length === 1
                      ? selectedCategories[0]
                      : `${selectedCategories.length} categories selected`}
                  </span>
                  <ChevronDown size={15} className="shrink-0 text-[#1B5E3F]" />
                </button>

                {catMenuOpen && (
                  <div className="absolute left-0 right-0 sm:right-auto sm:w-72 mt-1.5 z-30 bg-white rounded-xl border border-[#D4D0C5] shadow-xl p-2 space-y-1 max-h-64 overflow-y-auto">
                    <div className="flex items-center justify-between px-2 py-1 border-b border-[#F0EEE8] text-[11px]">
                      <span className="font-semibold text-[#5E6266]">
                        Pick 1 or more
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

                    {currentUserUid && (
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

                    {allProductCategories.map((cat) => {
                      const count = products.filter((p) => p.category === cat).length;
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
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="lg:min-w-[145px]">
              <label
                htmlFor="prod-condition-select"
                className="block text-[11px] font-semibold text-[#5E6266] mb-1"
              >
                Condition
              </label>
              <select
                id="prod-condition-select"
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value as 'All' | ProductCondition)}
                className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs md:text-sm text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
              >
                {PRODUCT_CONDITION_FILTERS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond === 'All' ? 'All conditions' : cond}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1 lg:min-w-[215px]">
              <label
                htmlFor="prod-sort-select"
                className="block text-[11px] font-semibold text-[#5E6266] mb-1"
              >
                Sort by
              </label>
              <select
                id="prod-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ProductSortOption)}
                className="w-full min-h-[38px] md:min-h-[42px] px-2.5 md:px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs md:text-sm font-medium text-[#181A1B] focus:outline-none focus:border-[#1B5E3F]"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="alpha_asc">Alphabetical (A to Z)</option>
                <option value="alpha_desc">Opposite alphabetical (Z to A)</option>
                <option value="price_asc">Price: Low to High (Cheapest)</option>
                <option value="price_desc">Price: High to Low (Expensive)</option>
                <option value="rating_desc">Seller rating: High to Low</option>
                <option value="rating_asc">Seller rating: Low to High</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="w-full sm:w-auto min-h-[38px] md:min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white inline-flex items-center justify-center gap-2 text-xs md:text-sm font-medium text-[#42464A] cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showSold}
                  onChange={(e) => setShowSold(e.target.checked)}
                  className="w-3.5 h-3.5 md:w-4 md:h-4 accent-[#1B5E3F]"
                />
                <span>Show sold</span>
              </label>
            </div>

            {hasActiveFilters && (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setSearchText('');
                    setCategoryScopeMode('all');
                    setSelectedCategories([]);
                    setCatMenuOpen(false);
                    setSelectedCondition('All');
                    setSortBy('newest');
                    setShowSold(true);
                  }}
                  className="w-full sm:w-auto min-h-[38px] md:min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-xs font-semibold text-[#42464A] cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Category List for Multi-Select Browsing & Swiping */}
        <div className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] p-3 md:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181A1B]">
              <Layers size={14} className="text-[#1B5E3F]" />
              <span>
                Category list{' '}
                {selectedCategories.length > 0
                  ? `(${selectedCategories.length} selected — tap to add or remove)`
                  : '(tap one or more categories to filter & swipe)'}
              </span>
            </span>
            {allProductCategories.length > categoriesWithItems.length && (
              <button
                type="button"
                onClick={() => setShowEmptyCategories((prev) => !prev)}
                className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer shrink-0"
              >
                {showEmptyCategories
                  ? 'Show active only'
                  : `All categories (${allProductCategories.length})`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
            <button
              type="button"
              onClick={() => handleToggleCategoryFromList('All')}
              className={`min-h-[34px] md:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                selectedCategories.length === 0
                  ? 'bg-[#181A1B] text-white border-[#181A1B]'
                  : 'bg-[#FAF9F6] text-[#42464A] border-[#E5E3DC] hover:border-[#181A1B]'
              }`}
            >
              All ({products.length})
            </button>

            {currentUserUid && (
              <button
                type="button"
                onClick={() => handleToggleCategoryFromList('My Listings')}
                className={`min-h-[34px] md:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  selectedCategories.includes('My Listings')
                    ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                    : 'bg-[#EEF5F0] text-[#1B5E3F] border-[#C6DFCD]'
                }`}
              >
                {selectedCategories.includes('My Listings') && <Check size={13} />}
                <span>My Listings ({myListingsCount})</span>
              </button>
            )}

            {displayedCategoryList.map((cat) => {
              const count = products.filter((p) => p.category === cat).length;
              const active = selectedCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleToggleCategoryFromList(cat)}
                  className={`min-h-[34px] md:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                      : count === 0
                      ? 'bg-white text-[#8D9297] border-[#ECEAE3] hover:border-[#D4D0C5]'
                      : 'bg-white text-[#181A1B] border-[#E5E3DC] hover:border-[#1B5E3F]'
                  }`}
                >
                  {active && <Check size={13} />}
                  <span>
                    {cat} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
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
                setCategoryScopeMode('all');
                setSelectedCategories([]);
                setCatMenuOpen(false);
                setSelectedCondition('All');
                setSortBy('newest');
                setShowSold(true);
              }}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer"
            >
              Show all items
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 md:space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5">
            {visibleProducts.map((prod) => {
              const stats = getSellerRatingStats(prod.sellerUid, sellerReviews);
              return (
                <ProductCard
                  key={prod.id}
                  product={prod}
                  avgRating={stats.avgRating}
                  reviewCount={stats.reviewCount}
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
