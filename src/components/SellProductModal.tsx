import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  GripVertical,
  LogIn,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CustomerAccount, MarketplaceProduct, ProductCondition, ProductSpecs } from '../types';
import { PRODUCT_CATEGORIES } from '../data/seedData';
import { compressImageFile, fitProductPhotosToBudget } from '../utils/imageCompress';
import { checkProhibitedContent } from '../utils/contentModeration';
import { validateEmailAddress, validatePhoneNumber, ValidationResult } from '../utils/contactValidation';
import { sanitizeExternalWebsiteUrl } from '../utils/contactAvailability';
import {
  CLOTHING_SIZE_SUGGESTIONS,
  CLOTHING_TARGETS,
  CLOTHING_TYPES,
  extractProductSpecsSearchText,
  getProductSpecKind,
  getProductSpecRows,
  PROPERTY_FURNISHED_OPTIONS,
  PROPERTY_LISTING_TYPES,
  PROPERTY_PARKING_OPTIONS,
  PROPERTY_PET_OPTIONS,
  PROPERTY_TYPES,
  PROPERTY_UTILITY_OPTIONS,
  sanitizeProductSpecs,
  VEHICLE_BODY_TYPES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_PAPERS_OPTIONS,
  VEHICLE_SALE_OPTIONS,
  VEHICLE_TRANSMISSIONS,
} from '../utils/productSpecs';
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
  specs?: ProductSpecs;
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

const MAX_PRODUCT_PHOTOS = 30;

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

type PreviewFieldKey =
  | 'title'
  | 'price'
  | 'category'
  | 'condition'
  | 'area'
  | 'sellerName'
  | 'description'
  | 'contact'
  | 'instructions';

type PreviewImageSize = 'compact' | 'standard' | 'large';
type PreviewImageFit = 'cover' | 'contain';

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
  const [specs, setSpecs] = useState<ProductSpecs>(editingProduct?.specs || {});
  const [contactInstructions, setContactInstructions] = useState(
    editingProduct?.contactInstructions || ''
  );
  const [photos, setPhotos] = useState<string[]>(editingProduct?.photos || []);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cropJob, setCropJob] = useState<{ src: string; targetIndex: number | null } | null>(null);

  const specKind = getProductSpecKind(category);

  const updateSpecField = <K extends keyof ProductSpecs>(key: K, value: ProductSpecs[K]) => {
    setSpecs((prev) => ({ ...prev, [key]: value }));
  };

  // Drag-and-drop photo ordering state (shared cleanly between Edit & Preview views)
  const [dragPhotoIdx, setDragPhotoIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Interactive Preview Ad editing & image sizing controls
  const [activePreviewField, setActivePreviewField] = useState<PreviewFieldKey | null>(null);
  const [previewSelectedIdx, setPreviewSelectedIdx] = useState(0);
  const [previewImgSize, setPreviewImgSize] = useState<PreviewImageSize>('standard');
  const [previewImgFit, setPreviewImgFit] = useState<PreviewImageFit>('cover');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });

  const reorderPhoto = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= photos.length ||
      toIdx >= photos.length
    ) {
      return;
    }
    setPhotos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    if (previewSelectedIdx === fromIdx) {
      setPreviewSelectedIdx(toIdx);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const remaining = Math.max(0, MAX_PRODUCT_PHOTOS - photos.length);
    const picked = Array.from(files).slice(0, remaining);
    if (picked.length === 0) {
      setErrorMsg(`Maximum of ${MAX_PRODUCT_PHOTOS} photos reached.`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (picked.length === 1 && photos.length < 6) {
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
      const projectedCount = photos.length + picked.length;
      const perMaxDim = projectedCount > 15 ? 420 : projectedCount > 6 ? 500 : 620;
      const perMaxBytes = projectedCount > 15 ? 21000 : projectedCount > 6 ? 48000 : 110000;

      const compressedList: string[] = [];
      for (const file of picked) {
        const dataUrl = await compressImageFile(file, perMaxDim, 0.62, perMaxBytes);
        compressedList.push(dataUrl);
      }
      const fitted = await fitProductPhotosToBudget(
        [...photos, ...compressedList].slice(0, MAX_PRODUCT_PHOTOS)
      );
      setPhotos(fitted);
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

    if (allowCall) {
      const phoneCheck = validatePhoneNumber(sellerPhone, {
        required: true,
        label: 'Phone call number',
      });
      if (!phoneCheck.valid) {
        setErrorMsg(phoneCheck.error || 'Please enter a valid phone call number, or untick Phone Call.');
        return null;
      }
    }

    const effectiveWa = (sellerWhatsApp.trim() || sellerPhone.trim()).slice(0, 30);
    if (allowWhatsApp) {
      const waCheck = validatePhoneNumber(effectiveWa, {
        required: true,
        label: 'WhatsApp number',
      });
      if (!waCheck.valid) {
        setErrorMsg(waCheck.error || 'Please enter a valid WhatsApp number, or untick WhatsApp.');
        return null;
      }
    }

    if (allowEmail) {
      const emailCheck = validateEmailAddress(sellerEmail, {
        required: true,
        label: 'Email address',
      });
      if (!emailCheck.valid) {
        setErrorMsg(emailCheck.error || 'Please enter a valid email address, or untick Email.');
        return null;
      }
    }

    const finalCategory = PRODUCT_CATEGORIES.includes(category) ? category : 'Other';
    const extraTypeNote =
      finalCategory === 'Other' && customCategory.trim().length >= 2
        ? customCategory.trim().slice(0, 60)
        : '';

    const finalCondition = resolvedCondition || 'Good Used';
    const finalArea = resolvedArea || 'Postmasburg Town Centre';

    if (specKind === 'property' && specs.externalUrl && specs.externalUrl.trim().length > 0) {
      const validExtUrl = sanitizeExternalWebsiteUrl(specs.externalUrl.trim());
      if (!validExtUrl) {
        setErrorMsg(
          'Please enter a valid external listing or booking URL (starting with https:// or www.).'
        );
        return null;
      }
    }

    const cleanSpecs = sanitizeProductSpecs(specs, finalCategory);
    const specsModerationText = [
      extractProductSpecsSearchText(cleanSpecs),
      cleanSpecs?.externalUrl || '',
    ]
      .filter(Boolean)
      .join(' ');

    const baseDesc =
      description.trim() || `${finalCondition} ${title.trim()} available in ${finalArea}.`;
    const finalDescription =
      extraTypeNote && !baseDesc.toLowerCase().includes(extraTypeNote.toLowerCase())
        ? `Item type: ${extraTypeNote}.\n${baseDesc}`.slice(0, 1000)
        : baseDesc.slice(0, 1000);

    const mod = checkProhibitedContent([
      { label: 'title', text: title },
      { label: 'category', text: finalCategory },
      { label: 'condition', text: finalCondition },
      { label: 'area', text: finalArea },
      { label: 'description', text: finalDescription },
      { label: 'sellerName', text: sellerName },
      { label: 'contactInstructions', text: contactInstructions },
      ...(specsModerationText ? [{ label: 'specs', text: specsModerationText }] : []),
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
      description: finalDescription,
      photos,
      ...(cleanSpecs ? { specs: cleanSpecs } : {}),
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
    setActivePreviewField(null);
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
      const fittedPhotos = await fitProductPhotosToBudget(payload.photos);
      const safePayload: SellProductPayload = { ...payload, photos: fittedPhotos };
      if (isEditing && editingProduct && onUpdateProduct) {
        await onUpdateProduct(editingProduct.id, safePayload);
      } else {
        await onSubmitProduct(safePayload);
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

  const phoneLiveCheck: ValidationResult =
    allowCall && sellerPhone.trim().length > 0
      ? validatePhoneNumber(sellerPhone, { required: false, label: 'Phone call number' })
      : { valid: true, normalized: '' };
  const waLiveCheck: ValidationResult =
    allowWhatsApp && sellerWhatsApp.trim().length > 0
      ? validatePhoneNumber(sellerWhatsApp, { required: false, label: 'WhatsApp number' })
      : { valid: true, normalized: '' };
  const emailLiveCheck: ValidationResult =
    allowEmail && sellerEmail.trim().length > 0
      ? validateEmailAddress(sellerEmail, { required: false, label: 'Email address' })
      : { valid: true, normalized: '' };

  const previewFinalCategory = PRODUCT_CATEGORIES.includes(category) ? category : 'Other';
  const previewExtraTypeNote =
    previewFinalCategory === 'Other' && customCategory.trim().length >= 2
      ? customCategory.trim().slice(0, 60)
      : '';
  const previewCondition = resolvedCondition || 'Good Used';
  const previewArea = resolvedArea || 'Postmasburg Town Centre';
  const previewPrice = parsedCurrentPrice;
  const previewPrevPrice =
    canShowPriceChangeOption && showPreviousPrice ? candidatePreviousPrice : undefined;
  const previewEffectiveWa = sellerWhatsApp.trim() || sellerPhone.trim();
  const previewCleanSpecs = sanitizeProductSpecs(specs, previewFinalCategory);
  const previewBaseDescription =
    description.trim() ||
    `${previewCondition} ${title.trim() || 'item'} available in ${previewArea || 'Postmasburg'}.`;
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
      previewExtraTypeNote &&
      !previewBaseDescription.toLowerCase().includes(previewExtraTypeNote.toLowerCase())
        ? `Item type: ${previewExtraTypeNote}.\n${previewBaseDescription}`
        : previewBaseDescription,
    photos,
    ...(previewCleanSpecs ? { specs: previewCleanSpecs } : {}),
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
  const previewSpecRows = getProductSpecRows(previewProduct);

  const safePreviewPhotoIdx = Math.min(previewSelectedIdx, Math.max(0, photos.length - 1));
  const previewHeroHeightClass =
    previewImgSize === 'compact'
      ? 'h-44 sm:h-48'
      : previewImgSize === 'large'
      ? 'h-72 sm:h-96'
      : 'aspect-[4/3] max-h-72';

  const renderPhotoCardGrid = (inPreview: boolean) => (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      {photos.map((src, idx) => {
        const isDragging = dragPhotoIdx === idx;
        const isDragTarget = dragOverIdx === idx && dragPhotoIdx !== null && dragPhotoIdx !== idx;
        return (
          <div
            key={`${idx}-${src.slice(0, 24)}`}
            draggable
            onDragStart={() => {
              setDragPhotoIdx(idx);
              setDragOverIdx(idx);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverIdx !== idx) setDragOverIdx(idx);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragPhotoIdx !== null && dragPhotoIdx !== idx) {
                reorderPhoto(dragPhotoIdx, idx);
              }
              setDragPhotoIdx(null);
              setDragOverIdx(null);
            }}
            onDragEnd={() => {
              setDragPhotoIdx(null);
              setDragOverIdx(null);
            }}
            className={`rounded-xl overflow-hidden border bg-[#FAF9F6] flex flex-col transition-all select-none ${
              isDragging
                ? 'opacity-45 border-[#1B5E3F] scale-[0.98]'
                : isDragTarget
                ? 'border-2 border-[#1B5E3F] ring-2 ring-[#1B5E3F]/25'
                : 'border-[#E5E3DC]'
            }`}
          >
            <div
              onClick={() => {
                if (inPreview) setPreviewSelectedIdx(idx);
              }}
              className={`aspect-[4/3] w-full overflow-hidden bg-[#F3F2EE] relative group cursor-grab active:cursor-grabbing`}
            >
              <img
                src={src}
                alt={`Item photo ${idx + 1}`}
                className={`w-full h-full ${
                  inPreview && previewImgFit === 'contain' ? 'object-contain bg-[#FAF9F6]' : 'object-cover'
                }`}
              />
              <span
                className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold shadow-xs inline-flex items-center gap-0.5 ${
                  idx === 0
                    ? 'bg-[#1B5E3F] text-white'
                    : 'bg-black/65 text-white'
                }`}
              >
                <GripVertical size={10} />
                <span>{idx === 0 ? 'Cover' : `#${idx + 1}`}</span>
              </span>
            </div>

            <div className="px-1.5 py-1.5 bg-white border-t border-[#E5E3DC] flex items-center justify-between gap-1">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => reorderPhoto(idx, idx - 1)}
                  className="w-6 h-6 rounded-md border border-[#E5E3DC] disabled:opacity-30 flex items-center justify-center text-[#181A1B] hover:border-[#1B5E3F] cursor-pointer"
                  aria-label={`Move photo ${idx + 1} earlier`}
                  title="Move left"
                >
                  <ChevronLeft size={12} />
                </button>
                <button
                  type="button"
                  disabled={idx === photos.length - 1}
                  onClick={() => reorderPhoto(idx, idx + 1)}
                  className="w-6 h-6 rounded-md border border-[#E5E3DC] disabled:opacity-30 flex items-center justify-center text-[#181A1B] hover:border-[#1B5E3F] cursor-pointer"
                  aria-label={`Move photo ${idx + 1} later`}
                  title="Move right"
                >
                  <ChevronRight size={12} />
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCropJob({ src, targetIndex: idx })}
                  className="h-6 px-1.5 rounded-md bg-[#FAF9F6] hover:border-[#1B5E3F] border border-[#D4D0C5] text-[#181A1B] text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                  aria-label={`Adjust photo ${idx + 1}`}
                  title="Rotate, flip, zoom, or crop"
                >
                  <SlidersHorizontal size={10} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  className="w-6 h-6 rounded-md bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center cursor-pointer"
                  aria-label={`Delete photo ${idx + 1}`}
                  title={`Delete photo ${idx + 1}`}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {photos.length < MAX_PRODUCT_PHOTOS && (
        <button
          type="button"
          disabled={compressing}
          onClick={() => fileInputRef.current?.click()}
          className="aspect-[4/3] rounded-xl border-2 border-dashed border-[#C9C5B9] hover:border-[#1B5E3F] bg-[#FAF9F6] flex flex-col items-center justify-center gap-1 text-xs font-semibold text-[#42464A] p-2 cursor-pointer"
        >
          <Camera size={20} className="text-[#1B5E3F]" />
          <span>{compressing ? 'Adding...' : 'Add Photos'}</span>
          <span className="text-[10px] font-normal text-[#6B7075]">
            {photos.length}/{MAX_PRODUCT_PHOTOS}
          </span>
        </button>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit marketplace ad' : 'Post an item for sale for free'}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handlePhotoUpload}
        className="hidden"
      />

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
              <span>Interactive Preview Ad</span>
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

            <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#1B5E3F]">
                <p className="font-semibold">Interactive Live Marketplace Preview</p>
                <p className="text-[#2D4A3A] mt-0.5">
                  Click any detail (title, price, category, condition, area, description, or contact
                  note) to edit it directly here, or drag photos to change your Cover &amp; order.
                </p>
              </div>
            </div>

            {/* Grid Card Preview */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                1. How it looks in the Buy &amp; Sell list (Photo 1 is Cover)
              </p>
              <div className="max-w-[280px]">
                <ProductCard product={previewProduct} onSelect={() => {}} />
              </div>
            </div>

            {/* Interactive Full Ad Page Preview */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                  2. Full Ad Details View (Click anything to edit)
                </p>

                {/* Preview Image Size & Fit Controls */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#5E6266] mr-0.5">
                    <Maximize2 size={12} />
                    <span>Image Preview:</span>
                  </span>
                  {(['compact', 'standard', 'large'] as PreviewImageSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPreviewImgSize(sz)}
                      className={`px-2 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                        previewImgSize === sz
                          ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                          : 'bg-white border-[#D4D0C5] text-[#42464A] hover:border-[#181A1B]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewImgFit((prev) => (prev === 'cover' ? 'contain' : 'cover'))
                    }
                    className="px-2 py-1 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] font-semibold text-[#181A1B] cursor-pointer"
                    title="Switch between cropped fill and full uncropped photo"
                  >
                    Fit: {previewImgFit === 'cover' ? 'Fill Crop' : 'Full Photo'}
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-4">
                {/* Interactive Photo Stage + Drag-to-Reorder Strip */}
                <div className="space-y-3">
                  {photos.length > 0 ? (
                    <>
                      <div
                        className={`${previewHeroHeightClass} w-full rounded-2xl overflow-hidden border border-[#E5E3DC] bg-[#EFECE6] relative flex items-center justify-center transition-all`}
                      >
                        <img
                          src={photos[safePreviewPhotoIdx] || photos[0]}
                          alt={`Hero preview ${safePreviewPhotoIdx + 1}`}
                          className={`w-full h-full ${
                            previewImgFit === 'contain' ? 'object-contain' : 'object-cover'
                          }`}
                        />
                        <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold">
                          Photo {safePreviewPhotoIdx + 1} of {photos.length} ({previewImgSize} ·{' '}
                          {previewImgFit === 'cover' ? 'Fill' : 'Full'})
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-[#5E6266]">
                          Drag any photo below (or use arrows) to reorder — click a tile to test it
                          in the main frame above:
                        </p>
                        {renderPhotoCardGrid(true)}
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full p-5 rounded-xl bg-[#FAF9F6] border-2 border-dashed border-[#D4D0C5] hover:border-[#1B5E3F] text-xs text-[#5E6266] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Camera size={16} className="text-[#1B5E3F]" />
                      <span>No photos added yet — click here to upload up to 30 photos.</span>
                    </button>
                  )}
                </div>

                {/* Interactive Category, Condition, Title, Area, Seller & Price */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0EEE8] pb-4">
                  <div className="space-y-2 flex-1 min-w-[210px]">
                    {/* Category & Condition inline pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activePreviewField === 'category' ? (
                        <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] p-1.5 rounded-xl border border-[#1B5E3F]">
                          <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs font-medium"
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
                              placeholder="Optional item type (stays under Other)"
                              className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs w-48"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => setActivePreviewField(null)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check size={12} /> Done
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActivePreviewField('category')}
                          className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EEF5F0] border border-[#E5E3DC] hover:border-[#1B5E3F] text-xs font-medium text-[#5E6266] hover:text-[#1B5E3F] inline-flex items-center gap-1 cursor-pointer"
                          title="Click to change category"
                        >
                          <span>{previewProduct.category}</span>
                          <Pencil size={10} />
                        </button>
                      )}

                      {activePreviewField === 'condition' ? (
                        <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] p-1.5 rounded-xl border border-[#1B5E3F]">
                          <select
                            value={conditionChoice}
                            onChange={(e) => setConditionChoice(e.target.value)}
                            className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs font-medium"
                          >
                            {PRESET_CONDITIONS.map((cond) => (
                              <option key={cond} value={cond}>
                                {cond}
                              </option>
                            ))}
                            <option value="Custom">Custom</option>
                          </select>
                          {conditionChoice === 'Custom' && (
                            <input
                              type="text"
                              value={customCondition}
                              onChange={(e) => setCustomCondition(e.target.value)}
                              placeholder="Condition"
                              className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs w-32"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => setActivePreviewField(null)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check size={12} /> Done
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActivePreviewField('condition')}
                          className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] hover:bg-[#EEF5F0] border border-[#E5E3DC] hover:border-[#1B5E3F] text-xs font-medium text-[#5E6266] hover:text-[#1B5E3F] inline-flex items-center gap-1 cursor-pointer"
                          title="Click to change condition"
                        >
                          <span>{previewProduct.condition}</span>
                          <Pencil size={10} />
                        </button>
                      )}
                    </div>

                    {/* Interactive Title */}
                    {activePreviewField === 'title' ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          maxLength={120}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Item title"
                          className="flex-1 min-h-[40px] px-3 rounded-xl border-2 border-[#1B5E3F] text-base font-bold text-[#181A1B]"
                        />
                        <button
                          type="button"
                          onClick={() => setActivePreviewField(null)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePreviewField('title')}
                        className="group text-left flex items-center gap-2 rounded-lg hover:bg-[#FAF9F6] px-1.5 py-0.5 -ml-1.5 cursor-pointer"
                        title="Click to edit title"
                      >
                        <h3 className="font-display text-xl font-bold text-[#181A1B]">
                          {previewProduct.title}
                        </h3>
                        <Pencil size={14} className="text-[#5E6266] opacity-60 group-hover:opacity-100 shrink-0" />
                      </button>
                    )}

                    {/* Interactive Area & Seller */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6266]">
                      {activePreviewField === 'area' ? (
                        <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] p-1.5 rounded-xl border border-[#1B5E3F]">
                          <select
                            value={areaChoice}
                            onChange={(e) => setAreaChoice(e.target.value)}
                            className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs"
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
                              placeholder="Suburb / plot"
                              className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs w-36"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => setActivePreviewField(null)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActivePreviewField('area')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#EEF5F0] border border-transparent hover:border-[#C6DFCD] cursor-pointer"
                          title="Click to change area"
                        >
                          <MapPin size={13} className="text-[#1B5E3F]" />
                          <span>{previewProduct.area}</span>
                          <Pencil size={10} />
                        </button>
                      )}

                      <span>·</span>

                      {activePreviewField === 'sellerName' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={80}
                            value={sellerName}
                            onChange={(e) => setSellerName(e.target.value)}
                            placeholder="Your name"
                            className="min-h-[32px] px-2 rounded-lg border border-[#1B5E3F] text-xs w-40"
                          />
                          <button
                            type="button"
                            onClick={() => setActivePreviewField(null)}
                            className="min-h-[32px] px-2 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActivePreviewField('sellerName')}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-[#EEF5F0] border border-transparent hover:border-[#C6DFCD] cursor-pointer"
                          title="Click to change seller name"
                        >
                          <span>Seller: {previewProduct.sellerName}</span>
                          <Pencil size={10} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Interactive Price */}
                  <div className="text-right shrink-0">
                    {activePreviewField === 'price' ? (
                      <div className="p-2.5 rounded-xl bg-[#FAF9F6] border-2 border-[#1B5E3F] space-y-2 text-left w-52">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-[#5E6266]">R</span>
                          <input
                            type="number"
                            min={0}
                            max={10000000}
                            disabled={isFree}
                            value={isFree ? '0' : priceInput}
                            onChange={(e) => setPriceInput(e.target.value)}
                            className="w-full min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-sm font-bold tabular-nums"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isFree}
                            onChange={(e) => setIsFree(e.target.checked)}
                            className="accent-[#1B5E3F]"
                          />
                          <span>Free (R0)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setActivePreviewField(null)}
                          className="w-full min-h-[32px] rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePreviewField('price')}
                        className="group text-right px-2.5 py-1.5 rounded-xl hover:bg-[#EEF5F0] border border-transparent hover:border-[#C6DFCD] cursor-pointer"
                        title="Click to change price"
                      >
                        {previewProduct.previousPriceZar && (
                          <p className="text-sm text-[#6B7075] line-through tabular-nums">
                            {formatZarPrice(previewProduct.previousPriceZar)}
                          </p>
                        )}
                        <p className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums inline-flex items-center gap-1.5">
                          <span>{formatZarPrice(previewProduct.priceZar)}</span>
                          <Pencil size={13} className="opacity-60 group-hover:opacity-100" />
                        </p>
                      </button>
                    )}
                  </div>
                </div>

                {previewSpecRows.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                        Category Specifications
                      </p>
                      <button
                        type="button"
                        onClick={() => setViewMode('edit')}
                        className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                      >
                        Edit details
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {previewSpecRows.map((row) => (
                        <div key={row.label} className="bg-white rounded-lg border border-[#E5E3DC] px-2.5 py-1.5">
                          <span className="block text-[10px] uppercase tracking-wide text-[#6B7075]">
                            {row.label}
                          </span>
                          <span className="font-semibold text-[#181A1B]">{row.value}</span>
                        </div>
                      ))}
                    </div>
                    {previewCleanSpecs?.externalUrl && (
                      <p className="text-xs text-[#1B5E3F] font-semibold break-all">
                        External listing link: {previewCleanSpecs.externalUrl}
                      </p>
                    )}
                  </div>
                )}

                {/* Interactive Description */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                      Description
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePreviewField((f) => (f === 'description' ? null : 'description'))
                      }
                      className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil size={11} />
                      <span>{activePreviewField === 'description' ? 'Done' : 'Edit'}</span>
                    </button>
                  </div>
                  {activePreviewField === 'description' ? (
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Size, age, pickup/delivery details..."
                      className="w-full px-3 py-2 rounded-xl border-2 border-[#1B5E3F] text-sm text-[#181A1B]"
                    />
                  ) : (
                    <div
                      onClick={() => setActivePreviewField('description')}
                      className="p-2.5 rounded-xl hover:bg-[#FAF9F6] border border-transparent hover:border-[#E5E3DC] cursor-pointer"
                    >
                      <p className="text-sm text-[#2D3134] leading-relaxed whitespace-pre-line">
                        {previewProduct.description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Interactive Contact Options & Special Message */}
                <div className="pt-3 border-t border-[#F0EEE8] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#181A1B]">
                      Active contact options for buyers
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePreviewField((f) => (f === 'contact' ? null : 'contact'))
                      }
                      className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil size={11} />
                      <span>{activePreviewField === 'contact' ? 'Done' : 'Edit contact'}</span>
                    </button>
                  </div>

                  {activePreviewField === 'contact' ? (
                    <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#1B5E3F] space-y-2.5 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowInAppChat}
                            onChange={(e) => setAllowInAppChat(e.target.checked)}
                            className="accent-[#1B5E3F]"
                          />
                          <span>In-App Chat</span>
                        </label>
                        <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowCall}
                            onChange={(e) => setAllowCall(e.target.checked)}
                            className="accent-[#1B5E3F]"
                          />
                          <span>Phone Call</span>
                        </label>
                        <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowWhatsApp}
                            onChange={(e) => setAllowWhatsApp(e.target.checked)}
                            className="accent-[#1B5E3F]"
                          />
                          <span>WhatsApp</span>
                        </label>
                        <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowEmail}
                            onChange={(e) => setAllowEmail(e.target.checked)}
                            className="accent-[#1B5E3F]"
                          />
                          <span>Email</span>
                        </label>
                      </div>
                      {allowCall && (
                        <input
                          type="tel"
                          value={sellerPhone}
                          onChange={(e) => setSellerPhone(e.target.value)}
                          placeholder="Phone call number (e.g. 082 123 4567)"
                          className="w-full min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                        />
                      )}
                      {allowWhatsApp && (
                        <input
                          type="tel"
                          value={sellerWhatsApp}
                          onChange={(e) => {
                            setSellerWhatsApp(e.target.value);
                            setWhatsAppCustomEdited(true);
                          }}
                          placeholder="WhatsApp number (e.g. 082 123 4567)"
                          className="w-full min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                        />
                      )}
                      {allowEmail && (
                        <input
                          type="email"
                          value={sellerEmail}
                          onChange={(e) => setSellerEmail(e.target.value)}
                          placeholder="Email address (e.g. you@gmail.com)"
                          className="w-full min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                        />
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={() => setActivePreviewField('contact')}
                      className="flex flex-wrap gap-2 text-xs cursor-pointer"
                    >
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
                  )}

                  {restrictContactHours && (
                    <p className="text-xs text-[#5E6266] inline-flex items-center gap-1.5">
                      <Clock size={12} />
                      <span>
                        Contact hours: {contactStartTime} – {contactEndTime}
                      </span>
                    </p>
                  )}

                  {activePreviewField === 'instructions' ? (
                    <div className="pt-1">
                      <ContactInstructionsEditor
                        value={contactInstructions}
                        onChange={setContactInstructions}
                        userInfo={{
                          name: sellerName,
                          phone: sellerPhone || sellerWhatsApp,
                          email: allowEmail ? sellerEmail : '',
                          area: previewArea,
                          hoursLabel: restrictContactHours
                            ? `${contactStartTime}–${contactEndTime}`
                            : undefined,
                          contextTitle: title,
                          mode: 'product',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setActivePreviewField(null)}
                        className="mt-2 min-h-[34px] px-3 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Done editing note
                      </button>
                    </div>
                  ) : contactInstructions.trim().length > 0 ? (
                    <div
                      onClick={() => setActivePreviewField('instructions')}
                      className="mt-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] hover:border-[#1B5E3F] text-xs space-y-1 cursor-pointer"
                    >
                      <p className="font-semibold text-[#1B5E3F] inline-flex items-center gap-1">
                        <span>Special contact message</span>
                        <Pencil size={10} />
                      </p>
                      <p className="text-[#181A1B] whitespace-pre-line">
                        {contactInstructions.trim()}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActivePreviewField('instructions')}
                      className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                    >
                      + Add special contact message for buyers
                    </button>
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
                <span>Back to Full Form</span>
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

            {/* Photos Upload (Up to 30, Drag-to-Reorder) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-sm font-semibold text-[#181A1B]">
                  Photos (up to {MAX_PRODUCT_PHOTOS} photos · {photos.length}/{MAX_PRODUCT_PHOTOS}{' '}
                  added)
                </label>
                {photos.length > 1 && (
                  <span className="text-[11px] font-medium text-[#1B5E3F]">
                    Drag cards or use arrows to choose display order (#1 = Cover)
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5E6266]">
                Clear daylight photos help your item sell faster. You can select multiple pictures
                at once.
              </p>

              {renderPhotoCardGrid(false)}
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
                  <div className="mt-2 space-y-1">
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      maxLength={60}
                      placeholder="Optional: item type note (e.g. Solar Batteries)"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                    />
                    <p className="text-[11px] text-[#5E6266]">
                      To keep categories neat, your ad stays filed under <strong>Other</strong> and
                      this note appears in your description for search.
                    </p>
                  </div>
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

            {/* Structured Category Specifications (Vehicles, Clothing, Property) */}
            {specKind === 'vehicle' && (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] space-y-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#181A1B]">
                    Vehicle &amp; Parts Specs (recommended for faster sale)
                  </p>
                  <p className="text-xs text-[#5E6266]">
                    Fill in what applies — helps buyers filter by automatic/manual, fuel, year &amp; mileage.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Make</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={specs.vehicleMake || ''}
                      onChange={(e) => updateSpecField('vehicleMake', e.target.value)}
                      placeholder="e.g. Toyota, Ford, Isuzu, VW"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Model</label>
                    <input
                      type="text"
                      maxLength={50}
                      value={specs.vehicleModel || ''}
                      onChange={(e) => updateSpecField('vehicleModel', e.target.value)}
                      placeholder="e.g. Hilux 2.4 GD-6, Polo Vivo"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Year</label>
                    <input
                      type="number"
                      min={1950}
                      max={2035}
                      value={specs.vehicleYear ?? ''}
                      onChange={(e) =>
                        updateSpecField(
                          'vehicleYear',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="e.g. 2018"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Mileage (km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2000000}
                      value={specs.vehicleMileageKm ?? ''}
                      onChange={(e) =>
                        updateSpecField(
                          'vehicleMileageKm',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="e.g. 142000"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Body / Item Type
                    </label>
                    <select
                      value={specs.vehicleBodyType || ''}
                      onChange={(e) => updateSpecField('vehicleBodyType', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select type...</option>
                      {VEHICLE_BODY_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Transmission
                    </label>
                    <select
                      value={specs.vehicleTransmission || ''}
                      onChange={(e) => updateSpecField('vehicleTransmission', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {VEHICLE_TRANSMISSIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Fuel Type
                    </label>
                    <select
                      value={specs.vehicleFuelType || ''}
                      onChange={(e) => updateSpecField('vehicleFuelType', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {VEHICLE_FUEL_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Papers &amp; Licence
                    </label>
                    <select
                      value={specs.vehiclePapersUpToDate || ''}
                      onChange={(e) => updateSpecField('vehiclePapersUpToDate', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {VEHICLE_PAPERS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Service History
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={specs.vehicleServiceHistory || ''}
                      onChange={(e) => updateSpecField('vehicleServiceHistory', e.target.value)}
                      placeholder="e.g. Full service history / Partial"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Sale Option
                    </label>
                    <select
                      value={specs.vehicleSaleOption || ''}
                      onChange={(e) => updateSpecField('vehicleSaleOption', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {VEHICLE_SALE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {specKind === 'clothing' && (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] space-y-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#181A1B]">
                    Clothing, Shoes &amp; Kids Specs
                  </p>
                  <p className="text-xs text-[#5E6266]">
                    Adding size, age group, and brand avoids endless WhatsApp back-and-forth.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">For Who</label>
                    <select
                      value={specs.clothingTarget || ''}
                      onChange={(e) => updateSpecField('clothingTarget', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {CLOTHING_TARGETS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Item Type
                    </label>
                    <select
                      value={specs.clothingType || ''}
                      onChange={(e) => updateSpecField('clothingType', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {CLOTHING_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Size</label>
                    <input
                      type="text"
                      list="sell-clothing-sizes"
                      maxLength={30}
                      value={specs.clothingSize || ''}
                      onChange={(e) => updateSpecField('clothingSize', e.target.value)}
                      placeholder="e.g. M, XL, UK 8, 32, 4–5 yrs"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                    <datalist id="sell-clothing-sizes">
                      {CLOTHING_SIZE_SUGGESTIONS.map((sz) => (
                        <option key={sz} value={sz} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Brand</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={specs.clothingBrand || ''}
                      onChange={(e) => updateSpecField('clothingBrand', e.target.value)}
                      placeholder="e.g. Nike, Jonsson, Woolworths"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Colour</label>
                    <input
                      type="text"
                      maxLength={30}
                      value={specs.clothingColour || ''}
                      onChange={(e) => updateSpecField('clothingColour', e.target.value)}
                      placeholder="e.g. Navy Blue, Black, Mixed bundle"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {specKind === 'property' && (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] space-y-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#181A1B]">
                    Property, Room &amp; Rental Specs
                  </p>
                  <p className="text-xs text-[#5E6266]">
                    Share rooms, utilities, parking, and an optional external link (Property24,
                    PrivateProperty, or Booking.com).
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Listing Type
                    </label>
                    <select
                      value={specs.propertyListingType || ''}
                      onChange={(e) => updateSpecField('propertyListingType', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_LISTING_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Property Type
                    </label>
                    <select
                      value={specs.propertyType || ''}
                      onChange={(e) => updateSpecField('propertyType', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Bedrooms (0 = Studio)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={specs.propertyBedrooms ?? ''}
                      onChange={(e) =>
                        updateSpecField(
                          'propertyBedrooms',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="e.g. 2"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Bathrooms
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={specs.propertyBathrooms ?? ''}
                      onChange={(e) =>
                        updateSpecField(
                          'propertyBathrooms',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="e.g. 1"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Parking
                    </label>
                    <select
                      value={specs.propertyParking || ''}
                      onChange={(e) => updateSpecField('propertyParking', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_PARKING_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Furnished
                    </label>
                    <select
                      value={specs.propertyFurnished || ''}
                      onChange={(e) => updateSpecField('propertyFurnished', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_FURNISHED_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      Water &amp; Electricity
                    </label>
                    <select
                      value={specs.propertyUtilities || ''}
                      onChange={(e) => updateSpecField('propertyUtilities', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_UTILITY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#42464A] mb-1">Pets</label>
                    <select
                      value={specs.propertyPetFriendly || ''}
                      onChange={(e) => updateSpecField('propertyPetFriendly', e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      <option value="">Select...</option>
                      {PROPERTY_PET_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#42464A] mb-1">
                      External Listing or Booking Link (optional)
                    </label>
                    <input
                      type="url"
                      maxLength={240}
                      value={specs.externalUrl || ''}
                      onChange={(e) => updateSpecField('externalUrl', e.target.value)}
                      placeholder="https://www.property24.com/... or https://www.booking.com/..."
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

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
                        className={`w-full min-h-[42px] px-3.5 rounded-xl border text-sm text-[#181A1B] ${
                          !phoneLiveCheck.valid ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[#D4D0C5]'
                        }`}
                      />
                      {!phoneLiveCheck.valid && phoneLiveCheck.error && (
                        <p className="text-[11px] font-medium text-[#B91C1C]">
                          {phoneLiveCheck.error}
                        </p>
                      )}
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
                        className={`w-full min-h-[42px] px-3.5 rounded-xl border text-sm text-[#181A1B] ${
                          !waLiveCheck.valid ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[#D4D0C5]'
                        }`}
                      />
                      {!waLiveCheck.valid && waLiveCheck.error && (
                        <p className="text-[11px] font-medium text-[#B91C1C]">{waLiveCheck.error}</p>
                      )}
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
                        placeholder="you@gmail.com"
                        className={`w-full min-h-[42px] px-3.5 rounded-xl border bg-white text-sm text-[#181A1B] ${
                          !emailLiveCheck.valid ? 'border-[#DC2626] bg-[#FEF2F2]/40' : 'border-[#D4D0C5]'
                        }`}
                      />
                      {!emailLiveCheck.valid && emailLiveCheck.error && (
                        <p className="text-[11px] font-medium text-[#B91C1C]">
                          {emailLiveCheck.error}
                        </p>
                      )}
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

            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="font-semibold text-[#991B1B]">
                  Seller Safety &amp; Marketplace Rules
                </p>
                <p>
                  We monitor and ban scammers, illegal drugs, adult services, weapons, explosives,
                  and stolen goods—but scammers can still slip through. Stay safe:
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>
                    <strong>Wait for cleared money:</strong> Never hand over items based on an EFT
                    screenshot, SMS, or PDF proof of payment. Check your own bank app first.
                  </li>
                  <li>
                    <strong>Meet safely:</strong> Meet buyers in busy daylight public spots (never
                    isolated/sketchy places or letting strangers inside your home alone).
                  </li>
                  <li>
                    <strong>Ignore courier/overpayment tricks:</strong> Never pay &ldquo;courier
                    insurance&rdquo; or refund &ldquo;accidental overpayments&rdquo;, and never
                    share bank PINs or OTPs.
                  </li>
                </ul>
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
          onApply={async (croppedUrl) => {
            const rawNext =
              cropJob.targetIndex === null
                ? [...photos, croppedUrl].slice(0, MAX_PRODUCT_PHOTOS)
                : photos.map((p, idx) => (idx === cropJob.targetIndex ? croppedUrl : p));
            const fitted = await fitProductPhotosToBudget(rawNext);
            setPhotos(fitted);
            setCropJob(null);
          }}
        />
      )}
    </div>
  );
};
