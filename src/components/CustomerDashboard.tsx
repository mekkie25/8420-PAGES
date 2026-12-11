import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  LogIn,
  MessageSquare,
  MessageSquareText,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
} from 'lucide-react';
import {
  CustomerAccount,
  MarketplaceProduct,
  OpenTownRequest,
  ProviderProfile,
  Review,
  SearchHistoryEntry,
  ServiceRequest,
} from '../types';
import { ProductCard } from './ProductsMarketplace';
import { validatePhoneNumber } from '../utils/contactValidation';

interface CustomerDashboardProps {
  customer: CustomerAccount;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onSaveProfile: (displayName: string, area: string, phone: string) => Promise<void>;
  requests: ServiceRequest[];
  openTownRequests: OpenTownRequest[];
  reviews: Review[];
  providers: ProviderProfile[];
  products: MarketplaceProduct[];
  searchHistory: SearchHistoryEntry[];
  onConfirmCompleted: (requestId: string) => Promise<void>;
  onSubmitReview: (payload: {
    requestId: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onRunHistorySearch: (query: string) => void;
  onOpenProvider: (providerId: string) => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
  onEditProduct?: (product: MarketplaceProduct) => void;
  onOpenSellModal: () => void;
  unreadMessagesCount?: number;
  onOpenMessages?: () => void;
}

type CustomerTab = 'requests' | 'products' | 'reviews' | 'history';

const STATUS_LABELS: Record<ServiceRequest['status'], string> = {
  sent: 'Waiting for provider to accept',
  accepted: 'Provider accepted — job in progress',
  declined: 'Provider declined this request',
  provider_completed: 'Provider marked done — please confirm',
  customer_confirmed: 'Completed & confirmed',
};

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  customer,
  isSignedIn,
  onSignIn,
  onSaveProfile,
  requests,
  openTownRequests,
  reviews,
  providers,
  products,
  searchHistory,
  onConfirmCompleted,
  onSubmitReview,
  onRunHistorySearch,
  onOpenProvider,
  onSelectProduct,
  onEditProduct,
  onOpenSellModal,
  unreadMessagesCount = 0,
  onOpenMessages,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>('requests');
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(customer.name);
  const [areaInput, setAreaInput] = useState(customer.area);
  const [phoneInput, setPhoneInput] = useState(customer.phone);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');

  const myRequests = requests.filter((r) => r.customerUid === customer.uid);
  const myOpenRequests = openTownRequests.filter((r) => r.customerUid === customer.uid);
  const myReviews = reviews.filter((r) => r.customerUid === customer.uid && !r.hiddenByAdmin);
  const myProducts = products.filter((p) => p.sellerUid === customer.uid);

  const pendingConfirmCount = myRequests.filter((r) => r.status === 'provider_completed').length;
  const readyToReviewCount = myRequests.filter(
    (r) => r.status === 'customer_confirmed' && !r.reviewId
  ).length;

  const handleConfirm = async (requestId: string) => {
    setActionError('');
    setBusyId(requestId);
    try {
      await onConfirmCompleted(requestId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not confirm completion.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent, requestId: string) => {
    e.preventDefault();
    setActionError('');
    const draft = reviewDrafts[requestId] || { rating: 5, comment: '' };
    if (draft.comment.trim().length < 5) {
      setActionError('Please write a short comment (at least 5 characters) about the job.');
      return;
    }
    setBusyId(requestId);
    try {
      await onSubmitReview({
        requestId,
        rating: draft.rating,
        comment: draft.comment.trim(),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#181A1B]">
          Sign in to view your requests and verified reviews
        </h1>
        <p className="text-sm text-[#42464A]">
          Free for Postmasburg residents. Sign in with Google so your service requests,
          confirmations, and verified reviews stay saved to your account.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <LogIn size={18} />
          <span>Sign in with Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Friendly Customer Header */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 md:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5E6266]">
              Customer dashboard · {customer.area}
              {customer.phone ? ` · ${customer.phone}` : ''}
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181A1B] mt-0.5">
              Welcome back, {customer.name.split(' ')[0]}
            </h1>
            <p className="text-sm text-[#42464A] mt-1">
              Track your service requests, confirm finished jobs, and leave verified reviews.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 border-t md:border-t-0 pt-3 md:pt-0 border-[#F0EEE8]">
            <div>
              <span className="block text-xs text-[#6B7075]">Active requests</span>
              <span className="font-display text-xl font-bold text-[#181A1B] tabular-nums">
                {myRequests.length}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6B7075]">Needs confirming</span>
              <span className="font-display text-xl font-bold text-[#B45309] tabular-nums">
                {pendingConfirmCount}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6B7075]">Reviews unlocked</span>
              <span className="font-display text-xl font-bold text-[#1B5E3F] tabular-nums">
                {readyToReviewCount}
              </span>
            </div>
            {onOpenMessages && (
              <button
                type="button"
                onClick={onOpenMessages}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare size={14} />
                <span>Messages{unreadMessagesCount > 0 ? ` (${unreadMessagesCount})` : ''}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setNameInput(customer.name);
                setAreaInput(customer.area);
                setPhoneInput(customer.phone);
                setEditingProfile((v) => !v);
              }}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] text-xs font-semibold cursor-pointer"
            >
              {editingProfile ? 'Close details' : 'Edit my contact details'}
            </button>
          </div>
        </div>

        {editingProfile && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setProfileErrorMsg('');
              if (phoneInput.trim()) {
                const phoneCheck = validatePhoneNumber(phoneInput, {
                  required: false,
                  label: 'Cellphone number',
                });
                if (!phoneCheck.valid) {
                  setProfileErrorMsg(phoneCheck.error || 'Enter a valid phone number.');
                  return;
                }
              }
              await onSaveProfile(nameInput, areaInput, phoneInput);
              setEditingProfile(false);
              setProfileSavedMsg('Your contact details were saved to your cloud profile.');
            }}
            className="pt-4 border-t border-[#F0EEE8] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Your name</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Suburb / area</label>
              <input
                type="text"
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Cellphone (for providers)</label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setProfileErrorMsg('');
                }}
                placeholder="082 123 4567"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save size={15} />
              <span>Save details</span>
            </button>
          </form>
        )}

        {profileErrorMsg && (
          <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
            {profileErrorMsg}
          </p>
        )}

        {profileSavedMsg && (
          <p className="text-xs font-medium text-[#1B5E3F]">{profileSavedMsg}</p>
        )}
      </section>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#EFECE6] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'requests'
              ? 'bg-white text-[#181A1B] shadow-xs'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <Clock size={16} />
          <span>My Requests ({myRequests.length + myOpenRequests.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'products'
              ? 'bg-white text-[#181A1B] shadow-xs'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <ShoppingBag size={16} />
          <span>My Items for Sale ({myProducts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'reviews'
              ? 'bg-white text-[#181A1B] shadow-xs'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <MessageSquareText size={16} />
          <span>My Reviews ({myReviews.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-white text-[#181A1B] shadow-xs'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <History size={16} />
          <span>Search History ({searchHistory.length})</span>
        </button>
      </div>

      {actionError && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {actionError}
        </div>
      )}

      {/* Tab 1: My Requests */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {myRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center">
              <p className="font-display text-lg font-semibold text-[#181A1B]">
                No service requests yet
              </p>
              <p className="text-sm text-[#5E6266] mt-1">
                Search on the home page to find a local business and send your first request.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {myRequests.map((req) => {
                const draft = reviewDrafts[req.id] || { rating: 5, comment: '' };
                const stepIndex =
                  req.status === 'sent'
                    ? 1
                    : req.status === 'accepted'
                    ? 2
                    : req.status === 'provider_completed'
                    ? 3
                    : req.status === 'customer_confirmed'
                    ? 4
                    : 0;

                return (
                  <article
                    key={req.id}
                    className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#5E6266] tabular-nums">
                          Sent {req.createdAt} · {req.customerArea}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenProvider(req.providerId)}
                          className="font-display text-lg font-semibold text-[#181A1B] hover:text-[#1B5E3F] text-left cursor-pointer"
                        >
                          {req.providerName}
                        </button>
                        <p className="text-sm font-medium text-[#2D3134] mt-0.5">
                          {req.serviceNeeded}
                        </p>
                        <p className="text-sm text-[#5E6266] mt-1">{req.details}</p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <span
                          className={`text-xs font-semibold ${
                            req.status === 'provider_completed'
                              ? 'text-[#B45309]'
                              : req.status === 'customer_confirmed'
                              ? 'text-[#1B5E3F]'
                              : req.status === 'declined'
                              ? 'text-[#B91C1C]'
                              : 'text-[#42464A]'
                          }`}
                        >
                          {STATUS_LABELS[req.status]}
                        </span>
                        <p className="text-xs text-[#6B7075] mt-0.5">
                          Preferred: {req.preferredTime}
                        </p>
                      </div>
                    </div>

                    {req.status !== 'declined' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#F0EEE8] text-xs">
                        {[
                          '1. Request sent',
                          '2. Provider accepted',
                          '3. Provider marked done',
                          '4. You confirmed & review',
                        ].map((label, idx) => {
                          const active = stepIndex >= idx + 1;
                          return (
                            <div
                              key={label}
                              className={`px-3 py-2 rounded-lg border ${
                                active
                                  ? 'bg-[#EEF5F0] border-[#C6DFCD] text-[#1B5E3F] font-medium'
                                  : 'bg-[#FAF9F6] border-[#ECEAE3] text-[#7A7E82]'
                              }`}
                            >
                              {label}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {req.status === 'provider_completed' && (
                      <div className="p-4 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#181A1B]">
                            {req.providerName} marked this job as finished
                          </p>
                          <p className="text-xs text-[#5E6266] mt-0.5">
                            Confirm only once the work is complete to unlock your verified review.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleConfirm(req.id)}
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <CheckCircle2 size={17} />
                          <span>
                            {busyId === req.id ? 'Confirming...' : 'Yes, job is completed'}
                          </span>
                        </button>
                      </div>
                    )}

                    {req.status === 'customer_confirmed' && !req.reviewId && (
                        <form
                          onSubmit={(e) => handleReviewSubmit(e, req.id)}
                          className="p-4 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-3"
                        >
                          <div className="flex items-center gap-2 text-sm font-semibold text-[#1B5E3F]">
                            <ShieldCheck size={18} />
                            <span>Your verified review is unlocked</span>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#181A1B] mb-1.5">
                              How many stars would you give?
                            </label>
                            <div className="flex items-center gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    setReviewDrafts((prev) => ({
                                      ...prev,
                                      [req.id]: { ...draft, rating: star },
                                    }))
                                  }
                                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#D4D0C5] flex items-center justify-center cursor-pointer"
                                  aria-label={`${star} stars`}
                                >
                                  <Star
                                    size={22}
                                    className={
                                      star <= draft.rating
                                        ? 'fill-[#D97706] text-[#D97706]'
                                        : 'text-[#C9C5B9]'
                                    }
                                  />
                                </button>
                              ))}
                              <span className="ml-2 text-sm font-semibold text-[#181A1B] tabular-nums">
                                {draft.rating} / 5
                              </span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#181A1B] mb-1.5">
                              Share your honest experience with other Postmasburg neighbours
                            </label>
                            <textarea
                              rows={3}
                              value={draft.comment}
                              onChange={(e) =>
                                setReviewDrafts((prev) => ({
                                  ...prev,
                                  [req.id]: { ...draft, comment: e.target.value },
                                }))
                              }
                              placeholder="Was the work neat, on time, and fairly priced?"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DFCD] bg-white text-sm text-[#181A1B]"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={busyId === req.id}
                            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                          >
                            {busyId === req.id ? 'Saving review...' : 'Post verified review'}
                          </button>
                        </form>
                    )}

                    {req.reviewId && (
                      <p className="text-xs font-medium text-[#1B5E3F] inline-flex items-center gap-1.5">
                        <ShieldCheck size={15} />
                        <span>Verified review submitted for this job</span>
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {myOpenRequests.length > 0 && (
            <section className="space-y-3 pt-2">
              <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                Your town-wide requests ({myOpenRequests.length})
              </h2>
              <div className="space-y-3">
                {myOpenRequests.map((tr) => (
                  <div
                    key={tr.id}
                    className="bg-white rounded-2xl border border-[#E5E3DC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs text-[#5E6266] tabular-nums">
                        Posted {tr.createdAt} · Category: {tr.categoryHint}
                      </p>
                      <p className="font-semibold text-sm text-[#181A1B] mt-0.5">
                        “{tr.searchQuery}”
                      </p>
                      <p className="text-sm text-[#42464A] mt-0.5">{tr.details}</p>
                    </div>
                    <span className="text-xs font-medium text-[#1B5E3F] whitespace-nowrap">
                      {tr.notifiedProviderIds.length} local{' '}
                      {tr.notifiedProviderIds.length === 1 ? 'provider' : 'providers'} notified
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Tab 2: My Items for Sale */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                Your Buy &amp; Sell listings
              </h2>
              <p className="text-xs text-[#5E6266]">
                Click any item to mark it as Sold or remove it.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSellModal}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              <span>Sell an Item Free</span>
            </button>
          </div>

          {myProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#181A1B]">
                You have no items listed yet
              </p>
              <p className="text-sm text-[#5E6266]">
                Post used household items, tools, or free giveaways to Postmasburg neighbours at zero cost.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {myProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="flex flex-col gap-2 bg-[#FAF9F6] p-2 rounded-2xl border border-[#E5E3DC]"
                >
                  <ProductCard product={prod} onSelect={onSelectProduct} />
                  {onEditProduct && (
                    <div className="px-1.5 pb-1 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#5E6266]">
                        {prod.status === 'sold' ? 'Marked Sold' : 'Live in Buy & Sell'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditProduct(prod)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil size={13} />
                        <span>Edit Ad</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: My Reviews */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {myReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center">
              <p className="font-display text-lg font-semibold text-[#181A1B]">
                No reviews written yet
              </p>
              <p className="text-sm text-[#5E6266] mt-1">
                Once you confirm a completed job under My Requests, you can leave a verified star
                rating and comment.
              </p>
            </div>
          ) : (
            myReviews.map((rev) => {
              const prov = providers.find((p) => p.id === rev.providerId);
              return (
                <article
                  key={rev.id}
                  className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenProvider(rev.providerId)}
                        className="font-display font-semibold text-base text-[#181A1B] hover:text-[#1B5E3F] cursor-pointer"
                      >
                        {prov?.businessName || 'Local Provider'}
                      </button>
                      <p className="text-xs text-[#5E6266]">
                        {rev.serviceName} · {rev.createdAt} · Verified customer
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={16}
                          className={
                            s <= rev.rating
                              ? 'fill-[#D97706] text-[#D97706]'
                              : 'text-[#D4D0C5]'
                          }
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-[#2D3134] leading-relaxed">{rev.comment}</p>
                  {rev.providerReply && (
                    <div className="mt-2 ml-4 pl-3 border-l border-[#D4D0C5] text-sm">
                      <p className="text-xs font-semibold text-[#181A1B]">
                        Reply from {prov?.businessName}
                      </p>
                      <p className="text-[#42464A] mt-0.5">{rev.providerReply}</p>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Search History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] divide-y divide-[#F0EEE8]">
          {searchHistory.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-display text-lg font-semibold text-[#181A1B]">
                No searches saved yet
              </p>
              <p className="text-sm text-[#5E6266] mt-1">
                Your recent smart searches on the home page will appear here so you can repeat them
                with one tap.
              </p>
            </div>
          ) : (
            searchHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium text-sm text-[#181A1B]">“{item.query}”</p>
                  <p className="text-xs text-[#5E6266] tabular-nums mt-0.5">
                    {item.timestamp} · {item.matchCount}{' '}
                    {item.matchCount === 1 ? 'match' : 'matches'} found
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRunHistorySearch(item.query)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#1B5E3F] text-sm font-medium text-[#181A1B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Search size={15} />
                  <span>Search again</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
