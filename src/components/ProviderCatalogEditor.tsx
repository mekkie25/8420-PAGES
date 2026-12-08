import React, { useMemo, useState } from 'react';
import { Calculator, Layers, Plus, Sparkles, Tag, Trash2, Upload } from 'lucide-react';
import { PortfolioPhoto, ServiceItem, ServicePricingMode } from '../types';
import {
  formatServicePriceDisplay,
  getCategoryExperience,
  inferPhotoSubCategory,
  inferServiceSubCategory,
} from '../utils/categoryExperiences';
import { WorkPhotoTile } from './PortfolioVisual';

interface ServiceCatalogEditorProps {
  category: string;
  services: ServiceItem[];
  onChange: (nextServices: ServiceItem[]) => void;
}

export const ServiceCatalogEditor: React.FC<ServiceCatalogEditorProps> = ({
  category,
  services,
  onChange,
}) => {
  const experience = useMemo(() => getCategoryExperience(category), [category]);

  const knownSubCategories = useMemo(() => {
    const fromExisting = services
      .map((s) => s.subCategory?.trim())
      .filter((x): x is string => Boolean(x));
    return Array.from(new Set([...experience.suggestedSubCategories, ...fromExisting]));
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

  const resolvedSubCategory =
    subCategoryChoice === '__custom__'
      ? customSubCategory.trim() || 'Other'
      : subCategoryChoice || experience.suggestedSubCategories[0] || 'Core Services';

  const handleAddItem = () => {
    const cleanName = itemName.trim();
    if (!cleanName) return;

    if (pricingMode === 'per_unit') {
      const unitNum = Math.max(1, Math.round(Number(unitPriceZar) || 0));
      if (unitNum <= 0) return;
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
        priceRange: `R${unitNum.toLocaleString('en-ZA')} / ${cleanUnit}`,
        ...(description.trim() ? { description: description.trim() } : {}),
      };
      onChange([...services, next]);
    } else {
      const cleanRange = fixedPriceRange.trim();
      if (!cleanRange) return;
      const numericOnly = /^\d[\d,\s]*$/.test(cleanRange)
        ? Number(cleanRange.replace(/[^\d]/g, ''))
        : null;
      const formattedRange =
        numericOnly !== null && !cleanRange.toLowerCase().includes('r')
          ? `R${numericOnly.toLocaleString('en-ZA')}`
          : cleanRange;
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
        priceRange: st.priceRange,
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-semibold text-lg text-[#181A1B]">
            “What We Do” Menu &amp; Pricing ({services.length})
          </h3>
          <p className="text-xs text-[#5E6266]">
            Group what you offer into categories (e.g. Cakes, Cupcakes, Bread). Choose whether each
            item sells at a <strong>fixed preset price</strong> or <strong>per quantity</strong>{' '}
            for instant customer quotes.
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
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg border border-[#E5E3DC] bg-white text-[#6B7075] hover:text-[#B91C1C] hover:border-[#FECACA] inline-flex items-center gap-1 text-xs font-medium cursor-pointer shrink-0"
                  aria-label={`Remove ${srv.name}`}
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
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
              onClick={() => setPricingMode('fixed')}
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
              onClick={() => setPricingMode('per_unit')}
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
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                category.toLowerCase().includes('bak')
                  ? 'e.g. Red Velvet Cupcakes or Jalapeño Bread'
                  : 'e.g. Geyser element replacement or Tap fitment'
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
            />
          </div>
        </div>

        {pricingMode === 'per_unit' ? (
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
            <div className="col-span-1 sm:col-span-4">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Price per unit (ZAR) *
              </label>
              <input
                type="number"
                min={1}
                value={unitPriceZar}
                onChange={(e) => setUnitPriceZar(e.target.value)}
                placeholder="e.g. 25"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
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
                Fixed price or range *
              </label>
              <input
                type="text"
                value={fixedPriceRange}
                onChange={(e) => setFixedPriceRange(e.target.value)}
                placeholder="e.g. R160 or R450 – R650"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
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
      </div>
    </div>
  );
};

interface CategorizedPhotosEditorProps {
  category: string;
  workPhotos: PortfolioPhoto[];
  samplePresets: Array<{ url: string; label: string }>;
  onUpdatePhotos: (nextPhotos: PortfolioPhoto[]) => void;
  onUploadWorkFile: (file: File, caption: string, photoSubCategory: string) => Promise<void>;
}

export const CategorizedPhotosEditor: React.FC<CategorizedPhotosEditorProps> = ({
  category,
  workPhotos,
  samplePresets,
  onUpdatePhotos,
  onUploadWorkFile,
}) => {
  const experience = useMemo(() => getCategoryExperience(category), [category]);
  const photoSubCategoryOptions = useMemo(() => {
    const existingCats = workPhotos
      .map((wp) => wp.subCategory?.trim())
      .filter((x): x is string => Boolean(x));
    return Array.from(new Set([...experience.suggestedSubCategories, ...existingCats]));
  }, [experience.suggestedSubCategories, workPhotos]);

  const [newPhotoUrl, setNewPhotoUrl] = useState(samplePresets[0]?.url || 'svg:plumbing-pipes');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoCatChoice, setNewPhotoCatChoice] = useState(
    experience.suggestedSubCategories[0] || 'Core Services'
  );
  const [customPhotoCat, setCustomPhotoCat] = useState('');

  const resolvedNewPhotoCat =
    newPhotoCatChoice === '__custom__'
      ? customPhotoCat.trim() || 'General Work'
      : newPhotoCatChoice || experience.suggestedSubCategories[0] || 'General Work';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {workPhotos.map((wp, idx) => {
          const currentCat = inferPhotoSubCategory(wp, category);
          return (
            <div
              key={wp.id}
              className="space-y-2 p-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]"
            >
              <WorkPhotoTile url={wp.url} caption={wp.caption} />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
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
                    aria-label={`Photo category for ${wp.caption}`}
                    className="flex-1 min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs font-semibold text-[#1B5E3F]"
                  >
                    {photoSubCategoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onUpdatePhotos(workPhotos.filter((x) => x.id !== wp.id))}
                    className="text-xs text-[#B91C1C] font-medium shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <p className="text-xs text-[#5E6266] leading-snug">{wp.caption}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2.5">
        <p className="text-xs font-semibold text-[#181A1B]">
          Add a categorized photo (customers can filter your Photos tab by category)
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
                  Album: {cat}
                </option>
              ))}
              <option value="__custom__">+ Custom photo category...</option>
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
            <span>Upload real photo to {resolvedNewPhotoCat}</span>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                await onUploadWorkFile(file, newPhotoCaption, resolvedNewPhotoCat);
                setNewPhotoCaption('');
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
