import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, MapPin, Plus, Search, X } from 'lucide-react';
import { MarketplaceProduct } from '../types';
import { mergeCategoryLists, PRODUCT_CATEGORIES } from '../data/seedData';
import {
  BrowseMode,
  BrowseModeToggle,
  LISTINGS_PER_PAGE,
  PaginationBar,
} from './PaginationControls';

export function formatZarPrice(priceZar: number): string {
  if (priceZar <= 0) return 'Free';
  return `R${Math.round(priceZar).toLocaleString('en-ZA')}`;
}

interface ProductCardProps {
  product: MarketplaceProduct;
  onSelect: (product: MarketplaceProduct) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const firstPhoto = !imgFailed ? product.photos[0] : '';
  const isSold = product.status === 'sold';

  return (
    <article className="bg-white rounded-xl md:rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C9C5B9]">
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
              <span className="text-[10px] md:text-xs text-[#5E6266] truncate">{product.category}</span>
            </div>

            <h3 className="font-display font-semibold text-xs sm:text-sm md:text-base text-[#181A1B] mt-0.5 md:mt-1 line-clamp-1">
              {product.title}
            </h3>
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
  currentUserUid: string | null;
  onSelectProduct: (product: MarketplaceProduct) => void;
  onOpenSellModal: () => void;
}

export const ProductsMarketplace: React.FC<ProductsMarketplaceProps> = ({
  products,
  currentUserUid,
  onSelectProduct,
  onOpenSellModal,
}) => {
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showSold, setShowSold] = useState(true);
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

  const availableCount = products.filter((p) => p.status === 'available').length;
  const myListingsCount = currentUserUid
    ? products.filter((p) => p.sellerUid === currentUserUid).length
    : 0;

  const allProductCategories = useMemo(
    () => mergeCategoryLists(PRODUCT_CATEGORIES, products.map((p) => p.category)),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!showSold && p.status === 'sold') return false;
        if (selectedCategory === 'My Listings') {
          if (!currentUserUid || p.sellerUid !== currentUserUid) return false;
        } else if (selectedCategory !== 'All' && p.category !== selectedCategory) {
          return false;
        }
        if (q) {
          const hay = `${p.title} ${p.description} ${p.area} ${p.category} ${p.sellerName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [products, searchText, selectedCategory, showSold, currentUserUid]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, selectedCategory, showSold]);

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

  return (
    <div className="space-y-4 md:space-y-7">
      {/* Top Buy & Sell Banner */}
      <section className="bg-white rounded-2xl md:rounded-3xl border border-[#E5E3DC] p-4 sm:p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-3 md:gap-6">
        <div className="space-y-1 md:space-y-2 max-w-2xl">
          <p className="text-xs md:text-sm font-semibold text-[#1B5E3F]">
            Postmasburg (8420) Buy &amp; Sell · {availableCount} available
          </p>
          <h1 className="font-display text-xl sm:text-3xl md:text-4xl font-bold text-[#181A1B] leading-tight">
            Buy &amp; sell locally for free
          </h1>
          <p className="hidden sm:block text-sm md:text-base text-[#42464A] leading-relaxed">
            Sell furniture, appliances, tools, solar backup gear, or give away items to neighbours
            in 8420. Always free to post — no fees, no commission.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSellModal}
          className="min-h-[40px] md:min-h-[52px] px-4 md:px-6 py-2 md:py-3.5 rounded-xl md:rounded-2xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm md:text-base inline-flex items-center justify-center gap-1.5 md:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm self-start lg:self-auto"
        >
          <Plus className="w-4 h-4 md:w-5 md:h-5" />
          <span>Sell an Item for Free</span>
        </button>
      </section>

      {/* Search & Filter Row */}
      <section className="space-y-2.5 md:space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 md:gap-3 items-stretch sm:items-center">
          <div className="flex-1 bg-white rounded-xl md:rounded-2xl border border-[#D4D0C5] px-3 md:px-3.5 flex items-center gap-2 focus-within:border-[#1B5E3F]">
            <Search className="w-4 h-4 md:w-[19px] md:h-[19px] text-[#5E6266] shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search items for sale (e.g. dining table, braai, fridge)"
              aria-label="Search local products for sale"
              className="w-full min-h-[38px] md:min-h-[48px] text-sm md:text-base text-[#181A1B] placeholder:text-[#7A7E82] focus:outline-none bg-transparent"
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

          <div className="grid grid-cols-2 sm:flex gap-2 md:gap-3">
            <select
              aria-label="Filter items by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[38px] md:min-h-[48px] px-2.5 md:px-3.5 rounded-xl md:rounded-2xl bg-white border border-[#E5E3DC] text-xs md:text-sm font-medium text-[#181A1B]"
            >
              <option value="All">All ({products.length})</option>
              {currentUserUid && (
                <option value="My Listings">My Listings ({myListingsCount})</option>
              )}
              {allProductCategories.map((cat) => {
                const count = products.filter((p) => p.category === cat).length;
                return (
                  <option key={cat} value={cat}>
                    {cat} ({count})
                  </option>
                );
              })}
            </select>

            <label className="min-h-[38px] md:min-h-[48px] px-3 md:px-4 rounded-xl md:rounded-2xl bg-white border border-[#E5E3DC] inline-flex items-center justify-center gap-2 text-xs md:text-sm font-medium text-[#42464A] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showSold}
                onChange={(e) => setShowSold(e.target.checked)}
                className="w-3.5 h-3.5 md:w-4 md:h-4 accent-[#1B5E3F]"
              />
              <span>Show sold</span>
            </label>
          </div>
        </div>

      </section>

      {/* Listings Display Controls */}
      <div
        ref={listingsSectionRef}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 scroll-mt-4"
      >
        <p className="text-sm font-medium text-[#5E6266] tabular-nums">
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
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 sm:p-10 text-center space-y-4">
          <p className="font-display text-xl font-bold text-[#181A1B]">
            No matching items found right now
          </p>
          <p className="text-sm text-[#5E6266] max-w-md mx-auto">
            {selectedCategory === 'My Listings'
              ? 'You have not posted any items yet. Posting an item to your Postmasburg neighbours takes one minute and is completely free.'
              : 'Try clearing your search filter, or be the first to post an item in this category.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {(searchText || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchText('');
                  setSelectedCategory('All');
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
              >
                Show all items
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSellModal}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={17} />
              <span>Post an item for free</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 md:space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5">
            {visibleProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} onSelect={onSelectProduct} />
            ))}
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
