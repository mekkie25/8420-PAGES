import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  MapPin,
  Package,
  Phone,
  Plus,
  Receipt,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  ProfileSectionConfig,
  ProfileSectionEntry,
  ProfileSectionKind,
  ProviderProfile,
  Review,
} from '../types';
import {
  createNewSectionConfig,
  CUSTOM_SECTION_TEMPLATES,
  getResolvedProfileSections,
  getSectionMeta,
  hasSectionPublishedContent,
  READY_MADE_SECTION_OPTIONS,
  syncQualificationsFromSections,
} from '../utils/profileSections';

interface ProfileSectionsEditorProps {
  draft: ProviderProfile;
  reviews: Review[];
  onChange: (nextDraft: ProviderProfile) => void;
  onOpenPublicPreview: () => void;
}

function getKindIcon(kind: ProfileSectionKind) {
  switch (kind) {
    case 'services':
      return <Layers size={16} />;
    case 'products':
      return <Package size={16} />;
    case 'prices':
      return <Receipt size={16} />;
    case 'contact':
      return <Phone size={16} />;
    case 'reviews':
      return <Star size={16} />;
    case 'qualifications':
      return <Award size={16} />;
    case 'portfolio':
      return <ImageIcon size={16} />;
    case 'hours':
      return <Clock size={16} />;
    case 'custom':
    default:
      return <Sparkles size={16} />;
  }
}

export const ProfileSectionsEditor: React.FC<ProfileSectionsEditorProps> = ({
  draft,
  reviews,
  onChange,
  onOpenPublicPreview,
}) => {
  const sections = getResolvedProfileSections(draft);
  const [expandedId, setExpandedId] = useState<string | null>(sections[0]?.id || null);
  const [customTitleInput, setCustomTitleInput] = useState('');

  const visibleReviews = reviews.filter((r) => r.providerId === draft.id && !r.hiddenByAdmin);

  const commitSections = (nextSections: ProfileSectionConfig[]) => {
    const syncedQuals = syncQualificationsFromSections(nextSections, '');
    onChange({
      ...draft,
      profileSections: nextSections,
      qualifications: syncedQuals,
    });
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    commitSections(copy);
  };

  const toggleSectionEnabled = (sectionId: string) => {
    const next = sections.map((sec) =>
      sec.id === sectionId ? { ...sec, enabled: !sec.enabled } : sec
    );
    commitSections(next);
  };

  const updateSectionField = (
    sectionId: string,
    patch: Partial<ProfileSectionConfig>
  ) => {
    const next = sections.map((sec) =>
      sec.id === sectionId ? { ...sec, ...patch } : sec
    );
    commitSections(next);
  };

  const removeCustomSection = (sectionId: string) => {
    const next = sections.filter((sec) => sec.id !== sectionId);
    commitSections(next);
    if (expandedId === sectionId) setExpandedId(null);
  };

  const addEntry = (sectionId: string) => {
    const newEntry: ProfileSectionEntry = {
      id: `entry-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      heading: '',
      detail: '',
      badge: '',
    };
    const next = sections.map((sec) =>
      sec.id === sectionId ? { ...sec, entries: [...sec.entries, newEntry] } : sec
    );
    commitSections(next);
    setExpandedId(sectionId);
  };

  const updateEntry = (
    sectionId: string,
    entryId: string,
    patch: Partial<ProfileSectionEntry>
  ) => {
    const next = sections.map((sec) =>
      sec.id === sectionId
        ? {
            ...sec,
            entries: sec.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
          }
        : sec
    );
    commitSections(next);
  };

  const moveEntry = (sectionId: string, entryIndex: number, dir: -1 | 1) => {
    const next = sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const target = entryIndex + dir;
      if (target < 0 || target >= sec.entries.length) return sec;
      const copy = [...sec.entries];
      const [moved] = copy.splice(entryIndex, 1);
      copy.splice(target, 0, moved);
      return { ...sec, entries: copy };
    });
    commitSections(next);
  };

  const removeEntry = (sectionId: string, entryId: string) => {
    const next = sections.map((sec) =>
      sec.id === sectionId
        ? { ...sec, entries: sec.entries.filter((e) => e.id !== entryId) }
        : sec
    );
    commitSections(next);
  };

  const handleAddOrRestoreReadyMade = (kind: Exclude<ProfileSectionKind, 'custom'>) => {
    const existing = sections.find((s) => s.kind === kind);
    if (existing) {
      if (!existing.enabled) {
        const next = sections.map((s) =>
          s.id === existing.id ? { ...s, enabled: true } : s
        );
        commitSections(next);
      }
      setExpandedId(existing.id);
      return;
    }
    const created = createNewSectionConfig(kind);
    const next = [...sections, created];
    commitSections(next);
    setExpandedId(created.id);
  };

  const handleAddCustomSection = (title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const existingHidden = sections.find(
      (s) => s.kind === 'custom' && s.title.toLowerCase() === clean.toLowerCase() && !s.enabled
    );
    if (existingHidden) {
      const next = sections.map((s) =>
        s.id === existingHidden.id ? { ...s, enabled: true } : s
      );
      commitSections(next);
      setExpandedId(existingHidden.id);
      return;
    }
    const created = createNewSectionConfig('custom', clean);
    const next = [...sections, created];
    commitSections(next);
    setExpandedId(created.id);
    setCustomTitleInput('');
  };

  const publishedCount = sections.filter(
    (s) => s.enabled && hasSectionPublishedContent(s, draft, visibleReviews)
  ).length;
  const hiddenCount = sections.filter((s) => !s.enabled).length;

  return (
    <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-6 space-y-5">
      {/* Header + Preview Public Profile Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display font-bold text-lg sm:text-xl text-[#181A1B]">
              Manage sections
            </h3>
            <span className="text-xs font-semibold text-[#1B5E3F] bg-[#EEF5F0] px-2.5 py-0.5 rounded-lg tabular-nums">
              {publishedCount} visible on profile
            </span>
            {hiddenCount > 0 && (
              <span className="text-xs font-medium text-[#5E6266] bg-[#FAF9F6] border border-[#E5E3DC] px-2.5 py-0.5 rounded-lg tabular-nums">
                {hiddenCount} hidden (saved)
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#5E6266]">
            Choose which tabs appear on your public business profile, edit or add multiple items,
            reorder them, or hide sections without losing saved content. Empty sections are
            automatically hidden from visitors.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPublicPreview}
          className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Eye size={17} />
          <span>Preview public profile</span>
        </button>
      </div>

      {/* Configured Sections List (in exact public order) */}
      <div className="space-y-3">
        {sections.map((section, idx) => {
          const isExpanded = expandedId === section.id;
          const hasContent = hasSectionPublishedContent(section, draft, visibleReviews);
          const meta = getSectionMeta(section.kind);
          const customTemplate =
            section.kind === 'custom'
              ? CUSTOM_SECTION_TEMPLATES.find(
                  (t) => t.title.toLowerCase() === section.title.toLowerCase()
                )
              : undefined;

          const entryHeadingLabel = customTemplate?.entryHeadingLabel || meta.entryHeadingLabel;
          const entryHeadingPlaceholder =
            customTemplate?.entryHeadingPlaceholder || meta.entryHeadingPlaceholder;
          const entryBadgeLabel = customTemplate?.entryBadgeLabel || meta.entryBadgeLabel;
          const entryBadgePlaceholder =
            customTemplate?.entryBadgePlaceholder || meta.entryBadgePlaceholder;
          const entryDetailPlaceholder =
            customTemplate?.entryDetailPlaceholder || meta.entryDetailPlaceholder;
          const contentPlaceholder =
            customTemplate?.contentPlaceholder || meta.contentPlaceholder;

          return (
            <div
              key={section.id}
              className={`rounded-2xl border transition-colors ${
                section.enabled
                  ? 'border-[#D4D0C5] bg-white'
                  : 'border-[#E5E3DC] bg-[#FAF9F6] opacity-90'
              }`}
            >
              {/* Section Row Header — Mobile Friendly >= 44px Controls */}
              <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : section.id)}
                  className="flex items-start sm:items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      section.enabled && hasContent
                        ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                        : 'bg-[#EFECE6] text-[#5E6266]'
                    }`}
                  >
                    {getKindIcon(section.kind)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-semibold text-base text-[#181A1B] truncate">
                        {section.title || meta.defaultTitle}
                      </span>
                      {section.kind === 'custom' && (
                        <span className="text-[11px] font-semibold text-[#5E6266] bg-[#FAF9F6] border border-[#E5E3DC] px-2 py-0.5 rounded-md">
                          Custom
                        </span>
                      )}
                      {!section.enabled ? (
                        <span className="text-[11px] font-semibold text-[#78350F] bg-[#FEF9EC] border border-[#F5E0A3] px-2 py-0.5 rounded-md">
                          Hidden (saved)
                        </span>
                      ) : !hasContent ? (
                        <span className="text-[11px] font-semibold text-[#B45309] bg-[#FEF9EC] px-2 py-0.5 rounded-md">
                          Empty — hidden until content added
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#1B5E3F] bg-[#EEF5F0] px-2 py-0.5 rounded-md">
                          Live tab
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5E6266] mt-0.5 truncate">
                      {section.entries.length > 0
                        ? `${section.entries.length} ${
                            section.entries.length === 1 ? 'entry' : 'entries'
                          }${section.content ? ' · + overview text' : ''}`
                        : section.content
                        ? section.content
                        : meta.shortHint}
                    </p>
                  </div>
                </button>

                {/* Mobile & Desktop Action Controls */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    aria-label={`Move ${section.title} up`}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] bg-white hover:border-[#181A1B] disabled:opacity-35 flex items-center justify-center text-[#181A1B] cursor-pointer"
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    aria-label={`Move ${section.title} down`}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] bg-white hover:border-[#181A1B] disabled:opacity-35 flex items-center justify-center text-[#181A1B] cursor-pointer"
                  >
                    <ArrowDown size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleSectionEnabled(section.id)}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      section.enabled
                        ? 'border-[#D4D0C5] bg-white text-[#42464A] hover:border-[#181A1B]'
                        : 'border-[#1B5E3F] bg-[#EEF5F0] text-[#1B5E3F]'
                    }`}
                  >
                    {section.enabled ? (
                      <>
                        <EyeOff size={14} />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw size={14} />
                        <span>Restore</span>
                      </>
                    )}
                  </button>

                  {section.kind === 'custom' && (
                    <button
                      type="button"
                      onClick={() => removeCustomSection(section.id)}
                      aria-label={`Delete ${section.title}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : section.id)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#181A1B] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{isExpanded ? 'Done' : 'Edit'}</span>
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>
                </div>
              </div>

              {/* Expanded Inline Section Content & Entries Editor */}
              {isExpanded && (
                <div className="border-t border-[#ECEAE3] p-3.5 sm:p-5 bg-[#FAF9F6]/70 space-y-4 rounded-b-2xl">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#181A1B] mb-1">
                        Section tab heading
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={section.title}
                        onChange={(e) =>
                          updateSectionField(section.id, { title: e.target.value })
                        }
                        placeholder={meta.defaultTitle}
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm font-semibold text-[#181A1B]"
                      />
                    </div>

                    <div className="flex items-end">
                      <div className="w-full p-2.5 rounded-xl bg-white border border-[#ECEAE3] text-xs text-[#5E6266]">
                        {section.kind === 'services' &&
                          'Automatically shows your Services Catalog below, plus any extra notes or highlights you add here.'}
                        {section.kind === 'products' &&
                          'Add each product you offer as an entry below with name, price tag, and description.'}
                        {section.kind === 'prices' &&
                          'Add price list rows below (or leave entries blank to pull priced services automatically).'}
                        {section.kind === 'contact' &&
                          'Automatically displays your active Call, WhatsApp, In-App Chat, Email, Website, and hours.'}
                        {section.kind === 'reviews' &&
                          'Displays verified 8420 Pages customer reviews automatically when available.'}
                        {section.kind === 'qualifications' &&
                          'Add each trade certificate, licence, or food safety check as a separate entry below.'}
                        {section.kind === 'portfolio' &&
                          'Automatically shows your categorized work photos gallery plus any featured project entries.'}
                        {section.kind === 'hours' &&
                          'Displays your operating hours & call window, plus custom schedule rows added below.'}
                        {section.kind === 'custom' &&
                          'Write an overview paragraph and/or add structured entries below (e.g. suburbs, projects, or specials).'}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#181A1B] mb-1">
                      {meta.contentLabel}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={1200}
                      value={section.content || ''}
                      onChange={(e) =>
                        updateSectionField(section.id, { content: e.target.value })
                      }
                      placeholder={contentPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                    />
                  </div>

                  {/* Multi-Entry List */}
                  {meta.supportsEntries && (
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#181A1B]">
                          Entries in “{section.title || meta.defaultTitle}” ({section.entries.length})
                        </p>
                        <button
                          type="button"
                          onClick={() => addEntry(section.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus size={15} />
                          <span>Add {entryHeadingLabel.toLowerCase()}</span>
                        </button>
                      </div>

                      {section.entries.length === 0 ? (
                        <div className="p-3.5 rounded-xl border border-dashed border-[#D4D0C5] bg-white text-xs text-[#5E6266]">
                          No entries added yet. Tap <strong>Add {entryHeadingLabel.toLowerCase()}</strong> to add one or multiple items.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {section.entries.map((entry, entryIdx) => (
                            <div
                              key={entry.id}
                              className="p-3 rounded-xl bg-white border border-[#E5E3DC] space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5E6266]">
                                  Item {entryIdx + 1}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={entryIdx === 0}
                                    onClick={() => moveEntry(section.id, entryIdx, -1)}
                                    aria-label="Move entry up"
                                    className="min-h-[38px] min-w-[38px] rounded-lg border border-[#E5E3DC] disabled:opacity-35 flex items-center justify-center text-[#181A1B] cursor-pointer"
                                  >
                                    <ArrowUp size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={entryIdx === section.entries.length - 1}
                                    onClick={() => moveEntry(section.id, entryIdx, 1)}
                                    aria-label="Move entry down"
                                    className="min-h-[38px] min-w-[38px] rounded-lg border border-[#E5E3DC] disabled:opacity-35 flex items-center justify-center text-[#181A1B] cursor-pointer"
                                  >
                                    <ArrowDown size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeEntry(section.id, entry.id)}
                                    aria-label="Remove entry"
                                    className="min-h-[38px] min-w-[38px] rounded-lg border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                                    {entryHeadingLabel}
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={120}
                                    value={entry.heading}
                                    onChange={(e) =>
                                      updateEntry(section.id, entry.id, { heading: e.target.value })
                                    }
                                    placeholder={entryHeadingPlaceholder}
                                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] text-sm text-[#181A1B]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                                    {entryBadgeLabel || 'Price / Tag (optional)'}
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={60}
                                    value={entry.badge || ''}
                                    onChange={(e) =>
                                      updateEntry(section.id, entry.id, { badge: e.target.value })
                                    }
                                    placeholder={entryBadgePlaceholder || 'Optional'}
                                    className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] text-sm text-[#181A1B]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                                  {meta.entryDetailLabel}
                                </label>
                                <textarea
                                  rows={2}
                                  maxLength={500}
                                  value={entry.detail || ''}
                                  onChange={(e) =>
                                    updateEntry(section.id, entry.id, { detail: e.target.value })
                                  }
                                  placeholder={entryDetailPlaceholder}
                                  className="w-full px-3 py-2 rounded-lg border border-[#D4D0C5] text-sm text-[#181A1B]"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Ready-Made Sections */}
      <div className="pt-3 border-t border-[#F0EEE8] space-y-3">
        <div>
          <h4 className="font-display font-semibold text-sm sm:text-base text-[#181A1B]">
            Ready-made sections
          </h4>
          <p className="text-xs text-[#5E6266]">
            Tap any section below to add it, restore a hidden section with saved content, or jump
            straight to editing it.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {READY_MADE_SECTION_OPTIONS.map((opt) => {
            const existing = sections.find((s) => s.kind === opt.kind);
            const isEnabled = Boolean(existing?.enabled);
            const isHidden = Boolean(existing && !existing.enabled);

            return (
              <button
                key={opt.kind}
                type="button"
                onClick={() => handleAddOrRestoreReadyMade(opt.kind)}
                className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors flex items-start gap-2.5 cursor-pointer ${
                  isEnabled
                    ? 'border-[#C6DFCD] bg-[#EEF5F0]/70 text-[#181A1B]'
                    : isHidden
                    ? 'border-[#F5E0A3] bg-[#FEF9EC] text-[#78350F]'
                    : 'border-[#E5E3DC] bg-white hover:border-[#1B5E3F]'
                }`}
              >
                <div className="mt-0.5 text-[#1B5E3F] shrink-0">
                  {isEnabled ? <Check size={15} /> : isHidden ? <RotateCcw size={15} /> : <Plus size={15} />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-[#181A1B] truncate">
                    {opt.defaultTitle}
                  </p>
                  <p className="text-[11px] text-[#5E6266] leading-tight mt-0.5">
                    {isEnabled
                      ? 'Active · tap to edit'
                      : isHidden
                      ? 'Hidden · tap to restore'
                      : opt.shortHint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Add Custom Section */}
      <div className="pt-3 border-t border-[#F0EEE8] space-y-3">
        <div>
          <h4 className="font-display font-semibold text-sm sm:text-base text-[#181A1B]">
            Add a custom section
          </h4>
          <p className="text-xs text-[#5E6266]">
            Pick a quick local template or enter any custom heading you want.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {CUSTOM_SECTION_TEMPLATES.filter((t) => t.id !== 'custom_blank').map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleAddCustomSection(tpl.title)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] hover:border-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {tpl.id === 'delivery_areas' ? (
                <MapPin size={14} className="text-[#1B5E3F]" />
              ) : (
                <FileText size={14} className="text-[#1B5E3F]" />
              )}
              <span>+ {tpl.title}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            maxLength={60}
            value={customTitleInput}
            onChange={(e) => setCustomTitleInput(e.target.value)}
            placeholder="Or type a custom title (e.g. Fleet Maintenance, Catering Menu)..."
            className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
          />
          <button
            type="button"
            disabled={customTitleInput.trim().length < 2}
            onClick={() => handleAddCustomSection(customTitleInput)}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={16} />
            <span>Add Custom Section</span>
          </button>
        </div>
      </div>
    </div>
  );
};
