import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  History,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  Conversation,
  MarketplaceProduct,
  ProviderProfile,
  Review,
  SavedNumberEntry,
  SavedProfileEntry,
  SearchHistoryEntry,
  ServiceRequest,
} from '../types';
import { getWhatsAppHref, sanitizePhoneForTel } from '../utils/contactAvailability';

interface SavedSectionProps {
  savedProfiles: SavedProfileEntry[];
  savedNumbers: SavedNumberEntry[];
  providers: ProviderProfile[];
  products: MarketplaceProduct[];
  requests: ServiceRequest[];
  conversations: Conversation[];
  reviews: Review[];
  searchHistory: SearchHistoryEntry[];
  onBack: () => void;
  onOpenProvider: (provider: ProviderProfile) => void;
  onOpenProduct: (product: MarketplaceProduct) => void;
  onRemoveSavedProfile: (targetType: 'provider' | 'product', targetId: string) => void;
  onAddSavedNumber: (label: string, phone: string, note?: string) => void;
  onRemoveSavedNumber: (id: string) => void;
  onOpenMessenger: () => void;
  onRunSearchQuery: (query: string) => void;
  onNavigateTrades: () => void;
}

type SavedTab = 'profiles' | 'numbers' | 'engagements';

export const SavedSection: React.FC<SavedSectionProps> = ({
  savedProfiles,
  savedNumbers,
  providers,
  products,
  requests,
  conversations,
  reviews,
  searchHistory,
  onBack,
  onOpenProvider,
  onOpenProduct,
  onRemoveSavedProfile,
  onAddSavedNumber,
  onRemoveSavedNumber,
  onOpenMessenger,
  onRunSearchQuery,
  onNavigateTrades,
}) => {
  const [activeTab, setActiveTab] = useState<SavedTab>('profiles');
  const [newLabel, setNewLabel] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');
  const [formError, setFormError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
    const digits = sanitizePhoneForTel(newPhone);
    if (digits.length < 7) {
      setFormError('Enter a valid South African phone number (at least 7 digits).');
      return;
    }
    onAddSavedNumber(newLabel.trim(), newPhone.trim(), newNote.trim() || undefined);
    setNewLabel('');
    setNewPhone('');
    setNewNote('');
  };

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
            Keep trusted Postmasburg tradespeople, contact numbers, and your past enquiries handy
            for future jobs.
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
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedProfiles.map((entry) => {
                const liveProvider =
                  entry.targetType === 'provider'
                    ? providers.find((p) => p.id === entry.targetId)
                    : undefined;
                const liveProduct =
                  entry.targetType === 'product'
                    ? products.find((p) => p.id === entry.targetId)
                    : undefined;
                const phone = liveProvider?.phone || liveProduct?.sellerPhone || entry.phone || '';
                const waHref = phone
                  ? getWhatsAppHref(
                      phone,
                      `Hi ${entry.title}, I saved your listing on 8420 PAGES and would like a quote.`
                    )
                  : '';

                return (
                  <article
                    key={`${entry.targetType}-${entry.targetId}`}
                    className="bg-white rounded-2xl border border-[#E5E3DC] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F5F0] text-[#5E6266] text-[11px] font-semibold">
                          {entry.targetType === 'product' ? (
                            <ShoppingBag size={12} />
                          ) : (
                            <UserCheck size={12} />
                          )}
                          <span>
                            {entry.targetType === 'product' ? 'Buy & Sell Item' : 'Trade Business'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveSavedProfile(entry.targetType, entry.targetId)}
                          className="min-h-[36px] min-w-[36px] rounded-lg text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                          aria-label={`Remove ${entry.title} from saved`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <h3 className="font-display font-bold text-base text-[#181A1B] line-clamp-1">
                        {liveProvider?.businessName || liveProduct?.title || entry.title}
                      </h3>
                      <p className="text-xs text-[#5E6266] line-clamp-1">
                        {liveProvider?.category || liveProduct?.category || entry.subtitle}
                      </p>
                      {phone && (
                        <p className="text-xs font-semibold text-[#181A1B] tabular-nums pt-1">
                          {phone}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col md:flex-row gap-2 pt-2 border-t border-[#F0EEE8]">
                      {(liveProvider || liveProduct) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (liveProvider) onOpenProvider(liveProvider);
                            else if (liveProduct) onOpenProduct(liveProduct);
                          }}
                          className="w-full md:flex-1 min-h-[44px] px-3 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Open Profile
                        </button>
                      )}
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full md:w-auto min-h-[44px] px-3 rounded-xl bg-[#1B5E3F] hover:bg-[#14472F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <MessageCircle size={15} />
                          <span>WhatsApp</span>
                        </a>
                      )}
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Note (e.g. Emergency geyser quotes)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm text-[#181A1B]"
              />
            </div>
            {formError && (
              <p className="text-xs font-medium text-[#B91C1C]">{formError}</p>
            )}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedNumbers.map((num) => {
                const telDigits = sanitizePhoneForTel(num.phone);
                const waHref = getWhatsAppHref(num.phone);
                const linkedProvider = num.providerId
                  ? providers.find((p) => p.id === num.providerId)
                  : undefined;

                return (
                  <article
                    key={num.id}
                    className="bg-white rounded-2xl border border-[#E5E3DC] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-[#181A1B] truncate">
                          {num.label}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveSavedNumber(num.id)}
                          className="min-h-[36px] min-w-[36px] rounded-lg text-[#7A7E82] hover:text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center cursor-pointer"
                          aria-label={`Delete ${num.label}`}
                        >
                          <Trash2 size={15} />
                        </button>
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
        </section>
      )}

      {/* PREVIOUS ENGAGEMENTS TAB */}
      {activeTab === 'engagements' && (
        <section className="space-y-6">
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
                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E5E3DC] p-3.5 bg-[#FAF9F6] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#181A1B] truncate">
                          {req.providerName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5E3DC] text-[11px] font-semibold text-[#1B5E3F] capitalize">
                          {req.status.replace(/_/g, ' ')}
                        </span>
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
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={onOpenMessenger}
                    className="text-left rounded-xl border border-[#E5E3DC] p-3.5 hover:border-[#1B5E3F] bg-[#FAF9F6] space-y-1 cursor-pointer"
                  >
                    <p className="font-semibold text-sm text-[#181A1B] truncate">
                      {conv.sellerName} · {conv.contextTitle}
                    </p>
                    <p className="text-xs text-[#5E6266] line-clamp-1">
                      {conv.lastMessageText || 'Conversation opened'}
                    </p>
                    <p className="text-[11px] text-[#7A7E82]">{conv.lastMessageTimeLabel}</p>
                  </button>
                ))}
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
                    return (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-[#E5E3DC] p-3 bg-[#FAF9F6] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#181A1B]">
                            {prov?.businessName || rev.serviceName}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#D97706]">
                            <Star size={13} className="fill-[#D97706]" />
                            {rev.rating}/5
                          </span>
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
                  {searchHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onRunSearchQuery(item.query)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E5E3DC] hover:border-[#1B5E3F] bg-[#FAF9F6] flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#181A1B] truncate">
                        <Search size={14} className="text-[#1B5E3F] shrink-0" />
                        <span className="truncate">{item.query}</span>
                      </span>
                      <span className="text-[11px] text-[#5E6266] shrink-0">
                        {item.matchCount} match{item.matchCount === 1 ? '' : 'es'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
