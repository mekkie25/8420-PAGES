import React, { useMemo, useState } from 'react';
import { Camera, MapPin, Plus, Search, Tag, X } from 'lucide-react';
import { MarketplaceProduct } from '../types';
import { PRODUCT_CATEGORIES } from '../data/seedData';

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
    <article className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C9C5B9]">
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
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#6B7075]">
              <Camera size={28} />
              <span className="text-xs font-medium">No photo added</span>
            </div>
          )}

          {isSold && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#181A1B]/90 text-white text-xs font-bold tracking-wide">
              SOLD
            </div>
          )}

          {product.photos.length > 1 && (
            <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-[#181A1B]/75 text-white text-[11px] font-medium tabular-nums">
              {product.photos.length} photos
            </div>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-2">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`font-display text-xl font-bold tabular-nums ${
                  product.priceZar <= 0 ? 'text-[#1B5E3F]' : 'text-[#181A1B]'
                }`}
              >
                {formatZarPrice(product.priceZar)}
              </span>
              <span className="text-xs text-[#5E6266] whitespace-nowrap">{product.category}</span>
            </div>

            <h3 className="font-display font-semibold text-base text-[#181A1B] mt-1 line-clamp-1">
              {product.title}
            </h3>
          </div>

          <p className="text-xs text-[#5E6266] truncate pt-2 border-t border-[#F0EEE8] flex items-center gap-1.5">
            <MapPin size={13} className="shrink-0 text-[#7A7E82]" />
            <span className="truncate">
              {product.area} · {product.condition} · {product.createdAt}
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

  const availableCount = products.filter((p) => p.status === 'available').length;
  const myListingsCount = currentUserUid
    ? products.filter((p) => p.sellerUid === currentUserUid).length
    : 0;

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

  return (
    <div className="space-y-7">
      {/* Top Buy & Sell Banner */}
      <section className="bg-white rounded-3xl border border-[#E5E3DC] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-sm font-semibold text-[#1B5E3F]">
            Postmasburg (8420) Buy &amp; Sell · {availableCount} items available right now
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#181A1B] leading-tight">
            Buy &amp; sell goods in Postmasburg for free
          </h1>
          <p className="text-base text-[#42464A] leading-relaxed">
            Sell furniture, appliances, tools, solar backup gear, or give away items to neighbours
            in 8420. Always free to post — no fees, no commission.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSellModal}
          className="min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
        >
          <Plus size={20} />
          <span>Sell an Item for Free</span>
        </button>
      </section>

      {/* Search & Filter Row */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="flex-1 bg-white rounded-2xl border border-[#D4D0C5] px-3.5 flex items-center gap-2.5 focus-within:border-[#1B5E3F]">
            <Search size={19} className="text-[#5E6266] shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search items for sale (e.g. dining table, braai, fridge, Newton)"
              aria-label="Search local products for sale"
              className="w-full min-h-[48px] text-base text-[#181A1B] placeholder:text-[#7A7E82] focus:outline-none bg-transparent"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#5E6266] hover:text-[#181A1B] cursor-pointer"
                aria-label="Clear item search"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <label className="min-h-[48px] px-4 rounded-2xl bg-white border border-[#E5E3DC] inline-flex items-center gap-2.5 text-sm font-medium text-[#42464A] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={showSold}
              onChange={(e) => setShowSold(e.target.checked)}
              className="w-4 h-4 accent-[#1B5E3F]"
            />
            <span>Show sold items</span>
          </label>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#181A1B] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
            }`}
          >
            All Items ({products.length})
          </button>

          {currentUserUid && (
            <button
              type="button"
              onClick={() => setSelectedCategory('My Listings')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'My Listings'
                  ? 'bg-[#1B5E3F] text-white'
                  : 'bg-[#EEF5F0] border border-[#C6DFCD] text-[#1B5E3F]'
              }`}
            >
              My Listings ({myListingsCount})
            </button>
          )}

          {PRODUCT_CATEGORIES.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B5E3F] text-white'
                    : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
                }`}
              >
                <Tag size={14} />
                <span>
                  {cat} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((prod) => (
            <ProductCard key={prod.id} product={prod} onSelect={onSelectProduct} />
          ))}
        </div>
      )}
    </div>
  );
};
