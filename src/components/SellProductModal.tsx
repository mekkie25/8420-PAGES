import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CustomerAccount, MarketplaceProduct, ProductCondition } from '../types';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { compressImageFile } from '../utils/imageCompress';
import { checkProhibitedContent } from '../utils/contentModeration';
import { formatZarPrice, ProductCard } from './ProductsMarketplace';
import { ImageCropModal } from './ImageCropModal';
import { ContactInstructionsEditor } from './ContactInstructionsEditor';

export interface SellProductPayload {
  sellerName: string;
  sellerPhone: string;
  sellerWhatsApp?: string;
  sellerEmail?: string;
  title: string;
  priceZar: number;
  previousPriceZar?: number;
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
  contactInstructions?: string;
}

interface SellProductModalProps {
  customer: CustomerAccount;
  isSignedIn: boolean;
  editingProduct?: MarketplaceProduct | null;
  onClose: () => void;
  onSubmitProduct: (payload: SellProductPayload) => Promise<void>;
  onUpdateProduct?: (productId: string, payload: SellProductPayload) => Promise<void>;
}

const PRESET_CONDITIONS: ProductCondition[] = [
  'New',
  'Like New',
  'Good Used',
  'Fair',
  'Old / Worn',
  'For Parts / Damaged',
];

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

const PRESET_AREAS = POSTMASBURG_AREAS.filter((a) => a !== 'Other / Plot near 8420');

export const SellProductModal: React.FC<SellProductModalProps> = ({
  customer,
  isSignedIn,
  editingProduct = null,
  onClose,
  onSubmitProduct,
  onUpdateProduct,
}) => {
  const isEditing = Boolean(editingProduct);
  const initialCatIsStandard = editingProduct
    ? PRODUCT_CATEGORIES.includes(editingProduct.category)
    : true;

  const initialCondIsPreset = editingProduct
    ? PRESET_CONDITIONS.includes(editingProduct.condition)
    : true;
  const initialAreaIsPreset = editingProduct
    ? PRESET_AREAS.includes(editingProduct.area)
    : customer.area
    ? PRESET_AREAS.includes(customer.area)
    : true;

  const [title, setTitle] = useState(editingProduct?.title || '');
  const [priceInput, setPriceInput] = useState(
    editingProduct ? String(editingProduct.priceZar) : ''
  );
  const [isFree, setIsFree] = useState(
    editingProduct ? editingProduct.priceZar <= 0 : false
  );
  const [showPreviousPrice, setShowPreviousPrice] = useState(
    Boolean(editingProduct?.previousPriceZar && editingProduct.previousPriceZar > 0)
  );
  const [category, setCategory] = useState(
    editingProduct
      ? initialCatIsStandard
        ? editingProduct.category
        : 'Other'
      : PRODUCT_CATEGORIES[0] || 'Furniture'
  );
  const [customCategory, setCustomCategory] = useState(
    editingProduct && !initialCatIsStandard ? editingProduct.category : ''
  );
  const [conditionChoice, setConditionChoice] = useState<string>(
    editingProduct
      ? initialCondIsPreset
        ? editingProduct.condition
        : 'Custom'
      : 'Good Used'
  );
  const [customCondition, setCustomCondition] = useState(
    editingProduct && !initialCondIsPreset ? editingProduct.condition : ''
  );
  const [areaChoice, setAreaChoice] = useState<string>(
    editingProduct
      ? initialAreaIsPreset
        ? editingProduct.area
        : 'Other / Plot near 8420'
      : customer.area && PRESET_AREAS.includes(customer.area)
      ? customer.area
      : customer.area
      ? 'Other / Plot near 8420'
      : 'Postmasburg Town Centre'
  );
  const [customArea, setCustomArea] = useState<string>(
    editingProduct && !initialAreaIsPreset
      ? editingProduct.area === 'Other / Plot near 8420'
        ? ''
        : editingProduct.area
      : customer.area &&
        !PRESET_AREAS.includes(customer.area) &&
        customer.area !== 'Other / Plot near 8420'
      ? customer.area
      : ''
  );
  const [sellerName, setSellerName] = useState(
    editingProduct?.sellerName ||
      (customer.name && customer.name !== 'Guest Resident' ? customer.name : '')
  );
  const [sellerPhone, setSellerPhone] = useState(
    editingProduct ? editingProduct.sellerPhone : customer.phone || ''
  );
  const [sellerWhatsApp, setSellerWhatsApp] = useState(
    editingProduct
      ? editingProduct.sellerWhatsApp || editingProduct.sellerPhone || ''
      : customer.phone || ''
  );
  const [whatsAppCustomEdited, setWhatsAppCustomEdited] = useState(
    Boolean(
      editingProduct?.sellerWhatsApp &&
        editingProduct.sellerWhatsApp.trim() !== (editingProduct.sellerPhone || '').trim()
    )
  );
  const [sellerEmail, setSellerEmail] = useState(
    editingProduct ? editingProduct.sellerEmail || '' : customer.email || ''
  );
  const [restrictContactHours, setRestrictContactHours] = useState(
    Boolean(editingProduct?.contactStartTime && editingProduct?.contactEndTime)
  );
  const [contactStartTime, setContactStartTime] = useState(
    editingProduct?.contactStartTime || '08:00'
  );
  const [contactEndTime, setContactEndTime] = useState(
    editingProduct?.contactEndTime || '17:00'
  );
  const [allowInAppChat, setAllowInAppChat] = useState(
    editingProduct ? editingProduct.allowInAppChat !== false : true
  );
  const [allowCall, setAllowCall] = useState(
    editingProduct ? editingProduct.allowCall !== false : Boolean(customer.phone)
  );
  const [allowWhatsApp, setAllowWhatsApp] = useState(
    editingProduct ? editingProduct.allowWhatsApp !== false : Boolean(customer.phone)
  );
  const [allowEmail, setAllowEmail] = useState(
    editingProduct
      ? editingProduct.allowEmail !== false && Boolean(editingProduct.sellerEmail)
      : Boolean(customer.email)
  );
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [contactInstructions, setContactInstructions] = useState(
    editingProduct?.contactInstructions || ''
  );
  const [photos, setPhotos] = useState<string[]>(editingProduct?.photos || []);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cropJob, setCropJob] = useState<{ src: string; targetIndex: number | null } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const remaining = Math.max(0, 4 - photos.length);
    const picked = Array.from(files).slice(0, remaining);
    if (picked.length === 0) return;

    if (picked.length === 1) {
      setCompressing(true);
      try {
        const rawUrl = await readFileAsDataUrl(picked[0]);
        setCropJob({ src: rawUrl, targetIndex: null });
      } catch {
        setErrorMsg('That photo could not be read. Please try a JPG or PNG photo.');
      } finally {
        setCompressing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
      return;
    }

    setCompressing(true);
    try {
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

  const resolvedCondition: ProductCondition =
    conditionChoice === 'Custom'
      ? customCondition.trim().slice(0, 40)
      : (conditionChoice as ProductCondition);

  const resolvedArea: string =
    areaChoice === 'Other / Plot near 8420'
      ? customArea.trim().slice(0, 80)
      : areaChoice;

  const parsedCurrentPrice = isFree ? 0 : Math.max(0, Math.round(Number(priceInput) || 0));
  const candidatePreviousPrice =
    isEditing && editingProduct
      ? parsedCurrentPrice !== editingProduct.priceZar
        ? editingProduct.priceZar
        : editingProduct.previousPriceZar || 0
      : 0;
  const canShowPriceChangeOption =
    isEditing && candidatePreviousPrice > 0 && candidatePreviousPrice !== parsedCurrentPrice;

  const buildAndValidatePayload = (): SellProductPayload | null => {
    setErrorMsg('');

    if (title.trim().length < 2) {
      setErrorMsg('Please enter a short item name (at least 2 letters).');
      return null;
    }

    if (!isFree && priceInput.trim() === '') {
      setErrorMsg('Please enter a price in Rand, or tick "Give away for free".');
      return null;
    }

    if (conditionChoice === 'Custom' && customCondition.trim().length < 2) {
      setErrorMsg('Please enter a custom condition description (at least 2 letters).');
      return null;
    }

    if (areaChoice === 'Other / Plot near 8420' && customArea.trim().length < 2) {
      setErrorMsg('Please type your suburb, farm, or plot name under Area.');
      return null;
    }

    if (!allowInAppChat && !allowCall && !allowWhatsApp && !allowEmail) {
      setErrorMsg('Please keep at least one option selected under "How buyers can contact you".');
      return null;
    }

    if (allowCall && sellerPhone.trim().length < 7) {
      setErrorMsg('Please enter a valid phone call number, or untick Phone Call.');
      return null;
    }

    const effectiveWa = (sellerWhatsApp.trim() || sellerPhone.trim()).slice(0, 30);
    if (allowWhatsApp && effectiveWa.replace(/\D/g, '').length < 9) {
      setErrorMsg('Please enter a valid WhatsApp number (at least 9 digits), or untick WhatsApp.');
      return null;
    }

    if (allowEmail && (!sellerEmail.trim().includes('@') || !sellerEmail.trim().includes('.'))) {
      setErrorMsg('Please enter a valid email address, or untick Email.');
      return null;
    }

    const finalCategory =
      category === 'Other' && customCategory.trim().length >= 2
        ? customCategory.trim().slice(0, 60)
        : category;

    const finalCondition = resolvedCondition || 'Good Used';
    const finalArea = resolvedArea || 'Postmasburg Town Centre';

    const mod = checkProhibitedContent([
      { label: 'title', text: title },
      { label: 'category', text: finalCategory },
      { label: 'condition', text: finalCondition },
      { label: 'area', text: finalArea },
      { label: 'description', text: description },
      { label: 'sellerName', text: sellerName },
      { label: 'contactInstructions', text: contactInstructions },
    ]);
    if (!mod.allowed) {
      setErrorMsg(
        mod.reason ||
          'This listing violates 8420 Pages safety rules (drugs, adult/prostitution services, weapons, stolen goods, or scams are not allowed).'
      );
      return null;
    }

    const finalPreviousPriceZar =
      canShowPriceChangeOption && showPreviousPrice ? candidatePreviousPrice : 0;

    return {
      sellerName: sellerName.trim() || 'Postmasburg Resident',
      sellerPhone: allowCall ? sellerPhone.trim() : '',
      sellerWhatsApp: allowWhatsApp ? effectiveWa : '',
      sellerEmail: allowEmail ? sellerEmail.trim() : '',
      title: title.trim(),
      priceZar: parsedCurrentPrice,
      previousPriceZar: finalPreviousPriceZar,
      category: finalCategory,
      condition: finalCondition,
      area: finalArea,
      description:
        description.trim() || `${finalCondition} ${title.trim()} available in ${finalArea}.`,
      photos,
      contactStartTime: restrictContactHours ? contactStartTime : '',
      contactEndTime: restrictContactHours ? contactEndTime : '',
      allowInAppChat,
      allowCall,
      allowWhatsApp,
      allowEmail: allowEmail && Boolean(sellerEmail.trim()),
      contactInstructions: contactInstructions.trim(),
    };
  };

  const handleOpenPreview = () => {
    setErrorMsg('');
    if (title.trim().length < 2) {
      setErrorMsg('Add an item title first so we can generate your live ad preview.');
      return;
    }
    setViewMode('preview');
  };

  const executePublish = async () => {
    const payload = buildAndValidatePayload();
    if (!payload) {
      setViewMode('edit');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingProduct && onUpdateProduct) {
        await onUpdateProduct(editingProduct.id, payload);
      } else {
        await onSubmitProduct(payload);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEditing
          ? 'Could not save your changes. Please try again.'
          : 'Could not post your item. Please try again.'
      );
      setViewMode('edit');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executePublish();
  };

  const previewFinalCategory =
    category === 'Other' && customCategory.trim().length >= 2
      ? customCategory.trim().slice(0, 60)
      : category;
  const previewCondition = resolvedCondition || 'Good Used';
  const previewArea = resolvedArea || 'Postmasburg Town Centre';
  const previewPrice = parsedCurrentPrice;
  const previewPrevPrice =
    canShowPriceChangeOption && showPreviousPrice ? candidatePreviousPrice : undefined;
  const previewEffectiveWa = sellerWhatsApp.trim() || sellerPhone.trim();
  const previewProduct: MarketplaceProduct = {
    id: editingProduct?.id || 'preview-draft',
    sellerUid: editingProduct?.sellerUid || customer.uid || 'preview-seller',
    sellerName: sellerName.trim() || 'Postmasburg Resident',
    sellerPhone: allowCall ? sellerPhone.trim() : '',
    sellerWhatsApp: allowWhatsApp ? previewEffectiveWa : '',
    sellerEmail: allowEmail ? sellerEmail.trim() : '',
    title: title.trim() || 'Your item title',
    priceZar: previewPrice,
    ...(previewPrevPrice ? { previousPriceZar: previewPrevPrice } : {}),
    category: previewFinalCategory,
    condition: previewCondition,
    area: previewArea,
    description:
      description.trim() ||
      `${previewCondition} ${title.trim() || 'item'} available in ${previewArea || 'Postmasburg'}.`,
    photos,
    status: editingProduct?.status || 'available',
    createdAt: editingProduct?.createdAt || new Date().toISOString().slice(0, 10),
    contactStartTime: restrictContactHours ? contactStartTime : '',
    contactEndTime: restrictContactHours ? contactEndTime : '',
    allowInAppChat,
    allowCall,
    allowWhatsApp,
    allowEmail: allowEmail && Boolean(sellerEmail.trim()),
    contactInstructions: contactInstructions.trim(),
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit marketplace ad' : 'Post an item for sale for free'}
    >
      <div className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5E3DC] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E5E3DC] px-4 sm:px-6 py-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1B5E3F]">
                {isEditing ? 'Edit Published Ad · Free Updates' : '100% Free to Post · No Fees'}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#181A1B]">
                {isEditing ? `Edit “${editingProduct?.title}”` : 'Sell an item in Postmasburg'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-[#FAF9F6] p-1 border border-[#E5E3DC]">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'edit'
                  ? 'bg-white text-[#181A1B] shadow-xs border border-[#E5E3DC]'
                  : 'text-[#5E6266] hover:text-[#181A1B]'
              }`}
            >
              <Pencil size={14} />
              <span>Edit Details</span>
            </button>
            <button
              type="button"
              onClick={handleOpenPreview}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'preview'
                  ? 'bg-[#1B5E3F] text-white shadow-xs'
                  : 'text-[#5E6266] hover:text-[#181A1B]'
              }`}
            >
              <Eye size={14} />
              <span>Preview Ad</span>
            </button>
          </div>
        </div>

        {viewMode === 'preview' ? (
          <div className="p-4 sm:p-6 space-y-5 bg-[#FAF9F6]">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
                <AlertTriangle size={17} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-start justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#1B5E3F]">
                <p className="font-semibold">Live Marketplace Preview</p>
                <p className="text-[#2D4A3A] mt-0.5">
                  This is how buyers in Postmasburg will see your advert before you{' '}
                  {isEditing ? 'save changes' : 'publish it'}.
                </p>
              </div>
            </div>

            {/* Grid Card Preview */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                1. How it looks in the Buy &amp; Sell list
              </p>
              <div className="max-w-[280px]">
                <ProductCard product={previewProduct} onSelect={() => {}} />
              </div>
            </div>

            {/* Full Ad Page Preview */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                2. Full Ad Details View
              </p>
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-4">
                {previewProduct.photos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {previewProduct.photos.map((src, idx) => (
                      <div
                        key={idx}
                        className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#FAF9F6]"
                      >
                        <img
                          src={src}
                          alt={`Preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#FAF9F6] border border-dashed border-[#D4D0C5] text-xs text-[#5E6266] flex items-center gap-2">
                    <Camera size={16} />
                    <span>No photos added yet — buyers respond faster to ads with clear photos.</span>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F0EEE8] pb-3">
                  <div>
                    <p className="text-xs font-medium text-[#5E6266]">
                      {previewProduct.category} · {previewProduct.condition}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#181A1B] mt-0.5">
                      {previewProduct.title}
                    </h3>
                    <p className="text-xs text-[#5E6266] mt-1 inline-flex items-center gap-1">
                      <MapPin size={13} className="text-[#1B5E3F]" />
                      <span>
                        {previewProduct.area} · Seller: {previewProduct.sellerName}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    {previewProduct.previousPriceZar && (
                      <p className="text-sm text-[#6B7075] line-through tabular-nums">
                        {formatZarPrice(previewProduct.previousPriceZar)}
                      </p>
                    )}
                    <p className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
                      {formatZarPrice(previewProduct.priceZar)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                    Description
                  </p>
                  <p className="text-sm text-[#2D3134] leading-relaxed whitespace-pre-line">
                    {previewProduct.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F0EEE8] space-y-2">
                  <p className="text-xs font-semibold text-[#181A1B]">
                    Active contact options for buyers
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {allowInAppChat && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] font-medium inline-flex items-center gap-1">
                        <MessageSquare size={12} /> In-App Chat
                      </span>
                    )}
                    {allowCall && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                        <Phone size={12} /> Call ({sellerPhone || 'number needed'})
                      </span>
                    )}
                    {allowWhatsApp && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                        <MessageCircle size={12} /> WhatsApp ({previewEffectiveWa || 'number needed'})
                      </span>
                    )}
                    {allowEmail && sellerEmail.trim() && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                        <Mail size={12} /> Email ({sellerEmail.trim()})
                      </span>
                    )}
                  </div>
                  {restrictContactHours && (
                    <p className="text-xs text-[#5E6266] inline-flex items-center gap-1.5">
                      <Clock size={12} />
                      <span>
                        Contact hours: {contactStartTime} – {contactEndTime}
                      </span>
                    </p>
                  )}
                  {contactInstructions.trim().length > 0 && (
                    <div className="mt-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] text-xs space-y-1">
                      <p className="font-semibold text-[#1B5E3F]">Special contact message</p>
                      <p className="text-[#181A1B] whitespace-pre-line">
                        {contactInstructions.trim()}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm font-semibold text-[#181A1B] inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={16} />
                <span>Back to Edit</span>
              </button>

              <button
                type="button"
                disabled={submitting || compressing}
                onClick={executePublish}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {isSignedIn ? <CheckCircle2 size={18} /> : <LogIn size={18} />}
                <span>
                  {submitting
                    ? isEditing
                      ? 'Saving...'
                      : 'Publishing...'
                    : isEditing
                    ? 'Save Ad Changes'
                    : isSignedIn
                    ? 'Confirm & Publish Ad'
                    : 'Sign in & Publish Ad'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
                <AlertTriangle size={17} className="text-[#DC2626] shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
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
                    className="rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#FAF9F6] flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F2EE]">
                      <img
                        src={src}
                        alt={`Item photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="px-2 py-1.5 bg-white border-t border-[#E5E3DC] flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-medium text-[#5E6266] truncate">
                        Photo {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCropJob({ src, targetIndex: idx })}
                          className="h-7 px-2 rounded-lg bg-[#FAF9F6] hover:border-[#1B5E3F] border border-[#D4D0C5] text-[#181A1B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          aria-label={`Adjust photo ${idx + 1}`}
                          title="Rotate, flip, zoom, or crop"
                        >
                          <SlidersHorizontal size={11} />
                          <span>Adjust</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="w-7 h-7 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center cursor-pointer"
                          aria-label={`Delete photo ${idx + 1}`}
                          title={`Delete photo ${idx + 1}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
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

            {/* Price + Free Checkbox + Optional Price Drop Strikethrough */}
            <div className="space-y-3">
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

              {canShowPriceChangeOption && (
                <label className="p-3.5 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0] flex items-start gap-3 text-xs sm:text-sm text-[#14472F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPreviousPrice}
                    onChange={(e) => setShowPreviousPrice(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#1B5E3F] shrink-0"
                  />
                  <span>
                    <strong className="text-[#181A1B]">Highlight price change publicly:</strong>{' '}
                    Show original price{' '}
                    <span className="line-through font-semibold text-[#5E6266]">
                      {formatZarPrice(candidatePreviousPrice)}
                    </span>{' '}
                    with a strikethrough and{' '}
                    <strong className="text-[#1B5E3F]">{formatZarPrice(parsedCurrentPrice)}</strong>{' '}
                    underneath. (Leave unticked to change the price quietly.)
                  </span>
                </label>
              )}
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
                  value={conditionChoice}
                  onChange={(e) => setConditionChoice(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B]"
                >
                  {PRESET_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                  <option value="Custom">Custom (specify condition)</option>
                </select>
                {conditionChoice === 'Custom' && (
                  <input
                    type="text"
                    value={customCondition}
                    onChange={(e) => setCustomCondition(e.target.value)}
                    maxLength={40}
                    required
                    placeholder="e.g. Needs minor repair, Vintage worn, Refurbished"
                    className="mt-2 w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                  />
                )}
              </div>
            </div>

            {/* Area & Your Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sell-area" className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                  Area in 8420
                </label>
                <select
                  id="sell-area"
                  value={areaChoice}
                  onChange={(e) => setAreaChoice(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                >
                  {POSTMASBURG_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                {areaChoice === 'Other / Plot near 8420' && (
                  <input
                    type="text"
                    value={customArea}
                    onChange={(e) => setCustomArea(e.target.value)}
                    maxLength={80}
                    required
                    placeholder="Type your suburb, farm, or plot name near 8420"
                    className="mt-2 w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                  />
                )}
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
            </div>

            {/* Dynamic Contact Preferences & Channel Inputs */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-4">
              <div className="space-y-2.5">
                <div>
                  <p className="text-sm font-semibold text-[#181A1B]">
                    How buyers can contact you
                  </p>
                  <p className="text-xs text-[#5E6266]">
                    Tick the options you want buyers to use. Details appear only for the options you turn on.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <label
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer font-medium ${
                      allowInAppChat
                        ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                        : 'bg-white border-[#E5E3DC] text-[#181A1B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={allowInAppChat}
                      onChange={(e) => setAllowInAppChat(e.target.checked)}
                      className="accent-[#1B5E3F]"
                    />
                    <span>In-App Chat</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer font-medium ${
                      allowCall
                        ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                        : 'bg-white border-[#E5E3DC] text-[#181A1B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={allowCall}
                      onChange={(e) => setAllowCall(e.target.checked)}
                      className="accent-[#1B5E3F]"
                    />
                    <span>Phone Call</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer font-medium ${
                      allowWhatsApp
                        ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                        : 'bg-white border-[#E5E3DC] text-[#181A1B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={allowWhatsApp}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAllowWhatsApp(checked);
                        if (checked && !sellerWhatsApp.trim() && sellerPhone.trim()) {
                          setSellerWhatsApp(sellerPhone);
                          setWhatsAppCustomEdited(false);
                        }
                      }}
                      className="accent-[#1B5E3F]"
                    />
                    <span>WhatsApp</span>
                  </label>
                  <label
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer font-medium ${
                      allowEmail
                        ? 'bg-[#EEF5F0] border-[#1B5E3F] text-[#1B5E3F]'
                        : 'bg-white border-[#E5E3DC] text-[#181A1B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={allowEmail}
                      onChange={(e) => setAllowEmail(e.target.checked)}
                      className="accent-[#1B5E3F]"
                    />
                    <span>Email</span>
                  </label>
                </div>

                {/* Dynamic Contact Detail Inputs */}
                <div className="space-y-3 pt-1">
                  {allowCall && (
                    <div className="p-3 rounded-xl bg-white border border-[#DCE8E0] space-y-1.5">
                      <label htmlFor="sell-phone" className="block text-xs font-semibold text-[#181A1B]">
                        Phone Call Number
                      </label>
                      <input
                        id="sell-phone"
                        type="tel"
                        required
                        maxLength={30}
                        value={sellerPhone}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSellerPhone(val);
                          if (!whatsAppCustomEdited) {
                            setSellerWhatsApp(val);
                          }
                        }}
                        placeholder="e.g. 082 123 4567"
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
                      />
                    </div>
                  )}

                  {allowWhatsApp && (
                    <div className="p-3 rounded-xl bg-white border border-[#DCE8E0] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="sell-whatsapp" className="block text-xs font-semibold text-[#181A1B]">
                          WhatsApp Number
                        </label>
                        {whatsAppCustomEdited && sellerPhone.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setSellerWhatsApp(sellerPhone);
                              setWhatsAppCustomEdited(false);
                            }}
                            className="text-[11px] font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                          >
                            Use phone call number
                          </button>
                        )}
                      </div>
                      <input
                        id="sell-whatsapp"
                        type="tel"
                        required
                        maxLength={30}
                        value={sellerWhatsApp}
                        onChange={(e) => {
                          setSellerWhatsApp(e.target.value);
                          setWhatsAppCustomEdited(true);
                        }}
                        placeholder="e.g. 082 123 4567"
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
                      />
                      <p className="text-[11px] text-[#5E6266]">
                        Automatically uses your cellphone number — you can edit this if your WhatsApp number is different.
                      </p>
                    </div>
                  )}

                  {allowEmail && (
                    <div className="p-3 rounded-xl bg-white border border-[#DCE8E0] space-y-1.5">
                      <label htmlFor="sell-email" className="block text-xs font-semibold text-[#181A1B]">
                        Email Address
                      </label>
                      <input
                        id="sell-email"
                        type="email"
                        required
                        maxLength={160}
                        value={sellerEmail}
                        onChange={(e) => setSellerEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                      />
                    </div>
                  )}
                </div>
              </div>

              <label className="min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white flex items-center gap-2.5 text-sm font-medium text-[#181A1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={restrictContactHours}
                  onChange={(e) => setRestrictContactHours(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5E3F]"
                />
                <span>Can only be contacted between set hours</span>
              </label>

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

              <ContactInstructionsEditor
                value={contactInstructions}
                onChange={setContactInstructions}
                userInfo={{
                  name: sellerName,
                  phone: sellerPhone || sellerWhatsApp,
                  email: allowEmail ? sellerEmail : '',
                  area: previewArea,
                  hoursLabel: restrictContactHours ? `${contactStartTime}–${contactEndTime}` : undefined,
                  contextTitle: title,
                  mode: 'product',
                }}
              />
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

            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#991B1B]">
                  Restriction Mode &amp; Marketplace Disclaimer
                </p>
                <p>
                  Illegal drugs, prostitution/adult services, weapons, explosives, stolen goods, and
                  scams are strictly blocked. 8420 Pages is a noticeboard only and is not responsible
                  for any transaction between buyers and sellers.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F0EEE8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#5E6266]">
                {isEditing
                  ? 'Changes update immediately across Buy & Sell.'
                  : isSignedIn
                  ? 'Preview your ad or publish it immediately in Buy & Sell.'
                  : 'Quick Google sign-in keeps your listing safe so only you can edit or mark it Sold.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Eye size={16} />
                  <span>Preview Ad</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting || compressing}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {isSignedIn ? <CheckCircle2 size={18} /> : <LogIn size={18} />}
                  <span>
                    {submitting
                      ? isEditing
                        ? 'Saving...'
                        : 'Posting...'
                      : isEditing
                      ? 'Save Changes'
                      : isSignedIn
                      ? 'Post Item for Free'
                      : 'Sign in & Post for Free'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {cropJob && (
        <ImageCropModal
          imageSrc={cropJob.src}
          mode="work"
          title="Adjust Product Photo"
          onCancel={() => setCropJob(null)}
          onApply={(croppedUrl) => {
            if (cropJob.targetIndex === null) {
              setPhotos((prev) => [...prev, croppedUrl].slice(0, 4));
            } else {
              setPhotos((prev) =>
                prev.map((p, idx) => (idx === cropJob.targetIndex ? croppedUrl : p))
              );
            }
            setCropJob(null);
          }}
        />
      )}
    </div>
  );
};
