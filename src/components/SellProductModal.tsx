import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, LogIn, Trash2, X } from 'lucide-react';
import { CustomerAccount, ProductCondition } from '../types';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { compressImageFile } from '../utils/imageCompress';
import { checkProhibitedContent } from '../utils/contentModeration';

interface SellProductModalProps {
  customer: CustomerAccount;
  isSignedIn: boolean;
  onClose: () => void;
  onSubmitProduct: (payload: {
    sellerName: string;
    sellerPhone: string;
    sellerEmail?: string;
    title: string;
    priceZar: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
    contactStartTime?: string;
    contactEndTime?: string;
    allowInAppChat?: boolean;
    allowCall?: boolean;
    allowWhatsApp?: boolean;
    allowEmail?: boolean;
  }) => Promise<void>;
}

const CONDITIONS: ProductCondition[] = ['New', 'Like New', 'Good Used', 'Fair'];

const POSTMASBURG_AREAS = [
  'Postmasburg Town Centre',
  'Newton',
  'Postdene',
  'Boichoko',
  'Beeshoek',
  'Groenwater',
  'Postmasburg Industrial',
  'Other / Plot near 8420',
];

export const SellProductModal: React.FC<SellProductModalProps> = ({
  customer,
  isSignedIn,
  onClose,
  onSubmitProduct,
}) => {
  const [title, setTitle] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [isFree, setIsFree] = useState(false);
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0] || 'Furniture');
  const [customCategory, setCustomCategory] = useState('');
  const [condition, setCondition] = useState<ProductCondition>('Good Used');
  const [area, setArea] = useState(customer.area || 'Postmasburg Town Centre');
  const [sellerName, setSellerName] = useState(
    customer.name && customer.name !== 'Guest Resident' ? customer.name : ''
  );
  const [sellerPhone, setSellerPhone] = useState(customer.phone || '');
  const [sellerEmail, setSellerEmail] = useState(customer.email || '');
  const [restrictContactHours, setRestrictContactHours] = useState(false);
  const [contactStartTime, setContactStartTime] = useState('08:00');
  const [contactEndTime, setContactEndTime] = useState('17:00');
  const [allowInAppChat, setAllowInAppChat] = useState(true);
  const [allowCall, setAllowCall] = useState(true);
  const [allowWhatsApp, setAllowWhatsApp] = useState(true);
  const [allowEmail, setAllowEmail] = useState(Boolean(customer.email));
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const remaining = Math.max(0, 4 - photos.length);
      const picked = Array.from(files).slice(0, remaining);
      const compressedList: string[] = [];
      for (const file of picked) {
        const dataUrl = await compressImageFile(file, 640, 0.65);
        compressedList.push(dataUrl);
      }
      setPhotos((prev) => [...prev, ...compressedList].slice(0, 4));
    } catch {
      setErrorMsg('One of the photos could not be read. Please try a JPG or PNG photo.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (title.trim().length < 2) {
      setErrorMsg('Please enter a short item name (at least 2 letters).');
      return;
    }

    const parsedPrice = isFree ? 0 : Math.max(0, Math.round(Number(priceInput) || 0));
    if (!isFree && priceInput.trim() === '') {
      setErrorMsg('Please enter a price in Rand, or tick "Give away for free".');
      return;
    }

    if ((allowCall || allowWhatsApp) && sellerPhone.trim().length < 7) {
      setErrorMsg('Please enter a cellphone number, or uncheck Call and WhatsApp below.');
      return;
    }

    const finalCategory =
      category === 'Other' && customCategory.trim().length >= 2
        ? customCategory.trim().slice(0, 60)
        : category;

    const mod = checkProhibitedContent([
      { label: 'title', text: title },
      { label: 'category', text: finalCategory },
      { label: 'description', text: description },
      { label: 'sellerName', text: sellerName },
    ]);
    if (!mod.allowed) {
      setErrorMsg(
        mod.reason ||
          'This listing violates 8420 Pages safety rules (drugs, adult/prostitution services, weapons, stolen goods, or scams are not allowed).'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitProduct({
        sellerName: sellerName.trim() || 'Postmasburg Resident',
        sellerPhone: sellerPhone.trim(),
        sellerEmail: sellerEmail.trim(),
        title: title.trim(),
        priceZar: parsedPrice,
        category: finalCategory,
        condition,
        area: area.trim() || 'Postmasburg Town Centre',
        description: description.trim() || `${condition} ${title.trim()} available in ${area}.`,
        photos,
        contactStartTime: restrictContactHours ? contactStartTime : '',
        contactEndTime: restrictContactHours ? contactEndTime : '',
        allowInAppChat,
        allowCall,
        allowWhatsApp,
        allowEmail: allowEmail && Boolean(sellerEmail.trim()),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not post your item. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Post an item for sale for free"
    >
      <div className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5E3DC] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E3DC] px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1B5E3F]">100% Free to Post · No Fees</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Sell an item in Postmasburg
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {/* Photos Upload */}
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-[#181A1B]">
              Photos (up to 4 photos)
            </label>
            <p className="text-xs text-[#5E6266]">
              Clear daylight photos help your item sell faster.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photos.map((src, idx) => (
                <div
                  key={idx}
                  className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E5E3DC] relative bg-[#FAF9F6]"
                >
                  <img
                    src={src}
                    alt={`Item photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1.5 right-1.5 w-8 h-8 rounded-lg bg-[#181A1B]/85 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Remove photo"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              {photos.length < 4 && (
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#C9C5B9] hover:border-[#1B5E3F] bg-[#FAF9F6] flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-[#42464A] p-2 cursor-pointer"
                >
                  <Camera size={22} className="text-[#1B5E3F]" />
                  <span>{compressing ? 'Adding...' : 'Add Photo'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Item Title */}
          <div>
            <label htmlFor="sell-title" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
              What are you selling?
            </label>
            <input
              id="sell-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solid wood dining table & 6 chairs"
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#D4D0C5] text-base text-[#181A1B]"
            />
          </div>

          {/* Price + Free Checkbox */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="sell-price" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Price (in Rand)
              </label>
              <div className="flex items-center rounded-xl border border-[#D4D0C5] overflow-hidden bg-white">
                <span className="px-3.5 text-base font-bold text-[#5E6266] bg-[#FAF9F6] min-h-[48px] flex items-center border-r border-[#E5E3DC]">
                  R
                </span>
                <input
                  id="sell-price"
                  type="number"
                  min={0}
                  max={10000000}
                  disabled={isFree}
                  value={isFree ? '0' : priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="e.g. 1500"
                  className="w-full min-h-[48px] px-3.5 text-base text-[#181A1B] disabled:bg-[#FAF9F6] tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <label className="min-h-[48px] px-4 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] flex items-center gap-3 text-sm font-semibold text-[#181A1B] cursor-pointer">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
                className="w-5 h-5 accent-[#1B5E3F]"
              />
              <span>Give away for Free (R0)</span>
            </label>
          </div>

          {/* Category & Condition */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sell-cat" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Category
              </label>
              <select
                id="sell-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B]"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {category === 'Other' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  maxLength={60}
                  placeholder="Optional: specify category (e.g. Solar Batteries)"
                  className="mt-2 w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                />
              )}
            </div>

            <div>
              <label htmlFor="sell-cond" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Condition
              </label>
              <select
                id="sell-cond"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ProductCondition)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B]"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Area, Name, Cellphone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="sell-area" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Area in 8420
              </label>
              <select
                id="sell-area"
                value={POSTMASBURG_AREAS.includes(area) ? area : 'Other / Plot near 8420'}
                onChange={(e) => setArea(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
              >
                {POSTMASBURG_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sell-name" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Your name
              </label>
              <input
                id="sell-name"
                type="text"
                maxLength={80}
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                placeholder="e.g. Johan Steyn"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
            </div>

            <div>
              <label htmlFor="sell-phone" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                Cellphone / WhatsApp
              </label>
              <input
                id="sell-phone"
                type="tel"
                required={allowCall || allowWhatsApp}
                maxLength={30}
                value={sellerPhone}
                onChange={(e) => setSellerPhone(e.target.value)}
                placeholder="082 123 4567"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
            </div>
          </div>

          {/* Seller Email & Contact Preferences */}
          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label htmlFor="sell-email" className="block text-sm font-semibold text-[#181A1B] mb-1">
                  Email address (optional)
                </label>
                <input
                  id="sell-email"
                  type="email"
                  maxLength={160}
                  value={sellerEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSellerEmail(val);
                    if (val.trim() && !allowEmail) setAllowEmail(true);
                  }}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                />
              </div>

              <label className="min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white flex items-center gap-2.5 text-sm font-medium text-[#181A1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={restrictContactHours}
                  onChange={(e) => setRestrictContactHours(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5E3F]"
                />
                <span>Only answer Calls &amp; WhatsApp between set hours</span>
              </label>
            </div>

            {restrictContactHours && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="sell-start-time" className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available from
                  </label>
                  <input
                    id="sell-start-time"
                    type="time"
                    value={contactStartTime}
                    onChange={(e) => setContactStartTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sell-end-time" className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available until
                  </label>
                  <input
                    id="sell-end-time"
                    type="time"
                    value={contactEndTime}
                    onChange={(e) => setContactEndTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1 border-t border-[#ECEAE3]">
              <p className="text-xs font-semibold text-[#181A1B]">
                How buyers can contact you
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowInAppChat}
                    onChange={(e) => setAllowInAppChat(e.target.checked)}
                    className="accent-[#1B5E3F]"
                  />
                  <span>In-App Chat</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowCall}
                    onChange={(e) => setAllowCall(e.target.checked)}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Phone Call</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowWhatsApp}
                    onChange={(e) => setAllowWhatsApp(e.target.checked)}
                    className="accent-[#1B5E3F]"
                  />
                  <span>WhatsApp</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowEmail}
                    onChange={(e) => setAllowEmail(e.target.checked)}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Email</span>
                </label>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="sell-desc" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
              More details (optional)
            </label>
            <textarea
              id="sell-desc"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Size, age, any small scratches, pickup or delivery info..."
              className="w-full px-4 py-3 rounded-xl border border-[#D4D0C5] text-base text-[#181A1B]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs text-[#42464A] space-y-1">
            <p className="font-semibold text-[#181A1B]">
              Restriction Mode &amp; Marketplace Disclaimer
            </p>
            <p>
              Illegal drugs, prostitution/adult services, weapons, explosives, stolen goods, and
              scams are strictly blocked. 8420 Pages is a noticeboard only and is not responsible
              for any transaction between buyers and sellers.
            </p>
          </div>

          <div className="pt-2 border-t border-[#F0EEE8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#5E6266]">
              {isSignedIn
                ? 'Your listing goes live immediately in Buy & Sell.'
                : 'Quick Google sign-in keeps your listing safe so only you can edit or mark it Sold.'}
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || compressing}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {isSignedIn ? <CheckCircle2 size={18} /> : <LogIn size={18} />}
                <span>
                  {submitting
                    ? 'Posting...'
                    : isSignedIn
                    ? 'Post Item for Free'
                    : 'Sign in & Post for Free'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
