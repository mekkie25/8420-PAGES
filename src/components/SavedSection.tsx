import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  Camera,
  Check,
  CheckSquare,
  Clock,
  Copy,
  ExternalLink,
  History,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Square,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  Conversation,
  ConversationContextType,
  MarketplaceProduct,
  ProviderProfile,
  Review,
  SavedNumberEntry,
  SavedProfileEntry,
  SearchHistoryEntry,
  ServiceRequest,
} from '../types';
import {
  evaluateContactChannels,
  getWhatsAppHref,
  sanitizePhoneForTel,
} from '../utils/contactAvailability';
import { validatePhoneNumber } from '../utils/contactValidation';
import { getCategoryIcon, ProviderAvatar, SVG_PRESETS } from './PortfolioVisual';
import { formatZarPrice } from './ProductsMarketplace';
import { getProviderRatingStats } from '../utils/profileCompleteness';
import { getSmartTextMatchScore } from '../utils/smartSearch';

interface SavedSectionProps {
  savedProfiles: SavedProfileEntry[];
  savedNumbers: SavedNumberEntry[];
  providers: ProviderProfile[];
  products: MarketplaceProduct[];
  categories: string[];
  requests: ServiceRequest[];
  conversations: Conversation[];
  reviews: Review[];
  searchHistory: SearchHistoryEntry[];
  onBack: () => void;
  onOpenProvider: (provider: ProviderProfile) => void;
  onOpenProduct: (product: MarketplaceProduct) => void;
  onRemoveSavedProfile: (targetType: 'provider' | 'product', targetId: string) => void;
  onBulkRemoveSavedProfiles?: (
    items: Array<{ targetType: 'provider' | 'product'; targetId: string }>
  ) => void;
  onAddSavedNumber: (label: string, phone: string, note?: string, category?: string) => void;
  onRemoveSavedNumber: (id: string) => void;
  onBulkRemoveSavedNumbers?: (ids: string[]) => void;
  onBulkDeleteEngagements?: (
    items: Array<{ kind: 'request' | 'conversation' | 'review' | 'search'; id: string }>
  ) => void;
  onOpenMessenger: () => void;
  onContactInApp: (params: {
    sellerUid: string;
    sellerName: string;
    contextType: ConversationContextType;
    contextId: string;
    contextTitle: string;
  }) => void;
  onRunSearchQuery: (query: string) => void;
  onNavigateTrades: () => void;
}

type SavedTab = 'profiles' | 'numbers' | 'engagements';
type NumberSortOption = 'alpha_asc' | 'alpha_desc' | 'category' | 'recent';

const CATEGORY_SHOWCASE_THEMES: Record<string, { bg: string; fg: string }> = {
  Plumbing: { bg: '#EBF4F0', fg: '#1B5E3F' },
  Electrical: { bg: '#EDF2F7', fg: '#1E3A5F' },
  'Solar & Backup Power': { bg: '#FEF5E7', fg: '#B45309' },
  'Baking & Catering': { bg: '#FDF1EE', fg: '#9B2226' },
  Tutoring: { bg: '#EEF2FA', fg: '#2B4C7E' },
  Mechanics: { bg: '#EFF1F4', fg: '#27272A' },
  'Auto Body & Tyres': { bg: '#EFF1F4', fg: '#27272A' },
  'Beauty & Hair': { bg: '#FBF0F4', fg: '#9D174D' },
  Cleaning: { bg: '#ECF6F5', fg: '#115E59' },
  Photography: { bg: '#F4F2EE', fg: '#3F4E4F' },
  'Accounting & Tax': { bg: '#EEF2F6', fg: '#1F3A52' },
  Gardening: { bg: '#EEF5EF', fg: '#1B5E3F' },
};

function resolveNumberCategory(
  num: SavedNumberEntry,
  providers: ProviderProfile[],
  categories: string[]
): string {
  if (num.category?.trim()) return num.category.trim();
  const linked = num.providerId ? providers.find((p) => p.id === num.providerId) : undefined;
  if (linked?.category?.trim()) return linked.category.trim();
  const noteTrim = (num.note || '').trim();
  if (noteTrim) {
    const exact = categories.find((c) => c.toLowerCase() === noteTrim.toLowerCase());
    if (exact) return exact;
  }
  const combined = `${num.label} ${num.note || ''}`.toLowerCase();
  const matchedCat = categories.find((c) => combined.includes(c.toLowerCase()));
  if (matchedCat) return matchedCat;
  if (combined.includes('plumb') || combined.includes('geyser') || combined.includes('leak')) {
    return 'Plumbing';
  }
  if (combined.includes('electr') || combined.includes('wiring')) return 'Electrical';
  if (combined.includes('mechanic') || combined.includes('car') || combined.includes('bakkie')) {
    return 'Mechanics';
  }
  if (combined.includes('tyre') || combined.includes('tire') || combined.includes('panel')) {
    return 'Auto Body & Tyres';
  }
  return 'General';
}

export const SavedSection: React.FC<SavedSectionProps> = ({
  savedProfiles,
  savedNumbers,
  providers,
  products,
  categories,
  requests,
  conversations,
  reviews,
  searchHistory,
  onBack,
  onOpenProvider,
  onOpenProduct,
  onRemoveSavedProfile,
  onBulkRemoveSavedProfiles,
  onAddSavedNumber,
  onRemoveSavedNumber,
  onBulkRemoveSavedNumbers,
  onBulkDeleteEngagements,
  onOpenMessenger,
  onContactInApp,
  onRunSearchQuery,
  onNavigateTrades,
}) => {
  const [activeTab, setActiveTab] = useState<SavedTab>('profiles');
  const [profileSearch, setProfileSearch] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newNote, setNewNote] = useState('');
  const [formError, setFormError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [contactModalEntry, setContactModalEntry] = useState<SavedProfileEntry | null>(null);

  // Saved Numbers filter & sort state
  const [numberSearch, setNumberSearch] = useState('');
  const [numberSort, setNumberSort] = useState<NumberSortOption>('alpha_asc');
  const [selectedNumberCategory, setSelectedNumberCategory] = useState<string | null>(null);

  // Bulk selection modes
  const [profileSelectMode, setProfileSelectMode] = useState(false);
  const [selectedProfileKeys, setSelectedProfileKeys] = useState<string[]>([]);
  const [numberSelectMode, setNumberSelectMode] = useState(false);
  const [selectedNumberIds, setSelectedNumberIds] = useState<string[]>([]);
  const [engSelectMode, setEngSelectMode] = useState(false);
  const [selectedEngKeys, setSelectedEngKeys] = useState<string[]>([]);

  const handleCopyPhone = (id: string, phone: string) => {
    navigator.clipboard?.writeText(phone).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleAddNumberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (newLabel.trim().length < 2) {
      setFormError('Enter a name or business label (at least 2 characters).');
      return;
    }
    const phoneCheck = validatePhoneNumber(newPhone, {
      required: true,
      label: 'Phone number',
    });
    if (!phoneCheck.valid) {
      setFormError(phoneCheck.error || 'Enter a valid South African phone number.');
      return;
    }
    onAddSavedNumber(
      newLabel.trim(),
      newPhone.trim(),
      newNote.trim() || undefined,
      newCategory.trim() || 'General'
    );
    setNewLabel('');
    setNewPhone('');
    setNewCategory('');
    setNewNote('');
  };

  const filteredSavedProfiles = useMemo(() => {
    const q = profileSearch.trim();
    if (!q) return savedProfiles;
    return savedProfiles
      .map((entry) => {
        const liveProvider =
          entry.targetType === 'provider'
            ? providers.find((p) => p.id === entry.targetId)
            : undefined;
        const liveProduct =
          entry.targetType === 'product'
            ? products.find((p) => p.id === entry.targetId)
            : undefined;
        const category = liveProvider?.category || liveProduct?.category || '';
        const fields = [
          liveProvider?.businessName || liveProduct?.title || entry.title,
          entry.subtitle,
          category,
          liveProvider?.ownerName,
          liveProvider?.description,
          liveProvider?.serviceArea,
          liveProduct?.description,
          liveProduct?.area,
          liveProduct?.sellerName,
          liveProvider?.services.map((s) => s.name).join(' '),
        ];
        return { entry, score: getSmartTextMatchScore(fields, q, category) };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.entry);
  }, [savedProfiles, profileSearch, providers, products]);

  const enrichedNumbers = useMemo(() => {
    return savedNumbers.map((num) => {
      const linkedProvider = num.providerId
        ? providers.find((p) => p.id === num.providerId)
        : undefined;
      const resolvedCategory = resolveNumberCategory(num, providers, categories);
      return { num, linkedProvider, resolvedCategory };
    });
  }, [savedNumbers, providers, categories]);

  const savedNumberCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedNumbers) {
      counts.set(item.resolvedCategory, (counts.get(item.resolvedCategory) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [enrichedNumbers]);

  const visibleNumbers = useMemo(() => {
    const q = numberSearch.trim();
    const filtered = enrichedNumbers
      .map((item) => {
        if (selectedNumberCategory && item.resolvedCategory !== selectedNumberCategory) {
          return { ...item, score: -1 };
        }
        if (!q) return { ...item, score: 1 };
        const score = getSmartTextMatchScore(
          [
            item.num.label,
            item.num.phone,
            item.num.note,
            item.resolvedCategory,
            item.linkedProvider?.businessName,
            item.linkedProvider?.description,
            item.linkedProvider?.serviceArea,
          ],
          q,
          item.resolvedCategory
        );
        return { ...item, score };
      })
      .filter((item) => item.score > 0);

    filtered.sort((a, b) => {
      if (q && b.score !== a.score) return b.score - a.score;
      if (numberSort === 'alpha_asc') {
        return a.num.label.localeCompare(b.num.label, 'en', { sensitivity: 'base' });
      }
      if (numberSort === 'alpha_desc') {
        return b.num.label.localeCompare(a.num.label, 'en', { sensitivity: 'base' });
      }
      if (numberSort === 'category') {
        const catCmp = a.resolvedCategory.localeCompare(b.resolvedCategory, 'en', {
          sensitivity: 'base',
        });
        if (catCmp !== 0) return catCmp;
        return a.num.label.localeCompare(b.num.label, 'en', { sensitivity: 'base' });
      }
      return (b.num.savedAt || '').localeCompare(a.num.savedAt || '');
    });

    return filtered;
  }, [enrichedNumbers, selectedNumberCategory, numberSearch, numberSort]);

  const contactModalData = useMemo(() => {
    if (!contactModalEntry) return null;
    const liveProvider =
      contactModalEntry.targetType === 'provider'
        ? providers.find((p) => p.id === contactModalEntry.targetId)
        : undefined;
    const liveProduct =
      contactModalEntry.targetType === 'product'
        ? products.find((p) => p.id === contactModalEntry.targetId)
        : undefined;

    if (liveProvider) {
      const evaluation = evaluateContactChannels(
        {
          displayName: liveProvider.businessName,
          phone: liveProvider.phone,
          email: liveProvider.email,
          websiteUrl: liveProvider.websiteUrl,
          customLinks: liveProvider.customLinks,
          workingHours: liveProvider.workingHours,
          workingSchedule: liveProvider.workingSchedule,
          specialOccasions: liveProvider.specialOccasions,
          publicHolidayPolicy: liveProvider.publicHolidayPolicy,
          contactStartTime: liveProvider.contactStartTime,
          contactEndTime: liveProvider.contactEndTime,
          allowInAppChat: liveProvider.allowInAppChat,
          allowCall: liveProvider.allowCall,
          allowWhatsApp: liveProvider.allowWhatsApp,
          allowEmail: liveProvider.allowEmail,
          contactInstructions: liveProvider.contactInstructions,
          contextLabel: liveProvider.category,
        },
        new Date()
      );
      return {
        entry: contactModalEntry,
        title: liveProvider.businessName,
        subtitle: `${liveProvider.category} · ${liveProvider.ownerName}`,
        phoneDisplay: liveProvider.phone,
        emailDisplay: liveProvider.email,
        contactInstructions: liveProvider.contactInstructions,
        evaluation,
        inAppTarget: liveProvider.ownerUid
          ? {
              sellerUid: liveProvider.ownerUid,
              sellerName: liveProvider.businessName,
              contextType: 'service' as ConversationContextType,
              contextId: liveProvider.id,
              contextTitle: liveProvider.businessName,
            }
          : null,
        liveProvider,
        liveProduct: undefined,
      };
    }

    if (liveProduct) {
      const waDisplay = liveProduct.sellerWhatsApp || liveProduct.sellerPhone;
      const evaluation = evaluateContactChannels(
        {
          displayName: liveProduct.sellerName,
          phone: liveProduct.sellerPhone,
          whatsappPhone: waDisplay,
          email: liveProduct.sellerEmail,
          contactStartTime: liveProduct.contactStartTime,
          contactEndTime: liveProduct.contactEndTime,
          allowInAppChat: liveProduct.allowInAppChat,
          allowCall: liveProduct.allowCall,
          allowWhatsApp: liveProduct.allowWhatsApp,
          allowEmail: liveProduct.allowEmail,
          contactInstructions: liveProduct.contactInstructions,
          contextLabel: liveProduct.title,
        },
        new Date()
      );
      return {
        entry: contactModalEntry,
        title: liveProduct.title,
        subtitle: `Sold by ${liveProduct.sellerName} · ${formatZarPrice(liveProduct.priceZar)}`,
        phoneDisplay: liveProduct.sellerPhone || waDisplay,
        whatsappDisplay: waDisplay,
        emailDisplay: liveProduct.sellerEmail,
        contactInstructions: liveProduct.contactInstructions,
        evaluation,
        inAppTarget: liveProduct.sellerUid
          ? {
              sellerUid: liveProduct.sellerUid,
              sellerName: liveProduct.sellerName,
              contextType: 'product' as ConversationContextType,
              contextId: liveProduct.id,
              contextTitle: liveProduct.title,
            }
          : null,
        liveProvider: undefined,
        liveProduct,
      };
    }

    // Fallback if listing was deleted or offline
    const fallbackPhone = contactModalEntry.phone || '';
    const evaluation = evaluateContactChannels(
      {
        displayName: contactModalEntry.title,
        phone: fallbackPhone,
        allowInAppChat: false,
        allowCall: Boolean(fallbackPhone),
        allowWhatsApp: Boolean(fallbackPhone),
        allowEmail: false,
        contextLabel: contactModalEntry.title,
      },
      new Date()
    );
    return {
      entry: contactModalEntry,
      title: contactModalEntry.title,
      subtitle: contactModalEntry.subtitle,
      phoneDisplay: fallbackPhone,
      emailDisplay: undefined,
      contactInstructions: undefined,
      evaluation,
      inAppTarget: null,
      liveProvider: undefined,
      liveProduct: undefined,
    };
  }, [contactModalEntry, providers, products]);

  const totalEngagementsCount =
    requests.length + conversations.length + reviews.length + searchHistory.length;

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5E6266] hover:text-[#181A1B] min-h-[44px] cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Back to Directory</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A1B] flex items-center gap-2.5">
            <Bookmark size={24} className="text-[#1B5E3F]" />
            <span>Saved &amp; Previous Engagements</span>
          </h1>
          <p className="text-sm text-[#5E6266]">
            Keep trusted Postmasburg tradespeople, Buy &amp; Sell items, contact numbers, and your
            past enquiries handy for future jobs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('profiles')}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'profiles'
                ? 'bg-[#181A1B] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
            }`}
          >
            <Bookmark size={15} />
            <span>Saved Profiles ({savedProfiles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('numbers')}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'numbers'
                ? 'bg-[#1B5E3F] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#1B5E3F]'
            }`}
          >
            <Phone size={15} />
            <span>Saved Numbers ({savedNumbers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('engagements')}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'engagements'
                ? 'bg-[#181A1B] text-white'
                : 'bg-white border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
            }`}
          >
            <History size={15} />
            <span>Engagements ({totalEngagementsCount})</span>
          </button>
        </div>
      </div>

      {/* SAVED PROFILES TAB */}
      {activeTab === 'profiles' && (
        <section className="space-y-4">
          {savedProfiles.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 bg-white rounded-2xl border border-[#E5E3DC] p-2.5 flex items-center gap-2 focus-within:border-[#1B5E3F]">
                  <Search size={17} className="text-[#5E6266] ml-1.5 shrink-0" />
                  <input
                    type="text"
                    value={profileSearch}
                    onChange={(e) => setProfileSearch(e.target.value)}
                    placeholder="Smart search saved profiles & items (e.g. car, plumber, inverter)..."
                    aria-label="Smart search saved profiles"
                    className="w-full min-h-[38px] text-sm text-[#181A1B] bg-transparent focus:outline-none"
                  />
                  {profileSearch && (
                    <button
                      type="button"
                      onClick={() => setProfileSearch('')}
                      aria-label="Clear saved profile search"
                      className="min-h-[36px] min-w-[36px] rounded-lg text-[#5E6266] hover:text-[#181A1B] flex items-center justify-center cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileSelectMode((prev) => !prev);
                    setSelectedProfileKeys([]);
                  }}
                  className={`min-h-[44px] px-4 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                    profileSelectMode
                      ? 'bg-[#181A1B] text-white border-[#181A1B]'
                      : 'bg-white text-[#181A1B] border-[#E5E3DC] hover:border-[#181A1B]'
                  }`}
                >
                  <CheckSquare size={15} />
                  <span>{profileSelectMode ? 'Cancel Select' : 'Select'}</span>
                </button>
              </div>

              {profileSelectMode && filteredSavedProfiles.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white border border-[#D4D0C5]">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const allKeys = filteredSavedProfiles.map(
                          (e) => `${e.targetType}:${e.targetId}`
                        );
                        const allSelected = allKeys.every((k) => selectedProfileKeys.includes(k));
                        setSelectedProfileKeys(allSelected ? [] : allKeys);
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#FAF9F6] border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {filteredSavedProfiles.every((e) =>
                        selectedProfileKeys.includes(`${e.targetType}:${e.targetId}`)
                      ) ? (
                        <CheckSquare size={14} className="text-[#1B5E3F]" />
                      ) : (
                        <Square size={14} />
                      )}
                      <span>
                        {filteredSavedProfiles.every((e) =>
                          selectedProfileKeys.includes(`${e.targetType}:${e.targetId}`)
                        )
                          ? 'Deselect All'
                          : 'Select All'}
                      </span>
                    </button>
                    <span className="text-xs font-medium text-[#5E6266]">
                      {selectedProfileKeys.length} selected
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={selectedProfileKeys.length === 0}
                    onClick={() => {
                      const items = selectedProfileKeys.map((k) => {
                        const [targetType, ...rest] = k.split(':');
                        return {
                          targetType: targetType as 'provider' | 'product',
                          targetId: rest.join(':'),
                        };
                      });
                      if (onBulkRemoveSavedProfiles) {
                        onBulkRemoveSavedProfiles(items);
                      } else {
                        items.forEach((it) => onRemoveSavedProfile(it.targetType, it.targetId));
                      }
                      setSelectedProfileKeys([]);
                      setProfileSelectMode(false);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                    <span>Delete Selected</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {savedProfiles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center mx-auto">
                <Bookmark size={22} />
              </div>
              <h2 className="font-display text-lg font-bold text-[#181A1B]">
                No saved profiles yet
              </h2>
              <p className="text-sm text-[#5E6266] max-w-md mx-auto">
                Tap &ldquo;Save Profile&rdquo; on any Postmasburg tradesperson or Buy &amp; Sell item
                to bookmark it here for quick future access.
              </p>
              <button
                type="button"
                onClick={onNavigateTrades}
                className="w-full md:w-auto min-h-[44px] px-5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer"
              >
                Explore Local Trades
              </button>
            </div>
          ) : filteredSavedProfiles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#181A1B]">
                No saved profiles match &ldquo;{profileSearch}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setProfileSearch('')}
                className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
              >
                Show all saved profiles
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSavedProfiles.map((entry) => {
                const entryKey = `${entry.targetType}-${entry.targetId}`;
                const liveProvider =
                  entry.targetType === 'provider'
                    ? providers.find((p) => p.id === entry.targetId)
                    : undefined;
                const liveProduct =
                  entry.targetType === 'product'
                    ? products.find((p) => p.id === entry.targetId)
                    : undefined;

                // Product Saved Block
                if (entry.targetType === 'product') {
                  const firstPhoto =
                    !failedImages[entryKey] && liveProduct?.photos?.[0]
                      ? liveProduct.photos[0]
                      : '';
                  const isSold = liveProduct?.status === 'sold';
                  const displayTitle = liveProduct?.title || entry.title;

                  return (
                    <article
                      key={entryKey}
                      className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between hover:border-[#BDB8AA] transition-colors"
                    >
                      <div>
                        <div
                          onClick={() => liveProduct && onOpenProduct(liveProduct)}
                          className={`relative h-32 w-full bg-[#EFECE6] border-b border-[#EFECE6] overflow-hidden ${
                            liveProduct ? 'cursor-pointer' : ''
                          }`}
                        >
                          {firstPhoto ? (
                            <img
                              src={firstPhoto}
                              alt={displayTitle}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [entryKey]: true }))
                              }
                              className={`w-full h-full object-cover ${
                                isSold ? 'opacity-65 grayscale-[30%]' : ''
                              }`}
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#6B7075]">
                              <Camera size={22} />
                              <span className="text-xs font-medium">
                                {liveProduct ? 'No product photo' : 'Product photo unavailable'}
                              </span>
                            </div>
                          )}

                          <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 border border-black/10 text-[#181A1B] text-[11px] font-semibold shadow-xs">
                            <ShoppingBag size={12} className="text-[#1B5E3F]" />
                            <span>Buy &amp; Sell</span>
                          </span>

                          {isSold && (
                            <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[11px] font-extrabold tracking-wide shadow-xs">
                              SOLD
                            </span>
                          )}

                          {liveProduct && liveProduct.photos.length > 1 && (
                            <span className="absolute bottom-2.5 right-2.5 z-10 px-2 py-0.5 rounded-md bg-[#181A1B]/75 text-white text-[10px] font-medium tabular-nums">
                              {liveProduct.photos.length} photos
                            </span>
                          )}

                          {profileSelectMode ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const key = `${entry.targetType}:${entry.targetId}`;
                                setSelectedProfileKeys((prev) =>
                                  prev.includes(key)
                                    ? prev.filter((k) => k !== key)
                                    : [...prev, key]
                                );
                              }}
                              className={`absolute z-10 min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center cursor-pointer shadow-xs ${
                                selectedProfileKeys.includes(`${entry.targetType}:${entry.targetId}`)
                                  ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                  : 'bg-white/95 border-black/15 text-[#181A1B]'
                              } ${isSold ? 'bottom-2.5 left-2.5' : 'top-2.5 right-2.5'}`}
                              aria-label={`Select ${displayTitle}`}
                            >
                              {selectedProfileKeys.includes(`${entry.targetType}:${entry.targetId}`) ? (
                                <CheckSquare size={15} />
                              ) : (
                                <Square size={15} />
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveSavedProfile(entry.targetType, entry.targetId);
                              }}
                              className={`absolute z-10 min-h-[34px] min-w-[34px] rounded-lg bg-white/95 border border-black/10 text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer shadow-xs ${
                                isSold ? 'bottom-2.5 left-2.5' : 'top-2.5 right-2.5'
                              }`}
                              aria-label={`Remove ${displayTitle} from saved`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>

                        <div className="p-4 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display font-bold text-base text-[#181A1B] line-clamp-1">
                              {displayTitle}
                            </h3>
                            {liveProduct && (
                              <div className="text-right shrink-0">
                                {!isSold &&
                                  liveProduct.previousPriceZar !== undefined &&
                                  liveProduct.previousPriceZar > 0 &&
                                  liveProduct.previousPriceZar !== liveProduct.priceZar && (
                                    <p className="text-[11px] text-[#6B7075] line-through tabular-nums leading-tight">
                                      {formatZarPrice(liveProduct.previousPriceZar)}
                                    </p>
                                  )}
                                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                                  <span
                                    className={`font-display font-bold text-sm tabular-nums ${
                                      isSold ? 'line-through text-[#6B7075]' : 'text-[#1B5E3F]'
                                    }`}
                                  >
                                    {formatZarPrice(liveProduct.priceZar)}
                                  </span>
                                  {isSold && (
                                    <span className="text-[11px] font-extrabold text-[#DC2626]">
                                      SOLD!
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-[#5E6266] line-clamp-1">
                            {liveProduct
                              ? `${liveProduct.category} · ${liveProduct.condition}`
                              : entry.subtitle}
                          </p>
                          {liveProduct && (
                            <p className="text-xs text-[#42464A] flex items-center gap-1.5 pt-0.5">
                              <MapPin size={12} className="text-[#6B7075] shrink-0" />
                              <span className="truncate">
                                {liveProduct.sellerName} · {liveProduct.area}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col md:flex-row gap-2 px-4 pb-4 pt-2 border-t border-[#F0EEE8]">
                        {liveProduct && (
                          <button
                            type="button"
                            onClick={() => onOpenProduct(liveProduct)}
                            className="w-full md:flex-1 min-h-[42px] px-3 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Open Item
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setContactModalEntry(entry)}
                          className="w-full md:flex-1 min-h-[42px] px-3 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <MessageSquare size={15} />
                          <span>Contact</span>
                        </button>
                      </div>
                    </article>
                  );
                }

                // Trade Business Saved Block (with Cover Background & Profile Avatar)
                const realWorkPhoto = liveProvider?.workPhotos.find(
                  (wp) => wp.url && !wp.url.startsWith('svg:')
                );
                const heroImageUrl = !failedImages[entryKey]
                  ? (liveProvider?.coverPhoto && !liveProvider.coverPhoto.startsWith('svg:')
                      ? liveProvider.coverPhoto
                      : '') ||
                    realWorkPhoto?.url ||
                    (liveProvider?.profilePhoto &&
                    !liveProvider.profilePhoto.startsWith('avatar:') &&
                    !liveProvider.profilePhoto.startsWith('svg:')
                      ? liveProvider.profilePhoto
                      : '')
                  : '';

                const svgWorkTile = liveProvider?.workPhotos.find((wp) =>
                  wp.url.startsWith('svg:')
                );
                const svgPreset = svgWorkTile ? SVG_PRESETS[svgWorkTile.url] : undefined;
                const categoryName = liveProvider?.category || 'Local Trade';
                const categoryTheme = CATEGORY_SHOWCASE_THEMES[categoryName] || {
                  bg: '#EFF4F1',
                  fg: '#1B5E3F',
                };
                const showcaseBg = svgPreset?.bg || categoryTheme.bg;
                const showcaseFg = svgPreset?.fg || categoryTheme.fg;
                const CategoryIcon = getCategoryIcon(categoryName);
                const displayName = liveProvider?.businessName || entry.title;
                const ratingStats = liveProvider
                  ? getProviderRatingStats(liveProvider.id, reviews)
                  : { avgRating: 0, reviewCount: 0 };

                return (
                  <article
                    key={entryKey}
                    className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden flex flex-col justify-between hover:border-[#BDB8AA] transition-colors"
                  >
                    <div>
                      {/* Cover / Background Visual */}
                      <div
                        onClick={() => liveProvider && onOpenProvider(liveProvider)}
                        className={`relative h-28 w-full overflow-hidden bg-[#F3F2EE] border-b border-[#EFECE6] ${
                          liveProvider ? 'cursor-pointer' : ''
                        }`}
                      >
                        <div
                          className="absolute top-2.5 left-2.5 z-20 w-8 h-8 rounded-lg bg-white/95 border border-black/10 flex items-center justify-center shadow-xs"
                          title={categoryName}
                        >
                          <CategoryIcon className="w-4 h-4" style={{ color: showcaseFg }} />
                        </div>

                        {profileSelectMode ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const key = `${entry.targetType}:${entry.targetId}`;
                              setSelectedProfileKeys((prev) =>
                                prev.includes(key)
                                  ? prev.filter((k) => k !== key)
                                  : [...prev, key]
                              );
                            }}
                            className={`absolute top-2.5 right-2.5 z-20 min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center cursor-pointer shadow-xs ${
                              selectedProfileKeys.includes(`${entry.targetType}:${entry.targetId}`)
                                ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                : 'bg-white/95 border-black/15 text-[#181A1B]'
                            }`}
                            aria-label={`Select ${displayName}`}
                          >
                            {selectedProfileKeys.includes(`${entry.targetType}:${entry.targetId}`) ? (
                              <CheckSquare size={15} />
                            ) : (
                              <Square size={15} />
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveSavedProfile(entry.targetType, entry.targetId);
                            }}
                            className="absolute top-2.5 right-2.5 z-20 min-h-[34px] min-w-[34px] rounded-lg bg-white/95 border border-black/10 text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer shadow-xs"
                            aria-label={`Remove ${displayName} from saved`}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}

                        {heroImageUrl ? (
                          liveProvider?.coverFitMode === 'contain_border' &&
                          heroImageUrl === liveProvider.coverPhoto ? (
                            <div className="relative w-full h-full bg-[#181A1B] flex items-center justify-center">
                              <img
                                src={heroImageUrl}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
                              />
                              <img
                                src={heroImageUrl}
                                alt={`${displayName} cover`}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [entryKey]: true }))
                                }
                                className="relative z-10 max-w-full max-h-full object-contain p-1"
                              />
                            </div>
                          ) : (
                            <>
                              <img
                                src={heroImageUrl}
                                alt={`${displayName} background`}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [entryKey]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                              <div
                                className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent"
                                aria-hidden="true"
                              />
                            </>
                          )
                        ) : (
                          <div
                            className="w-full h-full px-3.5 pb-3 pt-11 flex flex-col justify-end"
                            style={{
                              background: `linear-gradient(135deg, ${showcaseBg} 0%, #FFFFFF 100%)`,
                            }}
                          >
                            <span
                              className="text-[11px] font-semibold tracking-tight opacity-85 truncate"
                              style={{ color: showcaseFg }}
                            >
                              {svgPreset?.label || categoryName}
                            </span>
                            <p className="text-xs font-medium text-[#181A1B] truncate">
                              {svgWorkTile?.caption ||
                                liveProvider?.services[0]?.name ||
                                entry.subtitle}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Profile Identity Block */}
                      <div className="p-4 space-y-2">
                        <div className="flex items-center gap-3">
                          <ProviderAvatar
                            src={liveProvider?.profilePhoto || ''}
                            name={displayName}
                            sizeClass="w-11 h-11"
                            shape={liveProvider?.avatarShape}
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display font-bold text-base text-[#181A1B] truncate">
                              {displayName}
                            </h3>
                            <p className="text-xs text-[#5E6266] truncate">
                              {liveProvider
                                ? `${liveProvider.category} · ${liveProvider.ownerName}`
                                : entry.subtitle}
                            </p>
                          </div>
                        </div>

                        {liveProvider && (
                          <div className="flex items-center justify-between gap-2 text-xs text-[#5E6266] pt-0.5">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin size={12} className="shrink-0 text-[#6B7075]" />
                              <span className="truncate">{liveProvider.serviceArea}</span>
                            </span>
                            {ratingStats.reviewCount > 0 ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B] shrink-0 tabular-nums">
                                <Star size={12} className="fill-[#D97706] text-[#D97706]" />
                                {ratingStats.avgRating.toFixed(1)} ({ratingStats.reviewCount})
                              </span>
                            ) : (
                              <span className="font-semibold text-[#1B5E3F] shrink-0">New</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-2 px-4 pb-4 pt-2 border-t border-[#F0EEE8]">
                      {liveProvider && (
                        <button
                          type="button"
                          onClick={() => onOpenProvider(liveProvider)}
                          className="w-full md:flex-1 min-h-[42px] px-3 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Open Profile
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setContactModalEntry(entry)}
                        className="w-full md:flex-1 min-h-[42px] px-3 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquare size={15} />
                        <span>Contact</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SAVED NUMBERS TAB */}
      {activeTab === 'numbers' && (
        <section className="space-y-5">
          <form
            onSubmit={handleAddNumberSubmit}
            className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3"
          >
            <h2 className="font-display font-bold text-base text-[#181A1B] flex items-center gap-2">
              <Plus size={17} className="text-[#1B5E3F]" />
              <span>Save a New Contact Number</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Name or Business (e.g. Oom Piet Plumbing)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (e.g. 082 714 3901)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                aria-label="Category for saved number"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
              >
                <option value="">Category (auto / General)</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="Personal / Other">Personal / Other</option>
              </select>
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Note (e.g. Emergency geyser quotes)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
            </div>
            {formError && <p className="text-xs font-medium text-[#B91C1C]">{formError}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                className="w-full md:w-auto min-h-[44px] px-5 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={16} />
                <span>Save Number</span>
              </button>
            </div>
          </form>

          {savedNumbers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center space-y-2">
              <Phone size={24} className="text-[#7A7E82] mx-auto" />
              <p className="font-display font-bold text-base text-[#181A1B]">
                No saved phone numbers yet
              </p>
              <p className="text-sm text-[#5E6266]">
                Save any tradesperson&apos;s number directly from their profile or add a local
                contact above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Prominent Bulk Select & Delete Header Bar (matching Saved Profiles & Engagements) */}
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-3.5 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs sm:text-sm text-[#42464A]">
                    Tap <strong>Select</strong> to tick saved numbers and delete multiple entries at once.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNumberSelectMode((prev) => !prev);
                      setSelectedNumberIds([]);
                    }}
                    className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                      numberSelectMode
                        ? 'bg-[#181A1B] text-white border-[#181A1B]'
                        : 'bg-[#FAF9F6] text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                    }`}
                  >
                    <CheckSquare size={15} />
                    <span>{numberSelectMode ? 'Cancel Select' : 'Select'}</span>
                  </button>
                </div>

                {numberSelectMode && visibleNumbers.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#D4D0C5]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const allIds = visibleNumbers.map((v) => v.num.id);
                          const allSelected = allIds.every((id) => selectedNumberIds.includes(id));
                          setSelectedNumberIds(allSelected ? [] : allIds);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-white border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {visibleNumbers.every((v) => selectedNumberIds.includes(v.num.id)) ? (
                          <CheckSquare size={14} className="text-[#1B5E3F]" />
                        ) : (
                          <Square size={14} />
                        )}
                        <span>
                          {visibleNumbers.every((v) => selectedNumberIds.includes(v.num.id))
                            ? 'Deselect All'
                            : 'Select All'}
                        </span>
                      </button>
                      <span className="text-xs font-medium text-[#5E6266]">
                        {selectedNumberIds.length} selected
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={selectedNumberIds.length === 0}
                      onClick={() => {
                        if (onBulkRemoveSavedNumbers) {
                          onBulkRemoveSavedNumbers(selectedNumberIds);
                        } else {
                          selectedNumberIds.forEach((id) => onRemoveSavedNumber(id));
                        }
                        setSelectedNumberIds([]);
                        setNumberSelectMode(false);
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                      <span>Delete Selected</span>
                    </button>
                  </div>
                )}

                {/* Smart Search & Sort (A-Z / Z-A / By Category) */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1 flex items-center gap-2 px-3 min-h-[42px] rounded-xl border border-[#D4D0C5] focus-within:border-[#1B5E3F] bg-[#FAF9F6]">
                    <Search size={16} className="text-[#5E6266] shrink-0" />
                    <input
                      type="text"
                      value={numberSearch}
                      onChange={(e) => setNumberSearch(e.target.value)}
                      placeholder="Smart search saved numbers (e.g. plumber, car, geyser, 082)..."
                      aria-label="Smart search saved numbers"
                      className="w-full bg-transparent text-sm text-[#181A1B] focus:outline-none"
                    />
                    {numberSearch && (
                      <button
                        type="button"
                        onClick={() => setNumberSearch('')}
                        aria-label="Clear saved numbers search"
                        className="text-[#5E6266] hover:text-[#181A1B] cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 sm:w-56">
                    <ArrowUpDown size={15} className="text-[#1B5E3F] shrink-0" />
                    <select
                      value={numberSort}
                      onChange={(e) => setNumberSort(e.target.value as NumberSortOption)}
                      aria-label="Sort saved numbers"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs sm:text-sm font-medium text-[#181A1B]"
                    >
                      <option value="alpha_asc">Sort: A to Z</option>
                      <option value="alpha_desc">Sort: Z to A</option>
                      <option value="category">Sort: By Category</option>
                      <option value="recent">Sort: Recently Saved</option>
                    </select>
                  </div>
                </div>

                {/* Interactive Category Filter Buttons (Toggle On/Off) */}
                {savedNumberCategories.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-[#5E6266] mr-1 inline-flex items-center gap-1">
                      <Tag size={12} />
                      <span>Filter category:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedNumberCategory(null)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        selectedNumberCategory === null
                          ? 'bg-[#181A1B] text-white'
                          : 'bg-[#FAF9F6] border border-[#E5E3DC] text-[#42464A] hover:border-[#181A1B]'
                      }`}
                    >
                      All ({savedNumbers.length})
                    </button>
                    {savedNumberCategories.map(([cat, count]) => {
                      const active = selectedNumberCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setSelectedNumberCategory((prev) => (prev === cat ? null : cat))
                          }
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1B5E3F] text-white'
                              : 'bg-[#EEF5F0]/60 border border-[#D3E4DA] text-[#1B5E3F] hover:bg-[#EEF5F0]'
                          }`}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {visibleNumbers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#181A1B]">
                    No saved numbers match your current filter or search.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNumberSearch('');
                      setSelectedNumberCategory(null);
                    }}
                    className="text-xs font-semibold text-[#1B5E3F] hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                </div>
              ) : numberSort === 'category' ? (
                <div className="space-y-5">
                  {Array.from(
                    visibleNumbers.reduce((map, item) => {
                      const list = map.get(item.resolvedCategory) || [];
                      list.push(item);
                      map.set(item.resolvedCategory, list);
                      return map;
                    }, new Map<string, typeof visibleNumbers>())
                  ).map(([catLabel, items]) => (
                    <div key={catLabel} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-[#E5E3DC] pb-1.5">
                        <h3 className="font-display font-bold text-sm text-[#181A1B] inline-flex items-center gap-1.5">
                          <Tag size={14} className="text-[#1B5E3F]" />
                          <span>{catLabel}</span>
                        </h3>
                        <span className="text-xs font-semibold text-[#5E6266] tabular-nums">
                          {items.length} contact{items.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {items.map(({ num, linkedProvider, resolvedCategory }) => {
                          const telDigits = sanitizePhoneForTel(num.phone);
                          const waHref = getWhatsAppHref(num.phone);
                          const isCatActive = selectedNumberCategory === resolvedCategory;

                          const isSelected = selectedNumberIds.includes(num.id);

                          return (
                            <article
                              key={num.id}
                              onClick={(e) => {
                                if (!numberSelectMode) return;
                                if ((e.target as HTMLElement).closest('button, a')) return;
                                setSelectedNumberIds((prev) =>
                                  prev.includes(num.id)
                                    ? prev.filter((id) => id !== num.id)
                                    : [...prev, num.id]
                                );
                              }}
                              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                                numberSelectMode && isSelected
                                  ? 'bg-[#EEF5F0]/55 border-[#1B5E3F] ring-2 ring-[#1B5E3F]/15 cursor-pointer'
                                  : numberSelectMode
                                  ? 'bg-white border-[#D4D0C5] hover:border-[#1B5E3F] cursor-pointer'
                                  : 'bg-white border-[#E5E3DC]'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedNumberCategory((prev) =>
                                          prev === resolvedCategory ? null : resolvedCategory
                                        )
                                      }
                                      title={
                                        isCatActive
                                          ? 'Show all categories'
                                          : `Show only ${resolvedCategory}`
                                      }
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                        isCatActive
                                          ? 'bg-[#1B5E3F] text-white'
                                          : 'bg-[#EEF5F0] text-[#1B5E3F] hover:bg-[#DFECE4]'
                                      }`}
                                    >
                                      <Tag size={11} />
                                      <span>{resolvedCategory}</span>
                                    </button>
                                    <h4 className="font-display font-bold text-base text-[#181A1B] truncate">
                                      {num.label}
                                    </h4>
                                  </div>
                                  {numberSelectMode ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedNumberIds((prev) =>
                                          prev.includes(num.id)
                                            ? prev.filter((id) => id !== num.id)
                                            : [...prev, num.id]
                                        )
                                      }
                                      className={`min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center cursor-pointer shrink-0 shadow-xs ${
                                        isSelected
                                          ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                          : 'bg-white border-[#D4D0C5] text-[#181A1B]'
                                      }`}
                                      aria-label={`Select ${num.label}`}
                                    >
                                      {isSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveSavedNumber(num.id)}
                                      className="min-h-[36px] min-w-[36px] rounded-lg text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer shrink-0"
                                      aria-label={`Delete ${num.label}`}
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  )}
                                </div>
                                <p className="text-base font-bold text-[#1B5E3F] tabular-nums">
                                  {num.phone}
                                </p>
                                {num.note && (
                                  <p className="text-xs text-[#5E6266] line-clamp-2">{num.note}</p>
                                )}
                              </div>

                              <div className="flex flex-col md:flex-row gap-2 pt-2 border-t border-[#F0EEE8]">
                                {telDigits && (
                                  <a
                                    href={`tel:${telDigits}`}
                                    className="w-full md:flex-1 min-h-[44px] px-3 rounded-xl bg-[#181A1B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Phone size={14} />
                                    <span>Call</span>
                                  </a>
                                )}
                                {waHref && (
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full md:flex-1 min-h-[44px] px-3 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                                  >
                                    <MessageCircle size={14} />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleCopyPhone(num.id, num.phone)}
                                  className="w-full md:w-auto min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  {copiedId === num.id ? <Check size={14} /> : <Copy size={14} />}
                                  <span>{copiedId === num.id ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                              {linkedProvider && (
                                <button
                                  type="button"
                                  onClick={() => onOpenProvider(linkedProvider)}
                                  className="text-xs font-semibold text-[#1B5E3F] hover:underline text-left cursor-pointer"
                                >
                                  View {linkedProvider.businessName} profile &rarr;
                                </button>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleNumbers.map(({ num, linkedProvider, resolvedCategory }) => {
                    const telDigits = sanitizePhoneForTel(num.phone);
                    const waHref = getWhatsAppHref(num.phone);
                    const isCatActive = selectedNumberCategory === resolvedCategory;

                    const isSelected = selectedNumberIds.includes(num.id);

                    return (
                      <article
                        key={num.id}
                        onClick={(e) => {
                          if (!numberSelectMode) return;
                          if ((e.target as HTMLElement).closest('button, a')) return;
                          setSelectedNumberIds((prev) =>
                            prev.includes(num.id)
                              ? prev.filter((id) => id !== num.id)
                              : [...prev, num.id]
                          );
                        }}
                        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                          numberSelectMode && isSelected
                            ? 'bg-[#EEF5F0]/55 border-[#1B5E3F] ring-2 ring-[#1B5E3F]/15 cursor-pointer'
                            : numberSelectMode
                            ? 'bg-white border-[#D4D0C5] hover:border-[#1B5E3F] cursor-pointer'
                            : 'bg-white border-[#E5E3DC]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedNumberCategory((prev) =>
                                    prev === resolvedCategory ? null : resolvedCategory
                                  )
                                }
                                title={
                                  isCatActive
                                    ? `Show all categories`
                                    : `Show only ${resolvedCategory}`
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                                  isCatActive
                                    ? 'bg-[#1B5E3F] text-white'
                                    : 'bg-[#EEF5F0] text-[#1B5E3F] hover:bg-[#DFECE4]'
                                }`}
                              >
                                <Tag size={11} />
                                <span>{resolvedCategory}</span>
                              </button>
                              <h3 className="font-display font-bold text-base text-[#181A1B] truncate">
                                {num.label}
                              </h3>
                            </div>
                            {numberSelectMode ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedNumberIds((prev) =>
                                    prev.includes(num.id)
                                      ? prev.filter((id) => id !== num.id)
                                      : [...prev, num.id]
                                  )
                                }
                                className={`min-h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center cursor-pointer shrink-0 shadow-xs ${
                                  isSelected
                                    ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                    : 'bg-white border-[#D4D0C5] text-[#181A1B]'
                                }`}
                                aria-label={`Select ${num.label}`}
                              >
                                {isSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onRemoveSavedNumber(num.id)}
                                className="min-h-[36px] min-w-[36px] rounded-lg text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer shrink-0"
                                aria-label={`Delete ${num.label}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                          <p className="text-base font-bold text-[#1B5E3F] tabular-nums">
                            {num.phone}
                          </p>
                          {num.note && (
                            <p className="text-xs text-[#5E6266] line-clamp-2">{num.note}</p>
                          )}
                        </div>

                        <div className="flex flex-col md:flex-row gap-2 pt-2 border-t border-[#F0EEE8]">
                          {telDigits && (
                            <a
                              href={`tel:${telDigits}`}
                              className="w-full md:flex-1 min-h-[44px] px-3 rounded-xl bg-[#181A1B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                            >
                              <Phone size={14} />
                              <span>Call</span>
                            </a>
                          )}
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full md:flex-1 min-h-[44px] px-3 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                            >
                              <MessageCircle size={14} />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyPhone(num.id, num.phone)}
                            className="w-full md:w-auto min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {copiedId === num.id ? <Check size={14} /> : <Copy size={14} />}
                            <span>{copiedId === num.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        {linkedProvider && (
                          <button
                            type="button"
                            onClick={() => onOpenProvider(linkedProvider)}
                            className="text-xs font-semibold text-[#1B5E3F] hover:underline text-left cursor-pointer"
                          >
                            View {linkedProvider.businessName} profile &rarr;
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* PREVIOUS ENGAGEMENTS TAB */}
      {activeTab === 'engagements' && (
        <section className="space-y-6">
          {totalEngagementsCount > 0 && onBulkDeleteEngagements && (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-[#42464A]">
                  Remove individual requests, chats, reviews, or recent searches from your history.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEngSelectMode((prev) => !prev);
                    setSelectedEngKeys([]);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    engSelectMode
                      ? 'bg-[#181A1B] text-white border-[#181A1B]'
                      : 'bg-[#FAF9F6] text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                  }`}
                >
                  <CheckSquare size={14} />
                  <span>{engSelectMode ? 'Cancel Select' : 'Select'}</span>
                </button>
              </div>

              {engSelectMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-[#D4D0C5]">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const allKeys = [
                          ...requests.map((r) => `request:${r.id}`),
                          ...conversations.map((c) => `conversation:${c.id}`),
                          ...reviews.map((rev) => `review:${rev.id}`),
                          ...searchHistory.map((sh) => `search:${sh.id}`),
                        ];
                        const allSelected = allKeys.every((k) => selectedEngKeys.includes(k));
                        setSelectedEngKeys(allSelected ? [] : allKeys);
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-white border border-[#D4D0C5] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckSquare size={14} className="text-[#1B5E3F]" />
                      <span>
                        {[
                          ...requests.map((r) => `request:${r.id}`),
                          ...conversations.map((c) => `conversation:${c.id}`),
                          ...reviews.map((rev) => `review:${rev.id}`),
                          ...searchHistory.map((sh) => `search:${sh.id}`),
                        ].every((k) => selectedEngKeys.includes(k))
                          ? 'Deselect All'
                          : 'Select All'}
                      </span>
                    </button>
                    <span className="text-xs font-medium text-[#5E6266]">
                      {selectedEngKeys.length} selected
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={selectedEngKeys.length === 0}
                    onClick={() => {
                      const parsed = selectedEngKeys.map((k) => {
                        const [kind, ...rest] = k.split(':');
                        return {
                          kind: kind as 'request' | 'conversation' | 'review' | 'search',
                          id: rest.join(':'),
                        };
                      });
                      onBulkDeleteEngagements(parsed);
                      setSelectedEngKeys([]);
                      setEngSelectMode(false);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                    <span>Delete Selected</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Quote / Booking Requests Sent */}
          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
            <h2 className="font-display font-bold text-base sm:text-lg text-[#181A1B]">
              Quote &amp; Booking Requests Sent ({requests.length})
            </h2>
            {requests.length === 0 ? (
              <p className="text-sm text-[#5E6266]">
                No booking requests sent yet. Requests you send to Postmasburg businesses appear
                here.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {requests.map((req) => {
                  const prov = providers.find((p) => p.id === req.providerId);
                  const engKey = `request:${req.id}`;
                  const checked = selectedEngKeys.includes(engKey);
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E5E3DC] p-3.5 bg-[#FAF9F6] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {engSelectMode && (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedEngKeys((prev) =>
                                  prev.includes(engKey)
                                    ? prev.filter((k) => k !== engKey)
                                    : [...prev, engKey]
                                )
                              }
                              className="cursor-pointer shrink-0"
                              aria-label={`Select ${req.providerName}`}
                            >
                              {checked ? (
                                <CheckSquare size={16} className="text-[#1B5E3F]" />
                              ) : (
                                <Square size={16} className="text-[#6B7280]" />
                              )}
                            </button>
                          )}
                          <span className="font-semibold text-sm text-[#181A1B] truncate">
                            {req.providerName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5E3DC] text-[11px] font-semibold text-[#1B5E3F] capitalize">
                            {req.status.replace(/_/g, ' ')}
                          </span>
                          {!engSelectMode && onBulkDeleteEngagements && (
                            <button
                              type="button"
                              onClick={() =>
                                onBulkDeleteEngagements([{ kind: 'request', id: req.id }])
                              }
                              aria-label={`Remove ${req.providerName} request`}
                              className="p-1 text-[#7A7E82] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-medium text-[#2D3134]">{req.serviceNeeded}</p>
                      <p className="text-xs text-[#5E6266] line-clamp-2">{req.details}</p>
                      {prov && (
                        <button
                          type="button"
                          onClick={() => onOpenProvider(prov)}
                          className="text-xs font-semibold text-[#1B5E3F] hover:underline pt-1 cursor-pointer"
                        >
                          Open Business Profile &rarr;
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Chats & Conversations */}
          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="font-display font-bold text-base sm:text-lg text-[#181A1B]">
                Previous Messages &amp; Chats ({conversations.length})
              </h2>
              {conversations.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenMessenger}
                  className="w-full sm:w-auto min-h-[44px] px-4 rounded-xl bg-[#181A1B] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare size={15} />
                  <span>Open Messenger</span>
                </button>
              )}
            </div>
            {conversations.length === 0 ? (
              <p className="text-sm text-[#5E6266]">No in-app message threads started yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {conversations.map((conv) => {
                  const engKey = `conversation:${conv.id}`;
                  const checked = selectedEngKeys.includes(engKey);
                  return (
                    <div
                      key={conv.id}
                      className="rounded-xl border border-[#E5E3DC] p-3.5 hover:border-[#1B5E3F] bg-[#FAF9F6] flex items-start justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          engSelectMode
                            ? setSelectedEngKeys((prev) =>
                                prev.includes(engKey)
                                  ? prev.filter((k) => k !== engKey)
                                  : [...prev, engKey]
                              )
                            : onOpenMessenger()
                        }
                        className="flex-1 text-left space-y-1 cursor-pointer min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          {engSelectMode &&
                            (checked ? (
                              <CheckSquare size={16} className="text-[#1B5E3F] shrink-0" />
                            ) : (
                              <Square size={16} className="text-[#6B7280] shrink-0" />
                            ))}
                          <p className="font-semibold text-sm text-[#181A1B] truncate">
                            {conv.sellerName} · {conv.contextTitle}
                          </p>
                        </div>
                        <p className="text-xs text-[#5E6266] line-clamp-1">
                          {conv.lastMessageText || 'Conversation opened'}
                        </p>
                        <p className="text-[11px] text-[#7A7E82]">{conv.lastMessageTimeLabel}</p>
                      </button>
                      {!engSelectMode && onBulkDeleteEngagements && (
                        <button
                          type="button"
                          onClick={() =>
                            onBulkDeleteEngagements([{ kind: 'conversation', id: conv.id }])
                          }
                          aria-label={`Remove ${conv.sellerName} chat`}
                          className="p-1 text-[#7A7E82] hover:text-[#DC2626] cursor-pointer shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Verified Reviews Left & Search History */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
              <h2 className="font-display font-bold text-base text-[#181A1B]">
                Your Submitted Reviews ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p className="text-sm text-[#5E6266]">
                  You have not submitted any trade reviews yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {reviews.map((rev) => {
                    const prov = providers.find((p) => p.id === rev.providerId);
                    const engKey = `review:${rev.id}`;
                    const checked = selectedEngKeys.includes(engKey);
                    return (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-[#E5E3DC] p-3 bg-[#FAF9F6] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {engSelectMode && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedEngKeys((prev) =>
                                    prev.includes(engKey)
                                      ? prev.filter((k) => k !== engKey)
                                      : [...prev, engKey]
                                  )
                                }
                                className="cursor-pointer shrink-0"
                              >
                                {checked ? (
                                  <CheckSquare size={16} className="text-[#1B5E3F]" />
                                ) : (
                                  <Square size={16} className="text-[#6B7280]" />
                                )}
                              </button>
                            )}
                            <span className="font-semibold text-sm text-[#181A1B] truncate">
                              {prov?.businessName || rev.serviceName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#D97706]">
                              <Star size={13} className="fill-[#D97706]" />
                              {rev.rating}/5
                            </span>
                            {!engSelectMode && onBulkDeleteEngagements && (
                              <button
                                type="button"
                                onClick={() =>
                                  onBulkDeleteEngagements([{ kind: 'review', id: rev.id }])
                                }
                                aria-label="Hide review from history"
                                className="p-1 text-[#7A7E82] hover:text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-[#42464A]">{rev.comment}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
              <h2 className="font-display font-bold text-base text-[#181A1B]">
                Recent Directory Searches ({searchHistory.length})
              </h2>
              {searchHistory.length === 0 ? (
                <p className="text-sm text-[#5E6266]">Your recent searches will appear here.</p>
              ) : (
                <div className="space-y-2">
                  {searchHistory.map((item) => {
                    const engKey = `search:${item.id}`;
                    const checked = selectedEngKeys.includes(engKey);
                    return (
                      <div
                        key={item.id}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E5E3DC] hover:border-[#1B5E3F] bg-[#FAF9F6] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            engSelectMode
                              ? setSelectedEngKeys((prev) =>
                                  prev.includes(engKey)
                                    ? prev.filter((k) => k !== engKey)
                                    : [...prev, engKey]
                                )
                              : onRunSearchQuery(item.query)
                          }
                          className="flex-1 inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#181A1B] truncate text-left cursor-pointer"
                        >
                          {engSelectMode ? (
                            checked ? (
                              <CheckSquare size={15} className="text-[#1B5E3F] shrink-0" />
                            ) : (
                              <Square size={15} className="text-[#6B7280] shrink-0" />
                            )
                          ) : (
                            <Search size={14} className="text-[#1B5E3F] shrink-0" />
                          )}
                          <span className="truncate">{item.query}</span>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-[#5E6266]">
                            {item.matchCount} match{item.matchCount === 1 ? '' : 'es'}
                          </span>
                          {!engSelectMode && onBulkDeleteEngagements && (
                            <button
                              type="button"
                              onClick={() =>
                                onBulkDeleteEngagements([{ kind: 'search', id: item.id }])
                              }
                              aria-label={`Delete search ${item.query}`}
                              className="p-1 text-[#7A7E82] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* DYNAMIC CONTACT OPTIONS MODAL FOR SAVED PROFILE */}
      {contactModalData && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setContactModalEntry(null)}
        >
          <div
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E5E3DC] shadow-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1B5E3F]">
                  Available Contact Options
                </p>
                <h2 className="font-display font-bold text-lg text-[#181A1B] truncate">
                  {contactModalData.title}
                </h2>
                <p className="text-xs text-[#5E6266] truncate">{contactModalData.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setContactModalEntry(null)}
                aria-label="Close contact options"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5E3DC] text-[#5E6266] hover:text-[#181A1B] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {contactModalData.evaluation.schedule.hasRestrictedHours && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                  contactModalData.evaluation.schedule.isWithinHours
                    ? 'bg-[#EEF5F0] border-[#D3E4DA] text-[#14472F]'
                    : 'bg-[#FEF9EC] border-[#F5E0A3] text-[#78350F]'
                }`}
              >
                <Clock size={14} className="shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Contact hours: </span>
                  <span>{contactModalData.evaluation.schedule.hoursLabel}</span>
                </div>
              </div>
            )}

            {contactModalData.contactInstructions?.trim() && (
              <div className="rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] px-3 py-2.5 text-xs text-[#42464A] space-y-0.5">
                <p className="font-semibold text-[#181A1B]">Contact Instructions</p>
                <p className="leading-relaxed">{contactModalData.contactInstructions}</p>
              </div>
            )}

            {/* Render ONLY the contact channels configured/available for this specific profile */}
            <div className="space-y-2.5">
              {contactModalData.evaluation.inApp.available && contactModalData.inAppTarget && (
                <button
                  type="button"
                  onClick={() => {
                    const target = contactModalData.inAppTarget!;
                    setContactModalEntry(null);
                    onContactInApp(target);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-sm font-semibold flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MessageSquare size={17} />
                    <span>Contact through App</span>
                  </span>
                  <span className="text-[11px] text-white/75">In-App Chat</span>
                </button>
              )}

              {contactModalData.evaluation.whatsapp.configured &&
                (contactModalData.evaluation.whatsapp.availableNow &&
                contactModalData.evaluation.whatsapp.href ? (
                  <a
                    href={contactModalData.evaluation.whatsapp.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-sm font-semibold flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <MessageCircle size={17} />
                      <span>WhatsApp</span>
                    </span>
                    <span className="text-xs text-white/85 tabular-nums">
                      {(contactModalData as { whatsappDisplay?: string }).whatsappDisplay ||
                        contactModalData.phoneDisplay}
                    </span>
                  </a>
                ) : (
                  <div className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs text-[#5E6266] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#181A1B]">
                      <MessageCircle size={15} className="text-[#1B5E3F]" />
                      <span>
                        WhatsApp (
                        {(contactModalData as { whatsappDisplay?: string }).whatsappDisplay ||
                          contactModalData.phoneDisplay}
                        )
                      </span>
                    </span>
                    <span className="text-[11px] text-[#78350F]">
                      {contactModalData.evaluation.schedule.hoursLabel}
                    </span>
                  </div>
                ))}

              {contactModalData.evaluation.call.configured &&
                (contactModalData.evaluation.call.availableNow &&
                contactModalData.evaluation.call.href ? (
                  <a
                    href={contactModalData.evaluation.call.href}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-[#D4D0C5] hover:border-[#181A1B] text-[#181A1B] text-sm font-semibold flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Phone size={17} className="text-[#1B5E3F]" />
                      <span>Call Phone Number</span>
                    </span>
                    <span className="text-xs font-bold text-[#1B5E3F] tabular-nums">
                      {contactModalData.phoneDisplay}
                    </span>
                  </a>
                ) : (
                  <div className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs text-[#5E6266] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#181A1B]">
                      <Phone size={15} className="text-[#1B5E3F]" />
                      <span>Call ({contactModalData.phoneDisplay})</span>
                    </span>
                    <span className="text-[11px] text-[#78350F]">
                      {contactModalData.evaluation.schedule.hoursLabel}
                    </span>
                  </div>
                ))}

              {contactModalData.evaluation.email.configured &&
                contactModalData.evaluation.email.href && (
                  <a
                    href={contactModalData.evaluation.email.href}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-[#D4D0C5] hover:border-[#1B5E3F] text-[#181A1B] text-sm font-semibold flex items-center justify-between gap-3"
                  >
                    <span className="inline-flex items-center gap-2.5 shrink-0">
                      <Mail size={17} className="text-[#1B5E3F]" />
                      <span>Email</span>
                    </span>
                    <span className="text-xs text-[#5E6266] truncate">
                      {contactModalData.emailDisplay}
                    </span>
                  </a>
                )}

              {contactModalData.evaluation.links.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] hover:border-[#1B5E3F] text-[#181A1B] text-xs sm:text-sm font-semibold flex items-center justify-between gap-2"
                >
                  <span className="truncate">{link.label}</span>
                  <ExternalLink size={15} className="text-[#5E6266] shrink-0" />
                </a>
              ))}

              {!(contactModalData.evaluation.inApp.available && contactModalData.inAppTarget) &&
                !contactModalData.evaluation.whatsapp.configured &&
                !contactModalData.evaluation.call.configured &&
                !contactModalData.evaluation.email.configured &&
                contactModalData.evaluation.links.length === 0 && (
                  <p className="text-xs text-[#5E6266] bg-[#FAF9F6] border border-[#E5E3DC] rounded-xl p-3">
                    No direct contact channels are currently enabled on this profile.
                  </p>
                )}
            </div>

            {(contactModalData.liveProvider || contactModalData.liveProduct) && (
              <button
                type="button"
                onClick={() => {
                  const prov = contactModalData.liveProvider;
                  const prod = contactModalData.liveProduct;
                  setContactModalEntry(null);
                  if (prov) onOpenProvider(prov);
                  else if (prod) onOpenProduct(prod);
                }}
                className="w-full min-h-[40px] rounded-xl border border-[#E5E3DC] hover:border-[#181A1B] text-xs font-semibold text-[#42464A] cursor-pointer"
              >
                Open Full Profile Page
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
