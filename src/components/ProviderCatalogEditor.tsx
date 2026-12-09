import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Eye,
  FileText,
  GripVertical,
  Layers,
  Paperclip,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AttachmentDoc,
  PortfolioPhoto,
  ServiceItem,
  ServicePricingMode,
} from '../types';
import {
  ensureTypedPriceListCurrency,
  ensureZarCurrencyText,
  formatServicePriceDisplay,
  getCategoryExperience,
  inferPhotoSubCategory,
  inferServiceSubCategory,
  normalizeZarPriceInput,
} from '../utils/categoryExperiences';
import { processUploadedAttachment } from '../utils/attachmentHelpers';
import { WorkPhotoTile } from './PortfolioVisual';
import { AttachmentViewerModal } from './AttachmentViewerModal';

interface ServiceCatalogEditorProps {
  category: string;
  services: ServiceItem[];
  onChange: (nextServices: ServiceItem[]) => void;
  typedPriceList?: string;
  onChangeTypedPriceList?: (next: string) => void;
  priceListAttachments?: AttachmentDoc[];
  onChangePriceListAttachments?: (next: AttachmentDoc[]) => void;
}

export const ServiceCatalogEditor: React.FC<ServiceCatalogEditorProps> = ({
  category,
  services,
  onChange,
  typedPriceList = '',
  onChangeTypedPriceList,
  priceListAttachments = [],
  onChangePriceListAttachments,
}) => {
  const experience = useMemo(() => getCategoryExperience(category), [category]);

  const knownSubCategories = useMemo(() => {
    const fromExisting = services
      .map((s) => s.subCategory?.trim())
      .filter((x): x is string => Boolean(x));
    return Array.from(
      new Set([
        ...experience.suggestedSubCategories,
        'Custom Packages',
        'Call-Outs & Inspections',
        'Quotes on Request',
        ...fromExisting,
      ])
    );
  }, [experience.suggestedSubCategories, services]);

  const [subCategoryChoice, setSubCategoryChoice] = useState<string>(
    experience.suggestedSubCategories[0] || 'Core Services'
  );
  const [customSubCategory, setCustomSubCategory] = useState('');
  const [itemName, setItemName] = useState('');
  const [pricingMode, setPricingMode] = useState<ServicePricingMode>('fixed');
  const [fixedPriceRange, setFixedPriceRange] = useState('');
  const [packSummary, setPackSummary] = useState('');
  const [unitPriceZar, setUnitPriceZar] = useState('');
  const [unitLabel, setUnitLabel] = useState(experience.defaultUnitLabel);
  const [minQty, setMinQty] = useState('1');
  const [maxQty, setMaxQty] = useState('100');
  const [description, setDescription] = useState('');

  const [addAttemptError, setAddAttemptError] = useState('');
  const [shakeFields, setShakeFields] = useState<{ name?: boolean; price?: boolean }>({});
  const [attachError, setAttachError] = useState('');
  const [viewingAttachment, setViewingAttachment] = useState<AttachmentDoc | null>(null);
  const priceFileInputRef = useRef<HTMLInputElement>(null);

  const resolvedSubCategory =
    subCategoryChoice === '__custom__'
      ? customSubCategory.trim() || 'Other'
      : subCategoryChoice || experience.suggestedSubCategories[0] || 'Core Services';

  const triggerShake = (fields: { name?: boolean; price?: boolean }, msg: string) => {
    setShakeFields(fields);
    setAddAttemptError(msg);
    setTimeout(() => {
      setShakeFields({});
    }, 650);
  };

  const handleAddItem = () => {
    const cleanName = itemName.trim();
    if (!cleanName) {
      triggerShake({ name: true }, 'Please type the service or item name first.');
      return;
    }

    if (pricingMode === 'per_unit') {
      const unitNum = Math.max(0, Math.round(Number(unitPriceZar) || 0));
      if (unitNum <= 0) {
        triggerShake({ price: true }, 'Please enter a valid Rand amount per unit.');
        return;
      }
      const cleanUnit = unitLabel.trim() || experience.defaultUnitLabel || 'unit';
      const parsedMin = Math.max(1, Math.round(Number(minQty) || 1));
      const parsedMax = Math.max(parsedMin, Math.round(Number(maxQty) || 100));
      const next: ServiceItem = {
        id: `srv-${Date.now()}`,
        name: cleanName,
        subCategory: resolvedSubCategory,
        pricingMode: 'per_unit',
        unitPriceZar: unitNum,
        unitLabel: cleanUnit,
        minQty: parsedMin,
        maxQty: parsedMax,
        priceRange: `R ${unitNum.toLocaleString('en-ZA')} / ${cleanUnit}`,
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      onChange([...services, next]);
    } else {
      const cleanRange = fixedPriceRange.trim();
      if (!cleanRange) {
        triggerShake({ price: true }, 'Please enter a Rand price or price range (e.g. R 250).');
        return;
      }
      const formattedRange = ensureZarCurrencyText(cleanRange);
      const digitsOnly = cleanRange.replace(/[^\d]/g, '');
      const numericOnly =
        /^(?:r\s*)?\d[\d,\s]*$/i.test(cleanRange) && digitsOnly
          ? Number(digitsOnly)
          : null;
      const next: ServiceItem = {
        id: `srv-${Date.now()}`,
        name: cleanName,
        subCategory: resolvedSubCategory,
        pricingMode: 'fixed',
        priceRange: formattedRange,
        ...(numericOnly !== null && numericOnly > 0 ? { unitPriceZar: numericOnly } : {}),
        ...(packSummary.trim() ? { packSummary: packSummary.trim() } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      onChange([...services, next]);
    }

    setAddAttemptError('');
    setShakeFields({});
    setItemName('');
    setFixedPriceRange('');
    setPackSummary('');
    setUnitPriceZar('');
    setDescription('');
  };

  const handleLoadStarterTemplate = () => {
    if (experience.starterItems.length === 0) return;
    const existingNames = new Set(services.map((s) => s.name.trim().toLowerCase()));
    const additions: ServiceItem[] = experience.starterItems
      .filter((st) => !existingNames.has(st.name.trim().toLowerCase()))
      .map((st, idx) => ({
        id: `srv-${Date.now()}-${idx}`,
        name: st.name,
        subCategory: st.subCategory,
        pricingMode: st.pricingMode,
        priceRange: ensureZarCurrencyText(st.priceRange),
        ...(st.unitPriceZar ? { unitPriceZar: st.unitPriceZar } : {}),
        ...(st.unitLabel ? { unitLabel: st.unitLabel } : {}),
        ...(st.minQty ? { minQty: st.minQty } : {}),
        ...(st.maxQty ? { maxQty: st.maxQty } : {}),
        ...(st.packSummary ? { packSummary: st.packSummary } : {}),
        ...(st.description ? { description: st.description } : {}),
      }));
    if (additions.length > 0) {
      onChange([...services, ...additions]);
    }
  };

  const handleUploadPriceSheetFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !onChangePriceListAttachments) return;
    setAttachError('');
    const nextDocs = [...priceListAttachments];
    for (const file of files) {
      if (nextDocs.length >= 100) {
        setAttachError('You can attach up to 100 price list files (PDF or images).');
        break;
      }
      try {
        const doc = await processUploadedAttachment(file);
        nextDocs.push(doc);
      } catch (err) {
        setAttachError(err instanceof Error ? err.message : 'Could not attach price list file.');
      }
    }
    onChangePriceListAttachments(nextDocs);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-semibold text-lg text-[#181A1B]">
            “What We Do” Menu &amp; ZAR Pricing ({services.length} structured items)
          </h3>
          <p className="text-xs text-[#5E6266]">
            Build an itemised Rand menu, paste/type an open price list, or upload your price sheet
            PDF/photo. All Rand prices automatically start with <strong>R</strong> (no double R).
          </p>
        </div>
        {experience.starterItems.length > 0 && (
          <button
            type="button"
            onClick={handleLoadStarterTemplate}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} />
            <span>Load {category} sample menu</span>
          </button>
        )}
      </div>

      {/* Existing items list */}
      {services.length > 0 && (
        <div className="space-y-2">
          {services.map((srv, idx) => {
            const resolvedSub = inferServiceSubCategory(srv, category);
            const isPerUnit = srv.pricingMode === 'per_unit';
            return (
              <div
                key={srv.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold text-[#181A1B]">{srv.name}</span>
                    <span className="text-[#1B5E3F] font-semibold tabular-nums">
                      ({formatServicePriceDisplay(srv)})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#5E6266]">
                    <span className="inline-flex items-center gap-1">
                      <Layers size={12} />
                      <span>Category:</span>
                      <select
                        value={
                          knownSubCategories.includes(resolvedSub) ? resolvedSub : knownSubCategories[0]
                        }
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...srv, subCategory: e.target.value };
                          onChange(next);
                        }}
                        className="px-2 py-0.5 rounded-md border border-[#D4D0C5] bg-white text-xs font-medium text-[#181A1B]"
                      >
                        {knownSubCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </span>
                    <span className="font-medium">
                      Mode: {isPerUnit ? 'Per-quantity quote' : 'Fixed / preset'}
                    </span>
                    {srv.packSummary && <span>· {srv.packSummary}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(services.filter((s) => s.id !== srv.id))}
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] inline-flex items-center justify-center cursor-pointer shrink-0"
                  aria-label={`Delete ${srv.name}`}
                  title={`Delete ${srv.name}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Add New Item Box */}
      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#181A1B]">
            Add item to “What We Do”
          </p>
          <div className="inline-flex rounded-lg border border-[#D4D0C5] bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setPricingMode('fixed');
                setAddAttemptError('');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                pricingMode === 'fixed'
                  ? 'bg-[#181A1B] text-white'
                  : 'text-[#5E6266] hover:text-[#181A1B]'
              }`}
            >
              <Tag size={12} />
              <span>Fixed / Preset Price</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPricingMode('per_unit');
                setAddAttemptError('');
              }}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer ${
                pricingMode === 'per_unit'
                  ? 'bg-[#1B5E3F] text-white'
                  : 'text-[#5E6266] hover:text-[#181A1B]'
              }`}
            >
              <Calculator size={12} />
              <span>Per-Quantity Quote</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-[#5E6266] mb-1">
              Category inside “What We Do”
            </label>
            <select
              value={subCategoryChoice}
              onChange={(e) => setSubCategoryChoice(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
            >
              {knownSubCategories.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
              <option value="__custom__">+ Type custom category...</option>
            </select>
            {subCategoryChoice === '__custom__' && (
              <input
                type="text"
                value={customSubCategory}
                onChange={(e) => setCustomSubCategory(e.target.value)}
                placeholder="e.g. Wedding Cakes or Diagnostics"
                className="mt-1.5 w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
            )}
          </div>

          <div className="sm:col-span-7">
            <label className="block text-xs font-medium text-[#5E6266] mb-1">
              Item / service name *
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => {
                setItemName(e.target.value);
                if (addAttemptError) setAddAttemptError('');
              }}
              placeholder={
                category.toLowerCase().includes('bak')
                  ? 'e.g. Red Velvet Cupcakes or Jalapeño Bread'
                  : 'e.g. Geyser element replacement or Tap fitment'
              }
              className={`w-full min-h-[42px] px-3.5 rounded-xl border bg-white text-sm transition-colors ${
                shakeFields.name
                  ? 'border-[#DC2626] bg-[#FEF2F2]/60 ring-2 ring-[#FECACA] animate-shake-field'
                  : 'border-[#D4D0C5]'
              }`}
            />
          </div>
        </div>

        {pricingMode === 'per_unit' ? (
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
            <div className="col-span-1 sm:col-span-4">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Price per unit (R) *
              </label>
              <div
                className={`flex items-center rounded-xl border bg-white overflow-hidden ${
                  shakeFields.price
                    ? 'border-[#DC2626] bg-[#FEF2F2]/60 ring-2 ring-[#FECACA] animate-shake-field'
                    : 'border-[#D4D0C5]'
                }`}
              >
                <span className="px-3 py-2 bg-[#FAF9F6] border-r border-[#ECEAE3] text-sm font-bold text-[#1B5E3F]">
                  R
                </span>
                <input
                  type="number"
                  min={1}
                  value={unitPriceZar}
                  onChange={(e) => {
                    setUnitPriceZar(e.target.value);
                    if (addAttemptError) setAddAttemptError('');
                  }}
                  placeholder="25"
                  className="w-full min-h-[42px] px-3 bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>
            <div className="col-span-1 sm:col-span-4">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Unit name (singular) *
              </label>
              <input
                type="text"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder={`e.g. ${experience.defaultUnitLabel}`}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">Min qty</label>
              <input
                type="number"
                min={1}
                value={minQty}
                onChange={(e) => setMinQty(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">Max qty</label>
              <input
                type="number"
                min={1}
                value={maxQty}
                onChange={(e) => setMaxQty(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Fixed price or range (ZAR) *
              </label>
              <input
                type="text"
                value={fixedPriceRange}
                onChange={(e) => {
                  setFixedPriceRange(normalizeZarPriceInput(e.target.value));
                  if (addAttemptError) setAddAttemptError('');
                }}
                onBlur={() => {
                  if (fixedPriceRange.trim()) {
                    setFixedPriceRange(ensureZarCurrencyText(fixedPriceRange));
                  }
                }}
                placeholder="e.g. R 160 or R 450 – R 650"
                className={`w-full min-h-[42px] px-3.5 rounded-xl border bg-white text-sm transition-colors ${
                  shakeFields.price
                    ? 'border-[#DC2626] bg-[#FEF2F2]/60 ring-2 ring-[#FECACA] animate-shake-field'
                    : 'border-[#D4D0C5]'
                }`}
              />
            </div>
            <div className="sm:col-span-7">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Preset pack / size label (optional)
              </label>
              <input
                type="text"
                value={packSummary}
                onChange={(e) => setPackSummary(e.target.value)}
                placeholder="e.g. Sold strictly as a box of 6 or Standard 20cm cake"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-[#5E6266] mb-1">
              Short customer note (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Cream cheese frosting, baked fresh to order"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={handleAddItem}
            className="min-h-[42px] px-5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={16} />
            <span>Add to menu</span>
          </button>
        </div>

        {addAttemptError && (
          <p className="text-xs font-semibold text-[#DC2626]">{addAttemptError}</p>
        )}
      </div>

      {/* Typed Free-Form Price List & Visual Price Sheet Attachments */}
      {(onChangeTypedPriceList || onChangePriceListAttachments) && (
        <div className="p-4 rounded-xl bg-white border border-[#E5E3DC] space-y-4">
          <div>
            <p className="text-sm font-semibold text-[#181A1B]">
              Or Drop a Typed Price List / Visual Price Sheet (Optional)
            </p>
            <p className="text-xs text-[#5E6266] mt-0.5">
              Prefer not to add items one by one? Type or paste your full packages, callout fees, or
              custom quotes below, or upload your PDF/image price list.
            </p>
          </div>

          {onChangeTypedPriceList && (
            <div>
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Typed open price list (ZAR)
              </label>
              <textarea
                rows={4}
                value={typedPriceList}
                onChange={(e) => onChangeTypedPriceList(e.target.value)}
                onBlur={() => {
                  if (typedPriceList.trim()) {
                    const normalized = ensureTypedPriceListCurrency(typedPriceList);
                    if (normalized !== typedPriceList) {
                      onChangeTypedPriceList(normalized);
                    }
                  }
                }}
                placeholder={`Example:\n• Standard Call-Out in Postmasburg: R 350\n• Weekend Birthday Package: From R 850\n• Quotes on Request for Industrial Work`}
                className="w-full p-3 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] focus:bg-white text-sm leading-relaxed"
              />
            </div>
          )}

          {onChangePriceListAttachments && (
            <div className="space-y-2.5 pt-2 border-t border-[#F0EEE8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#181A1B]">
                  Visual price list files (PDF or Image flyer — max 100 ·{' '}
                  {priceListAttachments.length}/100 added)
                </span>
                <input
                  ref={priceFileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,application/pdf"
                  onChange={handleUploadPriceSheetFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => priceFileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#1B5E3F] bg-[#EEF5F0] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Paperclip size={13} />
                  <span>Upload Price List (PDF / Image)</span>
                </button>
              </div>

              {priceListAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {priceListAttachments.map((doc) => (
                    <div
                      key={doc.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF9F6] border border-[#D4D0C5] text-xs"
                    >
                      <FileText size={14} className="text-[#1B5E3F] shrink-0" />
                      <span className="font-semibold text-[#181A1B] truncate max-w-[180px]">
                        {doc.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewingAttachment(doc)}
                        className="text-[#1B5E3F] font-semibold inline-flex items-center gap-1 underline cursor-pointer"
                      >
                        <Eye size={12} />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangePriceListAttachments(
                            priceListAttachments.filter((d) => d.id !== doc.id)
                          )
                        }
                        aria-label={`Remove ${doc.name}`}
                        className="text-[#B91C1C] font-bold px-1 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {attachError && <p className="text-xs font-medium text-[#B91C1C]">{attachError}</p>}
            </div>
          )}
        </div>
      )}

      {viewingAttachment && (
        <AttachmentViewerModal
          attachment={viewingAttachment}
          onClose={() => setViewingAttachment(null)}
        />
      )}
    </div>
  );
};

interface CategorizedPhotosEditorProps {
  category: string;
  services?: ServiceItem[];
  workPhotos: PortfolioPhoto[];
  samplePresets: Array<{ url: string; label: string }>;
  onUpdatePhotos: (nextPhotos: PortfolioPhoto[]) => void;
  onUploadWorkFile: (file: File, caption: string, photoSubCategory: string) => Promise<void>;
  onUploadWorkFilesBatch?: (
    files: File[],
    caption: string,
    photoSubCategory: string
  ) => Promise<void>;
  onCropWorkPhoto?: (photoId: string, currentUrl: string) => void;
}

export const CategorizedPhotosEditor: React.FC<CategorizedPhotosEditorProps> = ({
  category,
  services = [],
  workPhotos,
  samplePresets,
  onUpdatePhotos,
  onUploadWorkFile,
  onUploadWorkFilesBatch,
  onCropWorkPhoto,
}) => {
  const experience = useMemo(() => getCategoryExperience(category), [category]);
  const photoSubCategoryOptions = useMemo(() => {
    const serviceSubCats = services
      .map((s) => s.subCategory?.trim())
      .filter((x): x is string => Boolean(x));
    const serviceNames = services
      .map((s) => s.name?.trim())
      .filter((x): x is string => Boolean(x));
    const existingCats = workPhotos
      .map((wp) => wp.subCategory?.trim())
      .filter((x): x is string => Boolean(x));
    return Array.from(
      new Set([
        ...serviceSubCats,
        ...serviceNames,
        ...experience.suggestedSubCategories,
        ...existingCats,
      ])
    );
  }, [services, experience.suggestedSubCategories, workPhotos]);

  const [newPhotoUrl, setNewPhotoUrl] = useState(samplePresets[0]?.url || 'svg:plumbing-pipes');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoCatChoice, setNewPhotoCatChoice] = useState(
    photoSubCategoryOptions[0] || 'Core Services'
  );
  const [customPhotoCat, setCustomPhotoCat] = useState('');
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const resolvedNewPhotoCat =
    newPhotoCatChoice === '__custom__'
      ? customPhotoCat.trim() || 'General Work'
      : newPhotoCatChoice || photoSubCategoryOptions[0] || 'General Work';

  const movePhoto = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= workPhotos.length ||
      toIdx >= workPhotos.length
    ) {
      return;
    }
    const next = [...workPhotos];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onUpdatePhotos(next);
  };

  return (
    <div className="space-y-4">
      {workPhotos.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-xs text-[#1B5E3F] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <GripVertical size={14} />
            <span>
              Drag and drop any photo card (or use the Left/Right buttons) to set display order.
              Number 1 position features first on your gallery.
            </span>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {workPhotos.map((wp, idx) => {
          const currentCat = inferPhotoSubCategory(wp, category);
          const isRealPhoto = wp.url && !wp.url.startsWith('svg:');
          const isDragged = draggedIdx === idx;
          const isDropTarget = dragOverIdx === idx && draggedIdx !== idx;

          return (
            <div
              key={wp.id}
              draggable
              onDragStart={(e) => {
                setDraggedIdx(idx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(idx));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverIdx !== idx) setDragOverIdx(idx);
              }}
              onDragLeave={() => {
                if (dragOverIdx === idx) setDragOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedIdx !== null && draggedIdx !== idx) {
                  movePhoto(draggedIdx, idx);
                }
                setDraggedIdx(null);
                setDragOverIdx(null);
              }}
              onDragEnd={() => {
                setDraggedIdx(null);
                setDragOverIdx(null);
              }}
              className={`flex flex-col justify-between gap-2.5 p-2.5 rounded-xl bg-[#FAF9F6] border transition-all cursor-grab active:cursor-grabbing ${
                isDragged
                  ? 'opacity-50 border-[#1B5E3F]'
                  : isDropTarget
                  ? 'border-2 border-dashed border-[#1B5E3F] bg-[#EEF5F0]/60 scale-[1.01]'
                  : 'border-[#ECEAE3] hover:border-[#BDB8AA]'
              }`}
            >
              {/* Drag header & order badge */}
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#5E6266]">
                <span className="inline-flex items-center gap-1 text-[#181A1B]">
                  <GripVertical size={13} className="text-[#7A7E82]" />
                  <span>Number {idx + 1} position · Drag</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePhoto(idx, idx - 1)}
                    aria-label="Move photo earlier"
                    className="w-6 h-6 rounded border border-[#D4D0C5] bg-white disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft size={11} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === workPhotos.length - 1}
                    onClick={() => movePhoto(idx, idx + 1)}
                    aria-label="Move photo later"
                    className="w-6 h-6 rounded border border-[#D4D0C5] bg-white disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight size={11} />
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg">
                <WorkPhotoTile
                  url={wp.url}
                  caption={wp.caption}
                  aspectClass={isRealPhoto ? 'aspect-auto' : 'aspect-[4/3]'}
                />
              </div>

              <div className="space-y-2 pt-1 border-t border-[#ECEAE3]">
                <p className="text-xs font-medium text-[#2D3134] leading-snug line-clamp-2">
                  {wp.caption}
                </p>

                <div className="flex items-center gap-1.5">
                  <select
                    value={
                      photoSubCategoryOptions.includes(currentCat)
                        ? currentCat
                        : photoSubCategoryOptions[0]
                    }
                    onChange={(e) => {
                      const next = [...workPhotos];
                      next[idx] = { ...wp, subCategory: e.target.value };
                      onUpdatePhotos(next);
                    }}
                    aria-label={`Photo section for ${wp.caption}`}
                    className="flex-1 min-w-0 min-h-[36px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs font-semibold text-[#1B5E3F]"
                  >
                    {photoSubCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  {isRealPhoto && onCropWorkPhoto && (
                    <button
                      type="button"
                      onClick={() => onCropWorkPhoto(wp.id, wp.url)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] cursor-pointer shrink-0"
                    >
                      Adjust
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onUpdatePhotos(workPhotos.filter((x) => x.id !== wp.id))}
                    aria-label={`Delete photo ${wp.caption}`}
                    title={`Delete photo ${wp.caption}`}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2.5">
        <p className="text-xs font-semibold text-[#181A1B]">
          Add past work / portfolio photos linked to your “What We Do” services
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
          <div className="sm:col-span-4">
            <select
              value={newPhotoCatChoice}
              onChange={(e) => setNewPhotoCatChoice(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
            >
              {photoSubCategoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  Section: {cat}
                </option>
              ))}
              <option value="__custom__">+ Custom photo section...</option>
            </select>
            {newPhotoCatChoice === '__custom__' && (
              <input
                type="text"
                value={customPhotoCat}
                onChange={(e) => setCustomPhotoCat(e.target.value)}
                placeholder="e.g. Cupcakes"
                className="mt-1.5 w-full min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs"
              />
            )}
          </div>
          <select
            value={newPhotoUrl}
            onChange={(e) => setNewPhotoUrl(e.target.value)}
            className="sm:col-span-4 min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
          >
            {samplePresets.map((p) => (
              <option key={p.url} value={p.url}>
                {p.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newPhotoCaption}
            onChange={(e) => setNewPhotoCaption(e.target.value)}
            placeholder="Caption (e.g. Red velvet birthday cake)"
            className="sm:col-span-4 min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const wp: PortfolioPhoto = {
                id: `wp-${Date.now()}`,
                url: newPhotoUrl,
                caption: newPhotoCaption.trim() || `${resolvedNewPhotoCat} showcase`,
                subCategory: resolvedNewPhotoCat,
              };
              onUpdatePhotos([...workPhotos, wp]);
              setNewPhotoCaption('');
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
          >
            Add sample to {resolvedNewPhotoCat}
          </button>
          <label className="min-h-[42px] px-4 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer bg-white">
            <Upload size={14} />
            <span>Upload real photo(s) to {resolvedNewPhotoCat}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = '';
                if (files.length === 0) return;
                if (files.length > 1 && onUploadWorkFilesBatch) {
                  await onUploadWorkFilesBatch(files, newPhotoCaption, resolvedNewPhotoCat);
                } else {
                  for (const file of files) {
                    await onUploadWorkFile(file, newPhotoCaption, resolvedNewPhotoCat);
                  }
                }
                setNewPhotoCaption('');
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
