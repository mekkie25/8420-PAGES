import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { MarketplaceProduct } from '../types';
import { formatZarPrice } from './ProductsMarketplace';

interface ProductDetailModalProps {
  product: MarketplaceProduct;
  canManage: boolean;
  onClose: () => void;
  onToggleSold: (product: MarketplaceProduct) => Promise<void>;
  onDelete: (product: MarketplaceProduct) => Promise<void>;
}

function buildWhatsAppHref(rawPhone: string, title: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 9) return null;
  const intl = digits.startsWith('0') ? `27${digits.slice(1)}` : digits;
  const text = encodeURIComponent(
    `Hi, I saw your "${title}" on 8420 Pages Postmasburg. Is it still available?`
  );
  return `https://wa.me/${intl}?text=${text}`;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  canManage,
  onClose,
  onToggleSold,
  onDelete,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const activePhoto = !imgFailed ? product.photos[selectedIdx] || product.photos[0] : '';
  const isSold = product.status === 'sold';
  const waHref = buildWhatsAppHref(product.sellerPhone, product.title);
  const telDigits = product.sellerPhone.replace(/[^+\d]/g, '');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5E3DC] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E3DC] px-5 py-3.5 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-[#5E6266]">
            {product.category} · Posted {product.createdAt}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
            aria-label="Close item details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Photo Gallery */}
          <div className="space-y-3">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#EFECE6] relative border border-[#E5E3DC]">
              {activePhoto ? (
                <img
                  src={activePhoto}
                  alt={product.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#6B7075]">
                  <Camera size={32} />
                  <span className="text-sm font-medium">No photo provided</span>
                </div>
              )}

              {isSold && (
                <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-[#181A1B]/90 text-white text-xs font-bold">
                  SOLD
                </div>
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
                    <img src={src} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Item Details & Contact Seller */}
          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-display text-3xl font-bold tabular-nums ${
                      product.priceZar <= 0 ? 'text-[#1B5E3F]' : 'text-[#181A1B]'
                    }`}
                  >
                    {formatZarPrice(product.priceZar)}
                  </span>
                  {isSold && (
                    <span className="text-sm font-bold text-[#B91C1C]">· Marked as Sold</span>
                  )}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#181A1B] mt-1 leading-snug">
                  {product.title}
                </h2>
              </div>

              <div className="space-y-1.5 text-sm text-[#42464A] pt-3 border-t border-[#F0EEE8]">
                <p className="flex items-center gap-2">
                  <MapPin size={16} className="text-[#1B5E3F] shrink-0" />
                  <span>
                    <strong>Area:</strong> {product.area}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-[#1B5E3F] shrink-0" />
                  <span>
                    <strong>Condition:</strong> {product.condition}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <User size={16} className="text-[#1B5E3F] shrink-0" />
                  <span>
                    <strong>Seller:</strong> {product.sellerName}
                  </span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm text-[#2D3134] leading-relaxed">
                {product.description}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#F0EEE8]">
              {!isSold && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {telDigits && (
                    <a
                      href={`tel:${telDigits}`}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Phone size={17} />
                      <span>Call {product.sellerPhone}</span>
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle size={17} />
                      <span>WhatsApp Seller</span>
                    </a>
                  )}
                </div>
              )}

              <p className="text-xs text-[#6B7075]">
                Meet in a safe public spot or inspect the item in person before paying.
              </p>

              {canManage && (
                <div className="pt-3 border-t border-[#E5E3DC] flex flex-wrap items-center gap-2">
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
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSold ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
                    <span>{isSold ? 'Mark as Available Again' : 'Mark as Sold'}</span>
                  </button>

                  {!confirmRemove ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmRemove(true)}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                    >
                      {busy ? 'Removing...' : 'Confirm Remove'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
