import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Layers,
  MessageSquare,
  Minus,
  Plus,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { AttachmentDoc, ProviderProfile, ServiceItem } from '../types';
import {
  ensureZarCurrencyText,
  formatServicePriceDisplay,
  formatZarAmount,
  getCategoryExperience,
  inferServiceSubCategory,
} from '../utils/categoryExperiences';
import { extractPricesFromRange } from '../utils/profileCompleteness';
import { AttachmentViewerModal } from './AttachmentViewerModal';
import { ServiceItemThumb, WorkPhotoTile } from './PortfolioVisual';

interface WhatWeDoShowcaseProps {
  provider: ProviderProfile;
  allowInAppChat: boolean;
  onBookWithQuote: (serviceNeeded: string, quoteSummaryDetails: string) => void;
  onAskInAppWithQuote: (quoteMessage: string) => void | Promise<void>;
}

interface QuoteLineItem {
  service: ServiceItem;
  subCategory: string;
  mode: 'per_unit' | 'fixed';
  qty: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

export const WhatWeDoShowcase: React.FC<WhatWeDoShowcaseProps> = ({
  provider,
  allowInAppChat,
  onBookWithQuote,
  onAskInAppWithQuote,
}) => {
  const experience = useMemo(() => getCategoryExperience(provider.category), [provider.category]);

  const groupedServices = useMemo(() => {
    const groups = new Map<string, ServiceItem[]>();
    for (const srv of provider.services) {
      const sub = inferServiceSubCategory(srv, provider.category);
      const list = groups.get(sub) || [];
      list.push(srv);
      groups.set(sub, list);
    }
    return Array.from(groups.entries()).map(([subCategory, items]) => ({
      subCategory,
      items,
    }));
  }, [provider.services, provider.category]);

  const subCategories = useMemo(
    () => groupedServices.map((g) => g.subCategory),
    [groupedServices]
  );

  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('ALL');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [unitQuantities, setUnitQuantities] = useState<Record<string, number>>({});
  const [fixedQuantities, setFixedQuantities] = useState<Record<string, number>>({});
  const [viewingAttachment, setViewingAttachment] = useState<AttachmentDoc | null>(null);
  const [previewItemPhoto, setPreviewItemPhoto] = useState<{
    url: string;
    name: string;
    caption?: string;
  } | null>(null);

  const hasTypedPriceList = Boolean(provider.typedPriceList?.trim());
  const priceAttachments = provider.priceListAttachments || [];

  const visibleGroups = useMemo(() => {
    if (selectedSubCategory === 'ALL') return groupedServices;
    return groupedServices.filter((g) => g.subCategory === selectedSubCategory);
  }, [groupedServices, selectedSubCategory]);

  const toggleGroup = (subCat: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [subCat]: !prev[subCat] }));
  };

  const setQty = (item: ServiceItem, nextRaw: number) => {
    const minQ = typeof item.minQty === 'number' && item.minQty > 0 ? item.minQty : 1;
    const maxQ = typeof item.maxQty === 'number' && item.maxQty >= minQ ? item.maxQty : 500;
    if (nextRaw <= 0) {
      setUnitQuantities((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      return;
    }
    const clamped = Math.max(minQ, Math.min(maxQ, Math.round(nextRaw)));
    setUnitQuantities((prev) => ({ ...prev, [item.id]: clamped }));
  };

  const setFixedQty = (item: ServiceItem, nextRaw: number) => {
    const maxQ = typeof item.maxQty === 'number' && item.maxQty >= 1 ? item.maxQty : 99;
    if (nextRaw <= 0) {
      setFixedQuantities((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      return;
    }
    const clamped = Math.max(1, Math.min(maxQ, Math.round(nextRaw)));
    setFixedQuantities((prev) => ({ ...prev, [item.id]: clamped }));
  };

  const quoteLines = useMemo<QuoteLineItem[]>(() => {
    const lines: QuoteLineItem[] = [];
    for (const srv of provider.services) {
      const subCategory = inferServiceSubCategory(srv, provider.category);
      if (srv.pricingMode === 'per_unit' && typeof srv.unitPriceZar === 'number' && srv.unitPriceZar > 0) {
        const qty = unitQuantities[srv.id] || 0;
        if (qty > 0) {
          lines.push({
            service: srv,
            subCategory,
            mode: 'per_unit',
            qty,
            unitPrice: srv.unitPriceZar,
            lineTotal: qty * srv.unitPriceZar,
          });
        }
      } else {
        const qty = fixedQuantities[srv.id] || 0;
        if (qty > 0) {
          const fixedNum =
            typeof srv.unitPriceZar === 'number' && srv.unitPriceZar > 0
              ? srv.unitPriceZar
              : extractPricesFromRange(srv.priceRange).length === 1
              ? extractPricesFromRange(srv.priceRange)[0]
              : null;
          lines.push({
            service: srv,
            subCategory,
            mode: 'fixed',
            qty,
            unitPrice: fixedNum,
            lineTotal: fixedNum !== null ? fixedNum * qty : null,
          });
        }
      }
    }
    return lines;
  }, [provider.services, provider.category, unitQuantities, fixedQuantities]);

  const quoteTotals = useMemo(() => {
    let knownTotal = 0;
    let hasVariableRange = false;
    for (const line of quoteLines) {
      if (typeof line.lineTotal === 'number') {
        knownTotal += line.lineTotal;
      } else {
        hasVariableRange = true;
      }
    }
    return { knownTotal, hasVariableRange };
  }, [quoteLines]);

  const buildQuoteText = () => {
    if (quoteLines.length === 0) return '';
    const itemLines = quoteLines.map((line) => {
      if (line.mode === 'per_unit' && line.unitPrice !== null && line.lineTotal !== null) {
        const unit = line.service.unitLabel || 'unit';
        return `• ${line.qty} × ${line.service.name} (${line.subCategory}) @ ${formatZarAmount(line.unitPrice)}/${unit} = ${formatZarAmount(line.lineTotal)}`;
      }
      if (line.unitPrice !== null && line.lineTotal !== null) {
        return `• ${line.qty} × ${line.service.name} (${line.subCategory}) @ ${formatZarAmount(line.unitPrice)} = ${formatZarAmount(line.lineTotal)}`;
      }
      return `• ${line.qty} × ${line.service.name} (${line.subCategory}) — ${formatServicePriceDisplay(line.service)}`;
    });
    const totalLine =
      quoteTotals.knownTotal > 0
        ? `Estimated Total: ${formatZarAmount(quoteTotals.knownTotal)}${
            quoteTotals.hasVariableRange ? ' + variable-range items' : ''
          }`
        : 'Estimate requested';
    return `Instant Quote Selection from "What We Do":\n${itemLines.join('\n')}\n${totalLine}`;
  };

  const resetQuote = () => {
    setUnitQuantities({});
    setFixedQuantities({});
  };

  const removeQuoteLine = (line: QuoteLineItem) => {
    if (line.mode === 'per_unit') {
      setUnitQuantities((prev) => {
        const copy = { ...prev };
        delete copy[line.service.id];
        return copy;
      });
    } else {
      setFixedQuantities((prev) => {
        const copy = { ...prev };
        delete copy[line.service.id];
        return copy;
      });
    }
  };

  return (
    <section className="space-y-4 sm:space-y-6">
      {/* Category-Tailored Storefront Header */}
      <div
        className="rounded-2xl border p-4 sm:p-6 space-y-3 sm:space-y-4"
        style={{
          backgroundColor: experience.headerBg,
          borderColor: experience.headerBorder,
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1 max-w-2xl">
            <p
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wide"
              style={{ color: experience.accentText }}
            >
              {provider.category} · {experience.kicker}
            </p>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-[#181A1B] leading-tight">
              {experience.headline}
            </h2>
            <p className="text-xs sm:text-base text-[#42464A] leading-relaxed">
              {experience.subtitle}
            </p>
          </div>

          {/* Sub-Category Dropdown Selector */}
          {subCategories.length > 0 && (
            <div className="w-full lg:w-72 shrink-0">
              <label
                htmlFor="what-we-do-subcategory"
                className="block text-xs font-semibold text-[#42464A] mb-1"
              >
                {experience.subCategorySelectLabel}
              </label>
              <div className="relative">
                <select
                  id="what-we-do-subcategory"
                  value={selectedSubCategory}
                  onChange={(e) => setSelectedSubCategory(e.target.value)}
                  className="w-full min-h-[42px] sm:min-h-[46px] pl-3 pr-9 rounded-xl border bg-white text-xs sm:text-sm font-semibold text-[#181A1B] appearance-none cursor-pointer"
                  style={{ borderColor: experience.accentBorder }}
                >
                  <option value="ALL">
                    All categories ({provider.services.length} items)
                  </option>
                  {groupedServices.map((grp) => (
                    <option key={grp.subCategory} value={grp.subCategory}>
                      {grp.subCategory} ({grp.items.length})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#5E6266]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Quick Sub-Category Switcher Bar */}
        {subCategories.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-2 border-t border-black/8">
            <button
              type="button"
              onClick={() => setSelectedSubCategory('ALL')}
              className={`min-h-[34px] sm:min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                selectedSubCategory === 'ALL'
                  ? 'bg-[#181A1B] text-white border-[#181A1B]'
                  : 'bg-white text-[#42464A] border-[#D4D0C5] hover:border-[#181A1B]'
              }`}
            >
              All ({provider.services.length})
            </button>
            {groupedServices.map((grp) => {
              const active = selectedSubCategory === grp.subCategory;
              return (
                <button
                  key={grp.subCategory}
                  type="button"
                  onClick={() => setSelectedSubCategory(grp.subCategory)}
                  className={`min-h-[34px] sm:min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'text-white border-transparent'
                      : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: experience.accentText }
                      : undefined
                  }
                >
                  {grp.subCategory} ({grp.items.length})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Typed Free-Form Price List & Visual Price List Files */}
      {(hasTypedPriceList || priceAttachments.length > 0) && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE8] pb-3">
            <div>
              <h3 className="font-display text-base sm:text-xl font-bold text-[#181A1B]">
                Published Price List &amp; Rates
              </h3>
              <p className="text-xs text-[#5E6266]">
                Full rates and custom packages shared by {provider.businessName}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onBookWithQuote('Price list / custom quote', '')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Request Custom Quote
            </button>
          </div>

          {hasTypedPriceList && (
            <div className="p-3.5 sm:p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-xs sm:text-base text-[#181A1B] leading-relaxed whitespace-pre-line font-medium">
              {provider.typedPriceList!
                .split('\n')
                .map((line) => ensureZarCurrencyText(line))
                .join('\n')}
            </div>
          )}

          {priceAttachments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                Download / Inspect Visual Price Lists
              </p>
              <div className="flex flex-wrap gap-2">
                {priceAttachments.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setViewingAttachment(doc)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#C6DFCD] bg-[#EEF5F0] hover:bg-[#E1EFE6] text-[#1B5E3F] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={15} />
                    <span className="truncate max-w-[180px]">{doc.name}</span>
                    <span className="inline-flex items-center gap-1 text-[#181A1B] bg-white px-2 py-0.5 rounded-md text-xs">
                      <Eye size={12} />
                      View
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty Fallback */}
      {groupedServices.length === 0 && !hasTypedPriceList && priceAttachments.length === 0 && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 text-center space-y-3">
          <p className="text-sm sm:text-base text-[#42464A]">
            {provider.businessName} hasn’t added specific menu items yet. You can request a custom
            quote anytime.
          </p>
          <button
            type="button"
            onClick={() => onBookWithQuote('Custom job / quote', '')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer"
          >
            Ask for a Quote
          </button>
        </div>
      )}

      {/* Sub-Category Sections & Live Quote Controls */}
      <div className="space-y-3.5 sm:space-y-4">
        {visibleGroups.map((group) => {
          const isCollapsed =
            selectedSubCategory === 'ALL' && Boolean(collapsedGroups[group.subCategory]);

          return (
            <div
              key={group.subCategory}
              className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => {
                  if (selectedSubCategory === 'ALL') toggleGroup(group.subCategory);
                }}
                aria-expanded={!isCollapsed}
                className="w-full px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 bg-[#FAF9F6] border-b border-[#ECEAE3] text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Layers size={17} style={{ color: experience.accentText }} className="shrink-0" />
                  <h3 className="font-display text-base sm:text-xl font-bold text-[#181A1B] truncate">
                    {group.subCategory}
                  </h3>
                  <span className="text-xs font-medium text-[#5E6266] tabular-nums shrink-0">
                    ({group.items.length})
                  </span>
                </div>
                {selectedSubCategory === 'ALL' && (
                  <span className="text-xs font-semibold text-[#5E6266] inline-flex items-center gap-1 shrink-0">
                    <span>{isCollapsed ? 'Show options' : 'Hide'}</span>
                    {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </span>
                )}
              </button>

              {!isCollapsed && (
                <div className="divide-y divide-[#F0EEE8]">
                  {group.items.map((item) => {
                    const isPerUnit =
                      item.pricingMode === 'per_unit' &&
                      typeof item.unitPriceZar === 'number' &&
                      item.unitPriceZar > 0;
                    const unitQty = unitQuantities[item.id] || 0;
                    const fixedQty = fixedQuantities[item.id] || 0;
                    const isSelected = isPerUnit ? unitQty > 0 : fixedQty > 0;
                    const minQty =
                      typeof item.minQty === 'number' && item.minQty > 0 ? item.minQty : 1;
                    const unitLabel = (item.unitLabel || experience.defaultUnitLabel).trim();

                    const fixedUnitNum =
                      !isPerUnit
                        ? typeof item.unitPriceZar === 'number' && item.unitPriceZar > 0
                          ? item.unitPriceZar
                          : extractPricesFromRange(item.priceRange).length === 1
                          ? extractPricesFromRange(item.priceRange)[0]
                          : null
                        : null;

                    const liveLineTotal =
                      isPerUnit && unitQty > 0 && item.unitPriceZar
                        ? unitQty * item.unitPriceZar
                        : !isPerUnit && fixedQty > 0 && fixedUnitNum !== null
                        ? fixedQty * fixedUnitNum
                        : null;

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 sm:px-6 sm:py-4.5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 transition-colors ${
                          isSelected ? 'bg-[#EEF5F0]/55' : 'bg-white'
                        }`}
                      >
                        {/* Left Optional Photo + Item Details */}
                        <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                          {item.imageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewItemPhoto({
                                  url: item.imageUrl!,
                                  name: item.name,
                                  caption: [item.packSummary, item.servesLabel]
                                    .filter(Boolean)
                                    .join(' · '),
                                })
                              }
                              aria-label={`View photo for ${item.name}`}
                              className="cursor-pointer group/img focus:outline-none focus:ring-2 focus:ring-[#1B5E3F] rounded-xl shrink-0"
                            >
                              <ServiceItemThumb
                                url={item.imageUrl}
                                alt={item.name}
                                sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                              />
                            </button>
                          )}

                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <h4 className="font-semibold text-sm sm:text-base text-[#181A1B] leading-snug">
                                {item.name}
                              </h4>
                              <span
                                className="text-sm sm:text-base font-bold tabular-nums whitespace-nowrap"
                                style={{ color: experience.accentText }}
                              >
                                {formatServicePriceDisplay(item)}
                              </span>
                            </div>

                            {item.packSummary && (
                              <p className="text-xs font-medium text-[#5E6266]">
                                {item.packSummary}
                              </p>
                            )}

                            {item.description && (
                              <p className="text-xs sm:text-sm text-[#42464A] leading-relaxed">
                                {item.description}
                              </p>
                            )}

                            {/* Serves, Allergens & Dietary Metadata (clean unboxed text) */}
                            {(item.servesLabel || item.allergens || item.dietaryNotes) && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                                {item.servesLabel && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B]">
                                    <Users size={13} className="text-[#1B5E3F] shrink-0" />
                                    <span>{item.servesLabel}</span>
                                  </span>
                                )}
                                {item.allergens && (
                                  <span className="inline-flex items-center gap-1 font-medium text-[#9A3412]">
                                    <AlertTriangle size={13} className="text-[#D97706] shrink-0" />
                                    <span>Allergens: {item.allergens}</span>
                                  </span>
                                )}
                                {item.dietaryNotes && (
                                  <span className="font-medium text-[#1B5E3F]">
                                    · {item.dietaryNotes}
                                  </span>
                                )}
                              </div>
                            )}

                            {isPerUnit ? (
                              <p className="text-[11px] sm:text-xs text-[#1B5E3F] font-medium">
                                Instant quote per {unitLabel}
                                {minQty > 1 ? ` · Minimum ${minQty} ${unitLabel}s` : ''}
                              </p>
                            ) : (
                              <p className="text-[11px] sm:text-xs text-[#5E6266]">
                                Fixed / preset option — choose quantity if needed
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Interactive Quote Control */}
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {isPerUnit && item.unitPriceZar ? (
                            <div className="flex flex-col sm:items-end gap-2">
                              <div className="flex items-center gap-2">
                                <div className="inline-flex items-center rounded-xl border border-[#D4D0C5] bg-white overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (unitQty <= minQty) {
                                        setQty(item, 0);
                                      } else {
                                        setQty(item, unitQty - 1);
                                      }
                                    }}
                                    disabled={unitQty === 0}
                                    aria-label={`Decrease quantity for ${item.name}`}
                                    className="min-h-[40px] w-10 flex items-center justify-center text-[#181A1B] hover:bg-[#FAF9F6] disabled:opacity-35 cursor-pointer"
                                  >
                                    <Minus size={15} />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    max={item.maxQty || 500}
                                    value={unitQty || ''}
                                    placeholder="0"
                                    aria-label={`Quantity of ${item.name}`}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      if (!Number.isFinite(val) || val <= 0) {
                                        setQty(item, 0);
                                      } else {
                                        setQty(item, val);
                                      }
                                    }}
                                    className="w-12 sm:w-14 min-h-[40px] text-center text-sm font-bold text-[#181A1B] tabular-nums border-x border-[#E5E3DC] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setQty(item, unitQty === 0 ? minQty : unitQty + 1)}
                                    aria-label={`Increase quantity for ${item.name}`}
                                    className="min-h-[40px] w-10 flex items-center justify-center text-[#181A1B] hover:bg-[#FAF9F6] cursor-pointer"
                                  >
                                    <Plus size={15} />
                                  </button>
                                </div>

                                {liveLineTotal !== null && (
                                  <div className="px-2.5 py-1.5 rounded-xl bg-[#1B5E3F] text-white text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap">
                                    {formatZarAmount(liveLineTotal)}
                                  </div>
                                )}
                              </div>

                              {/* Quick quantity presets (e.g. 6, 12, 24 cupcakes) */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {Array.from(
                                  new Set([minQty, ...experience.quickQuantities])
                                )
                                  .filter(
                                    (q) =>
                                      q >= minQty &&
                                      q <= (item.maxQty || 500)
                                  )
                                  .slice(0, 4)
                                  .map((presetQty) => {
                                    const active = unitQty === presetQty;
                                    return (
                                      <button
                                        key={presetQty}
                                        type="button"
                                        onClick={() =>
                                          setQty(item, active ? 0 : presetQty)
                                        }
                                        className={`px-2 py-1 rounded-lg text-[11px] sm:text-xs font-semibold border tabular-nums cursor-pointer ${
                                          active
                                            ? 'bg-[#181A1B] text-white border-[#181A1B]'
                                            : 'bg-white text-[#42464A] border-[#D4D0C5] hover:border-[#181A1B]'
                                        }`}
                                      >
                                        {presetQty} {presetQty === 1 ? unitLabel : `${unitLabel}s`}
                                      </button>
                                    );
                                  })}
                              </div>
                            </div>
                          ) : fixedQty === 0 ? (
                            <button
                              type="button"
                              onClick={() => setFixedQty(item, 1)}
                              className="min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 border bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#1B5E3F] hover:text-[#1B5E3F] transition-colors cursor-pointer"
                            >
                              <Plus size={15} />
                              <span>Select option</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="inline-flex items-center rounded-xl border border-[#1B5E3F] bg-white overflow-hidden shadow-2xs">
                                <button
                                  type="button"
                                  onClick={() => setFixedQty(item, fixedQty - 1)}
                                  aria-label={`Decrease quantity for ${item.name}`}
                                  className="min-h-[40px] w-10 flex items-center justify-center text-[#1B5E3F] hover:bg-[#EEF5F0] cursor-pointer"
                                >
                                  <Minus size={15} />
                                </button>
                                <span
                                  aria-label={`Selected quantity of ${item.name}: ${fixedQty}`}
                                  className="w-10 sm:w-12 min-h-[40px] flex items-center justify-center text-sm font-bold text-[#181A1B] tabular-nums border-x border-[#C6DFCD] bg-[#EEF5F0]/40"
                                >
                                  {fixedQty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setFixedQty(item, fixedQty + 1)}
                                  aria-label={`Increase quantity for ${item.name}`}
                                  className="min-h-[40px] w-10 flex items-center justify-center text-[#1B5E3F] hover:bg-[#EEF5F0] cursor-pointer"
                                >
                                  <Plus size={15} />
                                </button>
                              </div>

                              {liveLineTotal !== null && (
                                <div className="px-2.5 py-1.5 rounded-xl bg-[#1B5E3F] text-white text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap">
                                  {formatZarAmount(liveLineTotal)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Live Instant Quote / Estimate Summary Bar */}
      {quoteLines.length > 0 && (
        <div className="bg-white rounded-2xl border-2 border-[#1B5E3F] p-4 sm:p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F0EEE8] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center shrink-0">
                <Calculator size={19} />
              </div>
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#181A1B]">
                  Your Instant Estimate ({quoteLines.length}{' '}
                  {quoteLines.length === 1 ? 'item' : 'items'})
                </h3>
                <p className="text-xs text-[#5E6266]">
                  Calculated live — review your total before ordering or messaging{' '}
                  {provider.ownerName}.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetQuote}
              className="min-h-[34px] px-3 rounded-lg border border-[#E5E3DC] text-xs font-medium text-[#5E6266] hover:text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Clear estimate</span>
            </button>
          </div>

          <div className="space-y-2 text-xs sm:text-sm">
            {quoteLines.map((line) => (
              <div
                key={line.service.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F6F5F0] last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-[#181A1B]">
                    {line.qty} × {line.service.name}
                  </span>
                  <span className="text-xs text-[#5E6266] ml-1.5">({line.subCategory})</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-[#181A1B] tabular-nums">
                    {line.lineTotal !== null
                      ? formatZarAmount(line.lineTotal)
                      : formatServicePriceDisplay(line.service)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeQuoteLine(line)}
                    aria-label={`Remove ${line.service.name} from estimate`}
                    title={`Remove ${line.service.name}`}
                    className="w-7 h-7 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#ECEAE3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <span className="text-xs font-medium text-[#5E6266] block">
                Estimated total
              </span>
              <span className="font-display text-xl sm:text-2xl font-bold text-[#1B5E3F] tabular-nums">
                {quoteTotals.knownTotal > 0
                  ? `${formatZarAmount(quoteTotals.knownTotal)}${
                      quoteTotals.hasVariableRange ? ' + variable items' : ''
                    }`
                  : 'See item ranges above'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allowInAppChat && (
                <button
                  type="button"
                  onClick={() => onAskInAppWithQuote(buildQuoteText())}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <MessageSquare size={16} />
                  <span>Send Quote in App</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const summaryTitle =
                    quoteLines.length === 1
                      ? `${quoteLines[0].qty} × ${quoteLines[0].service.name}`
                      : `${quoteLines.length} items from What We Do`;
                  onBookWithQuote(summaryTitle, buildQuoteText());
                }}
                className="min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <CalendarCheck2 size={17} />
                <span>{experience.quoteActionLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingAttachment && (
        <AttachmentViewerModal
          attachment={viewingAttachment}
          onClose={() => setViewingAttachment(null)}
        />
      )}

      {previewItemPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewItemPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label={previewItemPhoto.name}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden border border-[#E5E3DC] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 bg-[#FAF9F6]">
              <WorkPhotoTile
                url={previewItemPhoto.url}
                caption={previewItemPhoto.name}
                aspectClass="aspect-auto"
              />
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-t border-[#ECEAE3]">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#181A1B] truncate">
                  {previewItemPhoto.name}
                </p>
                {previewItemPhoto.caption && (
                  <p className="text-xs text-[#5E6266] truncate">{previewItemPhoto.caption}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItemPhoto(null)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
