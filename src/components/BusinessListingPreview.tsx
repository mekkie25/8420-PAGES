import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { AvatarShape, PortfolioPhoto, ProviderProfile, ServiceItem } from '../types';
import { AVATAR_SHAPE_OPTIONS, ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ProviderCard } from './ProviderCard';
import { formatServicePriceDisplay } from '../utils/categoryExperiences';
import { validateEmailAddress, validatePhoneNumber, ValidationResult } from '../utils/contactValidation';
import { ContactInstructionsEditor } from './ContactInstructionsEditor';

interface BusinessListingPreviewProps {
  form: ProviderProfile;
  categories: string[];
  customCategory: string;
  resolvedCategory: string;
  onUpdateForm: (updater: (prev: ProviderProfile) => ProviderProfile) => void;
  onUpdateCustomCategory: (next: string) => void;
  onUploadProfilePhoto: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUploadCoverPhoto: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenCropCover: () => void;
  onOpenCropProfile: () => void;
  onUploadWorkFilesBatch: (files: File[], caption: string, subCategory: string) => Promise<void>;
  onBackToStep: () => void;
  onGoToStep5: () => void;
}

type ActivePreviewField =
  | 'businessName'
  | 'ownerAndExp'
  | 'category'
  | 'serviceArea'
  | 'workingHours'
  | 'description'
  | 'contact'
  | 'instructions'
  | 'addService'
  | null;

type BannerSizeMode = 'compact' | 'standard' | 'large';
type GalleryGridSize = 'compact' | 'standard' | 'large';

export const BusinessListingPreview: React.FC<BusinessListingPreviewProps> = ({
  form,
  categories,
  customCategory,
  resolvedCategory,
  onUpdateForm,
  onUpdateCustomCategory,
  onUploadProfilePhoto,
  onUploadCoverPhoto,
  onOpenCropCover,
  onOpenCropProfile,
  onUploadWorkFilesBatch,
  onBackToStep,
  onGoToStep5,
}) => {
  const [activeField, setActiveField] = useState<ActivePreviewField>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const [bannerSize, setBannerSize] = useState<BannerSizeMode>('standard');
  const [gallerySize, setGallerySize] = useState<GalleryGridSize>('standard');
  const [dragPhotoIdx, setDragPhotoIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [uploadingWork, setUploadingWork] = useState(false);

  const previewProvider: ProviderProfile = {
    ...form,
    category: form.category || resolvedCategory,
    businessName: form.businessName.trim() || 'Your Business Name',
    ownerName: form.ownerName.trim() || 'Business Owner',
    description:
      form.description.trim() ||
      'Trusted local services in Postmasburg (8420). Click here to write your business description.',
  };

  const bannerHeightClass =
    bannerSize === 'compact'
      ? 'h-28 sm:h-32'
      : bannerSize === 'large'
      ? 'h-56 sm:h-72'
      : 'h-40 sm:h-48';

  const galleryColsClass =
    gallerySize === 'compact'
      ? 'grid-cols-2 sm:grid-cols-4'
      : gallerySize === 'large'
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-2 sm:grid-cols-3';

  const reorderWorkPhoto = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= form.workPhotos.length ||
      toIdx >= form.workPhotos.length
    ) {
      return;
    }
    onUpdateForm((prev) => {
      const next = [...prev.workPhotos];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, workPhotos: next };
    });
  };

  const emailCheck: ValidationResult =
    form.email.trim().length > 0
      ? validateEmailAddress(form.email, { required: false })
      : { valid: true, normalized: '' };
  const phoneCheck: ValidationResult =
    form.phone.trim().length > 0
      ? validatePhoneNumber(form.phone, { required: false, label: 'Cellphone number' })
      : { valid: true, normalized: '' };

  const handleAddQuickService = () => {
    if (!newServiceName.trim() || !newServicePrice.trim()) return;
    const item: ServiceItem = {
      id: `srv-${Date.now()}`,
      name: newServiceName.trim(),
      priceRange: newServicePrice.trim(),
      unitLabel: 'per job',
      pricingMode: 'fixed',
    };
    onUpdateForm((prev) => ({
      ...prev,
      services: [...prev.services, item],
    }));
    setNewServiceName('');
    setNewServicePrice('');
    setActiveField(null);
  };

  const handleWorkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingWork(true);
    try {
      await onUploadWorkFilesBatch(files, '', resolvedCategory);
    } finally {
      setUploadingWork(false);
    }
  };

  return (
    <div className="space-y-5 bg-[#FAF9F6] rounded-2xl border border-[#E5E3DC] p-4 sm:p-6">
      {/* Intro Banner & Image Preview Size Controls */}
      <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-3">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#1B5E3F]">
            Interactive Business Listing Preview
          </p>
          <p className="text-xs text-[#2D4A3A] mt-0.5">
            Click any detail below (business name, category, description, hours, contact info,
            services, or photos) to edit it directly here, or resize images to see how customers
            will view your page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#C6DFCD]/70 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-[#1B5E3F]">
            <Maximize2 size={12} />
            <span>Banner Size:</span>
          </span>
          {(['compact', 'standard', 'large'] as BannerSizeMode[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setBannerSize(sz)}
              className={`px-2 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                bannerSize === sz
                  ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                  : 'bg-white border-[#C6DFCD] text-[#181A1B]'
              }`}
            >
              {sz}
            </button>
          ))}

          <button
            type="button"
            onClick={() =>
              onUpdateForm((prev) => ({
                ...prev,
                coverFitMode: prev.coverFitMode === 'contain_border' ? 'cover' : 'contain_border',
              }))
            }
            className="px-2.5 py-1 rounded-lg border border-[#1B5E3F] bg-white text-[#1B5E3F] font-semibold cursor-pointer"
          >
            Cover Fit: {form.coverFitMode === 'contain_border' ? 'Auto-Borders (Full)' : 'Fill Crop'}
          </button>

          <span className="inline-flex items-center gap-1 font-semibold text-[#1B5E3F] ml-auto">
            <span>Photo Grid:</span>
          </span>
          {(['compact', 'standard', 'large'] as GalleryGridSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setGallerySize(sz)}
              className={`px-2 py-1 rounded-lg border font-semibold capitalize cursor-pointer ${
                gallerySize === sz
                  ? 'bg-[#181A1B] border-[#181A1B] text-white'
                  : 'bg-white border-[#D4D0C5] text-[#42464A]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Directory Search Card Preview */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
          1. How it looks in the Trades &amp; Services search list
        </p>
        <div className="max-w-[320px]">
          <ProviderCard
            provider={previewProvider}
            avgRating={0}
            reviewCount={0}
            onSelect={() => {}}
          />
        </div>
      </div>

      {/* 2. Interactive Full Business Page Preview */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
          2. Full Business Profile View (Click any item to edit)
        </p>

        <div className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden shadow-xs">
          {/* Interactive Cover Banner */}
          <div
            className={`relative ${bannerHeightClass} w-full bg-[#1F2421] flex items-center justify-center overflow-hidden transition-all`}
          >
            {form.coverPhoto ? (
              form.coverFitMode === 'contain_border' ? (
                <>
                  <img
                    src={form.coverPhoto}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
                  />
                  <img
                    src={form.coverPhoto}
                    alt="Business cover preview"
                    className="relative z-10 max-w-full max-h-full object-contain p-1.5"
                  />
                </>
              ) : (
                <img
                  src={form.coverPhoto}
                  alt="Business cover preview"
                  className="w-full h-full object-cover"
                />
              )
            ) : (
              <div className="text-center text-white/80 px-4">
                <p className="text-xs font-medium">Optional Cover Banner ({bannerSize})</p>
                <p className="text-[11px] text-white/60">
                  Upload a banner to showcase your workshop, storefront, or services
                </p>
              </div>
            )}

            <div className="absolute top-3 right-3 z-20 flex flex-wrap gap-1.5">
              <label className="min-h-[32px] px-2.5 py-1 rounded-lg bg-black/70 hover:bg-black/85 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                <Upload size={12} />
                <span>{form.coverPhoto ? 'Change Cover' : 'Upload Cover'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onUploadCoverPhoto}
                  className="hidden"
                />
              </label>
              {form.coverPhoto && (
                <>
                  <button
                    type="button"
                    onClick={onOpenCropCover}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/95 text-[#181A1B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SlidersHorizontal size={12} />
                    <span>Adjust</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateForm((prev) => ({ ...prev, coverPhoto: '' }))}
                    className="min-h-[32px] px-2 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold inline-flex items-center cursor-pointer"
                    aria-label="Remove cover image"
                  >
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {/* Avatar + Identity Section */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="space-y-2 shrink-0">
                <ProviderAvatar
                  src={form.profilePhoto}
                  name={previewProvider.businessName}
                  sizeClass="w-20 h-20"
                  shape={form.avatarShape}
                />
                <div className="flex items-center gap-1">
                  <label className="px-2 py-1 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] hover:border-[#1B5E3F] text-[10px] font-semibold cursor-pointer">
                    Logo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onUploadProfilePhoto}
                      className="hidden"
                    />
                  </label>
                  {form.profilePhoto && !form.profilePhoto.startsWith('avatar:') && (
                    <button
                      type="button"
                      onClick={onOpenCropProfile}
                      className="px-2 py-1 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-[10px] font-semibold cursor-pointer"
                    >
                      Crop
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                {/* Category click-to-edit */}
                <div>
                  {activeField === 'category' ? (
                    <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] p-1.5 rounded-xl border border-[#1B5E3F]">
                      <select
                        value={form.category}
                        onChange={(e) => {
                          onUpdateForm((prev) => ({ ...prev, category: e.target.value }));
                          if (e.target.value !== 'Other Services') {
                            onUpdateCustomCategory('');
                          }
                        }}
                        className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs font-medium"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      {form.category === 'Other Services' && (
                        <input
                          type="text"
                          value={customCategory}
                          onChange={(e) => onUpdateCustomCategory(e.target.value)}
                          placeholder="Optional specialty note"
                          className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs w-40"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveField(null)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={12} /> Done
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveField('category')}
                      className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#DFECE3] cursor-pointer"
                    >
                      <span>
                        {form.category === 'Other Services' && customCategory.trim()
                          ? `Other Services · ${customCategory.trim()}`
                          : form.category}
                      </span>
                      <Pencil size={10} />
                    </button>
                  )}
                </div>

                {/* Business Name click-to-edit */}
                {activeField === 'businessName' ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      autoFocus
                      maxLength={100}
                      value={form.businessName}
                      onChange={(e) =>
                        onUpdateForm((prev) => ({ ...prev, businessName: e.target.value }))
                      }
                      placeholder="Business name"
                      className="flex-1 min-h-[40px] px-3 rounded-xl border-2 border-[#1B5E3F] text-lg font-bold text-[#181A1B]"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveField(null)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveField('businessName')}
                    className="group text-left flex items-center gap-2 rounded-lg hover:bg-[#FAF9F6] px-1.5 py-0.5 -ml-1.5 cursor-pointer"
                  >
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
                      {previewProvider.businessName}
                    </h3>
                    <Pencil size={14} className="text-[#5E6266] opacity-60 group-hover:opacity-100" />
                  </button>
                )}

                {/* Owner & Years Experience */}
                {activeField === 'ownerAndExp' ? (
                  <div className="flex flex-wrap items-center gap-2 bg-[#FAF9F6] p-2 rounded-xl border border-[#1B5E3F]">
                    <input
                      type="text"
                      value={form.ownerName}
                      onChange={(e) =>
                        onUpdateForm((prev) => ({ ...prev, ownerName: e.target.value }))
                      }
                      placeholder="Owner full name"
                      className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs w-44"
                    />
                    <div className="flex items-center gap-1 text-xs">
                      <input
                        type="number"
                        min={0}
                        value={form.yearsExperience}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({
                            ...prev,
                            yearsExperience: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="min-h-[34px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs w-16"
                      />
                      <span>yrs exp</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveField(null)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveField('ownerAndExp')}
                    className="inline-flex items-center gap-1.5 text-xs text-[#5E6266] hover:text-[#1B5E3F] px-1.5 py-0.5 -ml-1.5 rounded-lg hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <span>
                      {previewProvider.ownerName} · {form.yearsExperience} yrs experience
                    </span>
                    <Pencil size={10} />
                  </button>
                )}

                {/* Avatar Shape Quick Strip */}
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <span className="text-[10px] font-semibold text-[#6B7075] mr-1">Shape:</span>
                  {AVATAR_SHAPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateForm((prev) => ({ ...prev, avatarShape: opt.id as AvatarShape }))
                      }
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${
                        (form.avatarShape || 'rounded') === opt.id
                          ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                          : 'bg-white text-[#42464A] border-[#E5E3DC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Area & Working Hours */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-xs">
              <div>
                <p className="text-[#6B7075] font-medium flex items-center gap-1">
                  <MapPin size={13} className="text-[#1B5E3F]" />
                  <span>Service area</span>
                </p>
                {activeField === 'serviceArea' ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={form.serviceArea}
                      onChange={(e) =>
                        onUpdateForm((prev) => ({ ...prev, serviceArea: e.target.value }))
                      }
                      className="flex-1 min-h-[34px] px-2 rounded-lg border border-[#1B5E3F] bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveField(null)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveField('serviceArea')}
                    className="mt-0.5 font-semibold text-[#181A1B] hover:text-[#1B5E3F] inline-flex items-center gap-1 text-left cursor-pointer"
                  >
                    <span>{form.serviceArea || 'Add service area'}</span>
                    <Pencil size={10} />
                  </button>
                )}
              </div>

              <div>
                <p className="text-[#6B7075] font-medium flex items-center gap-1">
                  <Clock size={13} className="text-[#1B5E3F]" />
                  <span>Working hours</span>
                </p>
                {activeField === 'workingHours' ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={form.workingHours}
                      onChange={(e) =>
                        onUpdateForm((prev) => ({ ...prev, workingHours: e.target.value }))
                      }
                      className="flex-1 min-h-[34px] px-2 rounded-lg border border-[#1B5E3F] bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveField(null)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveField('workingHours')}
                    className="mt-0.5 font-semibold text-[#181A1B] hover:text-[#1B5E3F] inline-flex items-center gap-1 text-left cursor-pointer"
                  >
                    <span>{form.workingHours}</span>
                    <Pencil size={10} />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                  About this business
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setActiveField((f) => (f === 'description' ? null : 'description'))
                  }
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil size={11} />
                  <span>{activeField === 'description' ? 'Done' : 'Edit'}</span>
                </button>
              </div>
              {activeField === 'description' ? (
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    onUpdateForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Describe your work, specialties, and why Postmasburg residents can trust you..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-[#1B5E3F] text-sm"
                />
              ) : (
                <div
                  onClick={() => setActiveField('description')}
                  className="p-2.5 rounded-xl hover:bg-[#FAF9F6] border border-transparent hover:border-[#E5E3DC] cursor-pointer"
                >
                  <p className="text-sm text-[#2D3134] leading-relaxed whitespace-pre-line">
                    {previewProvider.description}
                  </p>
                </div>
              )}
            </div>

            {/* Interactive Services & Guide Prices */}
            <div className="space-y-2 pt-2 border-t border-[#F0EEE8]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                  Services &amp; Guide Prices ({form.services.length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setActiveField((f) => (f === 'addService' ? null : 'addService'))
                  }
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>Add service</span>
                </button>
              </div>

              {activeField === 'addService' && (
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#1B5E3F] flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newServiceName}
                    onChange={(e) => setNewServiceName(e.target.value)}
                    placeholder="Service name (e.g. Geyser element replace)"
                    className="flex-1 min-w-[160px] min-h-[36px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={newServicePrice}
                    onChange={(e) => setNewServicePrice(e.target.value)}
                    placeholder="Price (e.g. R650 - R950)"
                    className="w-40 min-h-[36px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddQuickService}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}

              <div className="divide-y divide-[#F0EEE8] border border-[#E5E3DC] rounded-xl px-3.5">
                {form.services.map((srv) => (
                  <div key={srv.id} className="py-2.5">
                    {editingServiceId === srv.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={srv.name}
                          onChange={(e) =>
                            onUpdateForm((prev) => ({
                              ...prev,
                              services: prev.services.map((s) =>
                                s.id === srv.id ? { ...s, name: e.target.value } : s
                              ),
                            }))
                          }
                          className="flex-1 min-w-[150px] min-h-[34px] px-2 rounded-lg border border-[#1B5E3F] text-xs"
                        />
                        <input
                          type="text"
                          value={srv.priceRange}
                          onChange={(e) =>
                            onUpdateForm((prev) => ({
                              ...prev,
                              services: prev.services.map((s) =>
                                s.id === srv.id ? { ...s, priceRange: e.target.value } : s
                              ),
                            }))
                          }
                          className="w-36 min-h-[34px] px-2 rounded-lg border border-[#1B5E3F] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingServiceId(null)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <button
                          type="button"
                          onClick={() => setEditingServiceId(srv.id)}
                          className="text-left flex-1 text-[#181A1B] hover:text-[#1B5E3F] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{srv.name}</span>
                          <Pencil size={10} className="opacity-50" />
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingServiceId(srv.id)}
                            className="font-semibold text-[#181A1B] tabular-nums cursor-pointer"
                          >
                            {formatServicePriceDisplay(srv)}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateForm((prev) => ({
                                ...prev,
                                services: prev.services.filter((s) => s.id !== srv.id),
                              }))
                            }
                            className="text-[#DC2626] hover:bg-[#FEF2F2] p-1 rounded-md cursor-pointer"
                            aria-label={`Delete ${srv.name}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {form.services.length === 0 && (
                  <p className="py-3 text-xs text-[#5E6266]">
                    No services added yet — click &ldquo;+ Add service&rdquo; above or edit in Step
                    3.
                  </p>
                )}
              </div>
            </div>

            {/* Interactive Contact Channels & Special Note */}
            <div className="space-y-2.5 pt-2 border-t border-[#F0EEE8]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                  Contact Channels &amp; Note
                </p>
                <button
                  type="button"
                  onClick={() => setActiveField((f) => (f === 'contact' ? null : 'contact'))}
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil size={11} />
                  <span>{activeField === 'contact' ? 'Done' : 'Edit contact'}</span>
                </button>
              </div>

              {activeField === 'contact' ? (
                <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#1B5E3F] space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowInAppChat !== false}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({ ...prev, allowInAppChat: e.target.checked }))
                        }
                        className="accent-[#1B5E3F]"
                      />
                      <span>In-App Chat</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowCall !== false}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({ ...prev, allowCall: e.target.checked }))
                        }
                        className="accent-[#1B5E3F]"
                      />
                      <span>Phone Call</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowWhatsApp !== false}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({ ...prev, allowWhatsApp: e.target.checked }))
                        }
                        className="accent-[#1B5E3F]"
                      />
                      <span>WhatsApp</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowEmail !== false}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({ ...prev, allowEmail: e.target.checked }))
                        }
                        className="accent-[#1B5E3F]"
                      />
                      <span>Email</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({
                            ...prev,
                            phone: e.target.value,
                            phoneVerified: false,
                          }))
                        }
                        placeholder="Phone (e.g. 082 123 4567)"
                        className={`w-full min-h-[36px] px-3 rounded-lg border bg-white text-xs ${
                          !phoneCheck.valid ? 'border-[#DC2626]' : 'border-[#D4D0C5]'
                        }`}
                      />
                      {!phoneCheck.valid && phoneCheck.error && (
                        <p className="text-[10px] text-[#B91C1C] mt-0.5">{phoneCheck.error}</p>
                      )}
                    </div>
                    <div>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) =>
                          onUpdateForm((prev) => ({ ...prev, email: e.target.value }))
                        }
                        placeholder="Email (e.g. name@gmail.com)"
                        className={`w-full min-h-[36px] px-3 rounded-lg border bg-white text-xs ${
                          !emailCheck.valid ? 'border-[#DC2626]' : 'border-[#D4D0C5]'
                        }`}
                      />
                      {!emailCheck.valid && emailCheck.error && (
                        <p className="text-[10px] text-[#B91C1C] mt-0.5">{emailCheck.error}</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setActiveField('contact')}
                  className="flex flex-wrap gap-2 text-xs cursor-pointer"
                >
                  {form.allowInAppChat !== false && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#1B5E3F] font-medium inline-flex items-center gap-1">
                      <MessageSquare size={12} /> In-App Chat
                    </span>
                  )}
                  {form.allowCall !== false && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                      <Phone size={12} /> Call ({form.phone || 'number needed'})
                    </span>
                  )}
                  {form.allowWhatsApp !== false && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                      <MessageCircle size={12} /> WhatsApp ({form.phone || 'number needed'})
                    </span>
                  )}
                  {form.allowEmail !== false && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] text-[#181A1B] font-medium inline-flex items-center gap-1">
                      <Mail size={12} /> Email ({form.email || 'email needed'})
                    </span>
                  )}
                </div>
              )}

              {activeField === 'instructions' ? (
                <div>
                  <ContactInstructionsEditor
                    value={form.contactInstructions || ''}
                    onChange={(val) =>
                      onUpdateForm((prev) => ({ ...prev, contactInstructions: val }))
                    }
                    userInfo={{
                      name: form.ownerName || form.businessName,
                      phone: form.phone,
                      email: form.email,
                      area: form.serviceArea,
                      hoursLabel:
                        form.contactStartTime && form.contactEndTime
                          ? `${form.contactStartTime}–${form.contactEndTime}`
                          : form.workingHours,
                      contextTitle: form.businessName,
                      mode: 'service',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveField(null)}
                    className="mt-2 min-h-[34px] px-3 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Done editing note
                  </button>
                </div>
              ) : (form.contactInstructions || '').trim().length > 0 ? (
                <div
                  onClick={() => setActiveField('instructions')}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#DCE8E0] hover:border-[#1B5E3F] text-xs space-y-1 cursor-pointer"
                >
                  <p className="font-semibold text-[#1B5E3F] inline-flex items-center gap-1">
                    <span>Special contact message</span>
                    <Pencil size={10} />
                  </p>
                  <p className="text-[#181A1B] whitespace-pre-line">{form.contactInstructions}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveField('instructions')}
                  className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                >
                  + Add special contact message for customers
                </button>
              )}
            </div>

            {/* Interactive Work Photos Gallery (Drag & Drop + Reorder + Resize) */}
            <div className="space-y-2.5 pt-2 border-t border-[#F0EEE8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                    Completed Work Gallery ({form.workPhotos.length} photos · Drag to reorder)
                  </p>
                </div>
                <label className="min-h-[32px] px-3 rounded-lg border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Camera size={13} />
                  <span>{uploadingWork ? 'Adding...' : 'Add Work Photos'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleWorkUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {form.workPhotos.length > 0 ? (
                <div className={`grid ${galleryColsClass} gap-3`}>
                  {form.workPhotos.map((wp: PortfolioPhoto, idx: number) => {
                    const isDragging = dragPhotoIdx === idx;
                    const isDragTarget =
                      dragOverIdx === idx && dragPhotoIdx !== null && dragPhotoIdx !== idx;
                    return (
                      <div
                        key={wp.id}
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
                            reorderWorkPhoto(dragPhotoIdx, idx);
                          }
                          setDragPhotoIdx(null);
                          setDragOverIdx(null);
                        }}
                        onDragEnd={() => {
                          setDragPhotoIdx(null);
                          setDragOverIdx(null);
                        }}
                        className={`rounded-xl border p-2 bg-[#FAF9F6] space-y-2 transition-all cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'opacity-45 border-[#1B5E3F]'
                            : isDragTarget
                            ? 'border-2 border-[#1B5E3F] ring-2 ring-[#1B5E3F]/20'
                            : 'border-[#E5E3DC]'
                        }`}
                      >
                        <div className="relative">
                          <WorkPhotoTile
                            url={wp.url}
                            caption={wp.caption}
                            fitMode={form.coverFitMode === 'contain_border' ? 'contain_border' : 'cover'}
                          />
                          <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-0.5">
                            <GripVertical size={10} />
                            <span>#{idx + 1}</span>
                          </span>
                        </div>
                        <input
                          type="text"
                          value={wp.caption}
                          onChange={(e) =>
                            onUpdateForm((prev) => ({
                              ...prev,
                              workPhotos: prev.workPhotos.map((item) =>
                                item.id === wp.id ? { ...item, caption: e.target.value } : item
                              ),
                            }))
                          }
                          placeholder="Photo caption"
                          className="w-full min-h-[30px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-[11px]"
                        />
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => reorderWorkPhoto(idx, idx - 1)}
                              className="w-6 h-6 rounded-md border border-[#E5E3DC] bg-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              aria-label="Move left"
                            >
                              <ChevronLeft size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === form.workPhotos.length - 1}
                              onClick={() => reorderWorkPhoto(idx, idx + 1)}
                              className="w-6 h-6 rounded-md border border-[#E5E3DC] bg-white disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              aria-label="Move right"
                            >
                              <ChevronRight size={12} />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateForm((prev) => ({
                                ...prev,
                                workPhotos: prev.workPhotos.filter((item) => item.id !== wp.id),
                              }))
                            }
                            className="h-6 px-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={10} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#5E6266]">
                  No completed work photos added yet — upload above or add samples in Step 4.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="pt-2 border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStep}
          className="min-h-[46px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white text-sm font-semibold text-[#181A1B] inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Edit Steps</span>
        </button>
        <button
          type="button"
          onClick={onGoToStep5}
          className="min-h-[46px] px-5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Go to Readiness &amp; Publish (Step 5)</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
