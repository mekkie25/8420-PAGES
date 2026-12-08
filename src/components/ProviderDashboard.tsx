import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  Flag,
  Inbox,
  Lock,
  LogIn,
  MessageSquareReply,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  IntegrationStatus,
  OpenTownRequest,
  PortfolioPhoto,
  ProviderProfile,
  Review,
  ServiceItem,
  ServiceRequest,
} from '../types';
import {
  evaluateProfileCompleteness,
  getProviderRatingStats,
  isProviderLive,
} from '../utils/profileCompleteness';
import { compressImageFile } from '../utils/imageCompress';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';

interface ProviderDashboardProps {
  providers: ProviderProfile[];
  currentUserUid: string | null;
  isAdmin: boolean;
  isSignedIn: boolean;
  selectedProviderId: string;
  onSelectProviderId: (id: string) => void;
  onSignIn: () => Promise<void>;
  categories: string[];
  requests: ServiceRequest[];
  openTownRequests: OpenTownRequest[];
  reviews: Review[];
  monthlyPriceZar: number;
  integrationStatus: IntegrationStatus;
  onStartNewProvider: () => void;
  onUpdateRequestStatus: (
    requestId: string,
    status: 'accepted' | 'declined' | 'provider_completed'
  ) => Promise<void>;
  onReplyReview: (reviewId: string, providerId: string, reply: string) => Promise<void>;
  onReportReview: (reviewId: string, reason: string, reporterName: string) => Promise<void>;
  onSaveProfile: (providerId: string, updates: Partial<ProviderProfile>) => Promise<void>;
  onActivateCheckout: (
    provider: ProviderProfile,
    gateway: 'payfast' | 'yoco' | 'auto'
  ) => Promise<void>;
  onExpireSubscription: (providerId: string) => Promise<void>;
}

type ProviderTab = 'requests' | 'reviews' | 'profile' | 'subscription';

const SAMPLE_WORK_PRESETS = [
  { url: '/src/assets/images/work_plumbing_geyser_1796719208608.jpg', label: 'Geyser & pipe photo' },
  { url: '/src/assets/images/work_bakery_cake_1796719208945.jpg', label: 'Celebration cake photo' },
  { url: '/src/assets/images/work_electrical_panel_1796719210297.jpg', label: 'Electrical DB board photo' },
  { url: '/src/assets/images/work_mechanic_engine_1796719210295.jpg', label: 'Mechanic bay photo' },
  { url: '/src/assets/images/work_garden_lawn_1796719211290.jpg', label: 'Landscaped garden photo' },
  { url: 'svg:plumbing-pipes', label: 'Trade work sample card' },
];

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  providers,
  currentUserUid,
  isAdmin,
  isSignedIn,
  selectedProviderId,
  onSelectProviderId,
  onSignIn,
  categories,
  requests,
  openTownRequests,
  reviews,
  monthlyPriceZar,
  integrationStatus,
  onStartNewProvider,
  onUpdateRequestStatus,
  onReplyReview,
  onReportReview,
  onSaveProfile,
  onActivateCheckout,
  onExpireSubscription,
}) => {
  const manageableProviders = providers.filter(
    (p) => currentUserUid && p.ownerUid === currentUserUid
  );

  const provider =
    manageableProviders.find((p) => p.id === selectedProviderId) || manageableProviders[0] || null;

  const [tab, setTab] = useState<ProviderTab>('requests');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [draft, setDraft] = useState<ProviderProfile | null>(provider);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState(SAMPLE_WORK_PRESETS[0].url);

  const [smsSent, setSmsSent] = useState(false);
  const [smsCodeInput, setSmsCodeInput] = useState('');
  const [smsDemoCode, setSmsDemoCode] = useState('');
  const [smsNotice, setSmsNotice] = useState('');

  useEffect(() => {
    setDraft(provider);
    setFeedback('');
    setErrorMsg('');
    setSmsSent(false);
    setSmsDemoCode('');
  }, [provider]);

  if (!isSignedIn) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
          Business Owner Login
        </p>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181A1B]">
          8420 Pages Business Portal
        </h1>
        <p className="text-sm text-[#42464A] leading-relaxed">
          Sign in with your business Google account to check how much traffic your listing is
          getting, reply to customer job requests, respond to verified reviews, and manage your
          profile.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn size={18} />
            <span>Sign in as Business Owner</span>
          </button>
          <button
            type="button"
            onClick={onStartNewProvider}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] text-sm font-semibold cursor-pointer"
          >
            Register a New Business
          </button>
        </div>
      </div>
    );
  }

  if (!provider || !draft) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#181A1B]">
          No business linked to your account yet
        </h1>
        <p className="text-sm text-[#42464A]">
          Create your Postmasburg business profile to verify your phone number, upload 3 photos of
          past work, and go live on 8420 Pages.
        </p>
        <button
          type="button"
          onClick={onStartNewProvider}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <UserPlus size={18} />
          <span>Add Your Business Now</span>
        </button>
      </div>
    );
  }

  const completeness = evaluateProfileCompleteness(draft);
  const live = isProviderLive(provider);
  const { avgRating, reviewCount } = getProviderRatingStats(provider.id, reviews);

  const incomingRequests = requests.filter((r) => r.providerId === provider.id);
  const completedCount = incomingRequests.filter(
    (r) => r.status === 'provider_completed' || r.status === 'customer_confirmed'
  ).length;
  const providerReviews = reviews.filter((r) => r.providerId === provider.id && !r.hiddenByAdmin);
  const matchingTownLeads = openTownRequests.filter(
    (tr) =>
      tr.notifiedProviderIds.includes(provider.id) ||
      tr.categoryHint.toLowerCase() === provider.category.toLowerCase()
  );

  const handleRequestAction = async (
    requestId: string,
    nextStatus: 'accepted' | 'declined' | 'provider_completed'
  ) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await onUpdateRequestStatus(requestId, nextStatus);
      setFeedback('Job status updated in cloud.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update job status.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplySubmit = async (reviewId: string) => {
    const text = (replyDrafts[reviewId] || '').trim();
    if (text.length < 2) {
      setErrorMsg('Please write at least 2 characters for your public reply.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onReplyReview(reviewId, provider.id, text);
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      setFeedback('Public reply posted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not post reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedback('');
    if (draft.businessName.trim().length < 2) {
      setErrorMsg('Business name must be at least 2 characters.');
      return;
    }
    if (draft.ownerName.trim().length < 1) {
      setErrorMsg('Owner name is required.');
      return;
    }
    setBusy(true);
    try {
      await onSaveProfile(provider.id, {
        businessName: draft.businessName.trim(),
        ownerName: draft.ownerName.trim(),
        category: draft.category,
        description: draft.description.trim(),
        services: draft.services.filter((s) => s.name.trim() && s.priceRange.trim()),
        serviceArea: draft.serviceArea.trim(),
        workingHours: draft.workingHours.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        profilePhoto: draft.profilePhoto,
        coverPhoto: draft.coverPhoto || '',
        workPhotos: draft.workPhotos,
        yearsExperience: Number(draft.yearsExperience) || 0,
        qualifications: draft.qualifications.trim(),
      });
      setFeedback('Profile saved to cloud!');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'Could not save changes. Please make sure all required fields are valid.'
          : raw || 'Could not save profile.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'profile' | 'cover' | 'work'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, target === 'cover' ? 760 : 560, 0.62);
      if (target === 'profile') {
        setDraft((prev) => (prev ? { ...prev, profilePhoto: dataUrl } : prev));
      } else if (target === 'cover') {
        setDraft((prev) => (prev ? { ...prev, coverPhoto: dataUrl } : prev));
      } else {
        const nextPhoto: PortfolioPhoto = {
          id: `wp-${Date.now()}`,
          url: dataUrl,
          caption: newPhotoCaption.trim() || file.name.replace(/\.[^.]+$/, ''),
        };
        setDraft((prev) =>
          prev ? { ...prev, workPhotos: [...prev.workPhotos, nextPhoto] } : prev
        );
        setNewPhotoCaption('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Switcher Bar */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <ProviderAvatar src={provider.profilePhoto} name={provider.businessName} />
            <div>
              <p className="text-xs text-[#5E6266]">
                Provider workspace · {provider.category}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#181A1B]">
                {provider.businessName}
              </h1>
              <p className="text-xs mt-0.5">
                {live ? (
                  <span className="font-semibold text-[#1B5E3F]">
                    Live in Postmasburg search
                  </span>
                ) : (
                  <span className="font-semibold text-[#B45309]">
                    Hidden from search —{' '}
                    {!completeness.isComplete
                      ? `Profile ${completeness.percent}% complete`
                      : provider.approvalStatus !== 'approved'
                      ? `Admin approval: ${provider.approvalStatus}`
                      : 'Subscription expired'}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {manageableProviders.length > 1 && (
              <select
                aria-label="Choose business"
                value={provider.id}
                onChange={(e) => onSelectProviderId(e.target.value)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] text-sm text-[#181A1B]"
              >
                {manageableProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.businessName} ({p.approvalStatus})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onStartNewProvider}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <UserPlus size={16} />
              <span>Add New Business</span>
            </button>
          </div>
        </div>

        {/* Business Performance & Traffic Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[#F0EEE8]">
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Listing traffic (views)</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {provider.profileViews}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Requests received</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {provider.requestsReceived}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Visitor conversion</span>
            <span className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
              {provider.profileViews > 0
                ? `${Math.min(100, Math.round((provider.requestsReceived / provider.profileViews) * 100))}%`
                : '—'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Verified rating</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {reviewCount === 0 ? 'New' : `${avgRating.toFixed(1)} ★`}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
            <span className="text-xs text-[#5E6266] block">Jobs completed</span>
            <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
              {completedCount}
            </span>
          </div>
        </div>

        {/* Listing Go-Live Checklist */}
        <div className="pt-3 border-t border-[#F0EEE8] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className={completeness.isComplete ? 'text-[#1B5E3F] font-medium' : 'text-[#B45309] font-medium'}>
            {completeness.isComplete ? '✓' : '○'} Profile {completeness.percent}% complete
          </span>
          <span className={provider.phoneVerified ? 'text-[#1B5E3F] font-medium' : 'text-[#B45309] font-medium'}>
            {provider.phoneVerified ? '✓' : '○'} Phone verified
          </span>
          <span className={provider.approvalStatus === 'approved' ? 'text-[#1B5E3F] font-medium' : 'text-[#B45309] font-medium'}>
            {provider.approvalStatus === 'approved' ? '✓ Approved by owner' : `○ Approval: ${provider.approvalStatus}`}
          </span>
          <span className={provider.subscriptionStatus === 'active' ? 'text-[#1B5E3F] font-medium' : 'text-[#B91C1C] font-medium'}>
            {provider.subscriptionStatus === 'active' ? '✓ Subscription active' : '○ Subscription required'}
          </span>
        </div>
      </section>

      {provider.subscriptionStatus === 'expired' && (
        <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#B91C1C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#181A1B]">
                Your listing is currently hidden because your R{monthlyPriceZar}/month subscription
                expired
              </p>
              <p className="text-xs text-[#5E6266] mt-0.5">
                Your profile details, photos, and {reviewCount} verified reviews are safely kept and
                will reappear once renewed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('subscription')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Renew Subscription
          </button>
        </div>
      )}

      {/* Segmented Navigation */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#EFECE6] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            tab === 'requests' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          <Inbox size={16} />
          <span>Incoming Requests ({incomingRequests.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            tab === 'reviews' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          <ShieldCheck size={16} />
          <span>My Reviews ({providerReviews.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            tab === 'profile' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          <Eye size={16} />
          <span>Profile Editor ({completeness.percent}%)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('subscription')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            tab === 'subscription' ? 'bg-white text-[#181A1B] shadow-xs' : 'text-[#5E6266]'
          }`}
        >
          <CreditCard size={16} />
          <span>Subscription ({provider.subscriptionStatus})</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm font-medium text-[#1B5E3F]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: INCOMING REQUESTS */}
      {tab === 'requests' && (
        <div className="space-y-6">
          {incomingRequests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center">
              <p className="font-display text-lg font-semibold text-[#181A1B]">
                No direct requests yet
              </p>
              <p className="text-sm text-[#5E6266] mt-1">
                When Postmasburg residents contact {provider.businessName}, their job requests appear
                here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {incomingRequests.map((req) => (
                <article
                  key={req.id}
                  className="bg-white rounded-2xl border border-[#E5E3DC] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-[#5E6266] tabular-nums">
                      {req.createdAt} · {req.customerArea} · Customer phone: {req.customerPhone}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#181A1B]">
                      {req.customerName} — {req.serviceNeeded}
                    </h3>
                    <p className="text-sm text-[#42464A]">{req.details}</p>
                    <p className="text-xs text-[#6B7075]">Preferred time: {req.preferredTime}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {req.status === 'sent' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRequestAction(req.id, 'accepted')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold cursor-pointer"
                        >
                          Accept job
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRequestAction(req.id, 'declined')}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:bg-[#FAF9F6] text-sm font-medium text-[#5E6266] cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {req.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRequestAction(req.id, 'provider_completed')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 size={16} />
                        <span>Mark job completed</span>
                      </button>
                    )}
                    {req.status === 'provider_completed' && (
                      <span className="text-xs font-semibold text-[#B45309]">
                        Waiting for customer to confirm completion
                      </span>
                    )}
                    {req.status === 'customer_confirmed' && (
                      <span className="text-xs font-semibold text-[#1B5E3F] inline-flex items-center gap-1">
                        <CheckCircle2 size={15} />
                        <span>Confirmed by customer</span>
                      </span>
                    )}
                    {req.status === 'declined' && (
                      <span className="text-xs font-medium text-[#B91C1C]">Declined</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#181A1B]">
              Local town requests ({matchingTownLeads.length})
            </h2>
            <p className="text-xs text-[#5E6266]">
              When a resident searches for something and no provider matched, matching categories
              get notified here.
            </p>
            {matchingTownLeads.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 text-sm text-[#5E6266]">
                No unmatched town requests in {provider.category} right now.
              </div>
            ) : (
              matchingTownLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-1"
                >
                  <p className="text-xs text-[#5E6266] tabular-nums">
                    {lead.createdAt} · {lead.customerName} ({lead.customerArea})
                  </p>
                  <p className="font-semibold text-sm text-[#181A1B]">
                    Looking for: “{lead.searchQuery}”
                  </p>
                  <p className="text-sm text-[#42464A]">{lead.details}</p>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* TAB 2: MY REVIEWS (PUBLIC REPLY ONLY) */}
      {tab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 md:p-6 space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-xs text-[#42464A]">
            <Lock size={16} className="text-[#1B5E3F] shrink-0 mt-0.5" />
            <span>
              To keep 8420 Pages trustworthy, providers cannot edit or delete verified customer
              reviews. You can post a polite public reply, or report genuine abuse to an admin.
            </span>
          </div>

          {providerReviews.length === 0 ? (
            <p className="text-sm text-[#5E6266] py-4">
              No verified reviews yet. Complete a requested job and ask your customer to confirm it!
            </p>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {providerReviews.map((rev) => (
                <div key={rev.id} className="py-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-[#181A1B]">{rev.customerName}</span>
                      <span className="text-xs font-medium text-[#1B5E3F]">Verified customer</span>
                      <span className="text-xs text-[#6B7075] tabular-nums">· {rev.createdAt}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={15}
                            className={
                              s <= rev.rating
                                ? 'fill-[#D97706] text-[#D97706]'
                                : 'text-[#D4D0C5]'
                            }
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setReportingId(reportingId === rev.id ? null : rev.id)}
                        className="min-h-[36px] px-2 text-xs text-[#6B7075] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flag size={13} />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#5E6266]">Job: {rev.serviceName}</p>
                  <p className="text-sm text-[#2D3134]">{rev.comment}</p>

                  {rev.providerReply ? (
                    <div className="ml-4 pl-3 border-l border-[#D4D0C5] text-sm">
                      <p className="text-xs font-semibold text-[#181A1B]">
                        Your public reply · {rev.providerRepliedAt}
                      </p>
                      <p className="text-[#42464A] mt-0.5">{rev.providerReply}</p>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[rev.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                        }
                        placeholder="Write a helpful public reply..."
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReplySubmit(rev.id)}
                        className="min-h-[42px] px-4 rounded-xl bg-[#181A1B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareReply size={15} />
                        <span>Post reply</span>
                      </button>
                    </div>
                  )}

                  {reportingId === rev.id && (
                    <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E3DC] flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Explain why an admin should inspect this review..."
                        className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!reportReason.trim()) return;
                          await onReportReview(rev.id, reportReason.trim(), provider.ownerName);
                          setReportingId(null);
                          setReportReason('');
                          setFeedback('Report sent to admin.');
                        }}
                        className="min-h-[40px] px-4 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Submit report
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STRICT PROFILE EDITOR WITH COMPLETENESS BAR */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveEditor} className="space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                  Profile completeness: <span className="tabular-nums">{completeness.percent}%</span>
                </h2>
                <p className="text-xs text-[#5E6266]">
                  All 11 items must be completed before your listing can appear in search.
                </p>
              </div>
              <span
                className={`text-sm font-semibold ${
                  completeness.isComplete ? 'text-[#1B5E3F]' : 'text-[#B45309]'
                }`}
              >
                {completeness.isComplete
                  ? 'Ready for listing'
                  : `${completeness.missingLabels.length} items missing`}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-[#EFECE6] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  completeness.isComplete ? 'bg-[#1B5E3F]' : 'bg-[#D97706]'
                }`}
                style={{ width: `${completeness.percent}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {completeness.items.map((item) => (
                <div
                  key={item.key}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg ${
                    item.done ? 'text-[#1B5E3F] bg-[#EEF5F0]' : 'text-[#78350F] bg-[#FEF9EC]'
                  }`}
                >
                  <Check size={14} className={item.done ? 'opacity-100' : 'opacity-25'} />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <h3 className="font-display font-semibold text-lg text-[#181A1B]">
              Business details &amp; contact
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Business or personal name</label>
                <input
                  type="text"
                  value={draft.businessName}
                  onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Owner / contact person</label>
                <input
                  type="text"
                  value={draft.ownerName}
                  onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email address</label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Service area</label>
                <input
                  type="text"
                  value={draft.serviceArea}
                  onChange={(e) => setDraft({ ...draft, serviceArea: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Working hours</label>
                <input
                  type="text"
                  value={draft.workingHours}
                  onChange={(e) => setDraft({ ...draft, workingHours: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Years of experience</label>
                <input
                  type="number"
                  min={0}
                  value={draft.yearsExperience}
                  onChange={(e) =>
                    setDraft({ ...draft, yearsExperience: Number(e.target.value) || 0 })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Qualifications or licences
                </label>
                <input
                  type="text"
                  value={draft.qualifications}
                  onChange={(e) => setDraft({ ...draft, qualifications: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Short description (at least 20 characters)
              </label>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>

            {/* Real SMS OTP Verification */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Cellphone:</span>
                  <input
                    type="tel"
                    value={draft.phone}
                    onChange={(e) =>
                      setDraft({ ...draft, phone: e.target.value, phoneVerified: false })
                    }
                    className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm font-mono"
                  />
                </div>
                <span
                  className={`text-xs font-semibold ${
                    draft.phoneVerified ? 'text-[#1B5E3F]' : 'text-[#B45309]'
                  }`}
                >
                  {draft.phoneVerified ? 'Phone verified' : 'Not verified yet'}
                </span>
              </div>

              {!draft.phoneVerified && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      const res = await fetch('/api/sms/send-otp', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ phone: draft.phone }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setErrorMsg(data.error || 'Could not send SMS.');
                        return;
                      }
                      setSmsSent(true);
                      setSmsDemoCode(data.demoCode || '');
                      setSmsNotice(data.message || 'Verification SMS sent.');
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Send Verification SMS ({integrationStatus.sms.activeSmsProvider.toUpperCase()})
                  </button>

                  {smsSent && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="w-full text-xs text-[#78350F]">
                        {smsNotice}{' '}
                        {smsDemoCode && (
                          <>
                            Demo code: <strong className="font-mono">{smsDemoCode}</strong>
                          </>
                        )}
                      </p>
                      <input
                        type="text"
                        value={smsCodeInput}
                        onChange={(e) => setSmsCodeInput(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await fetch('/api/sms/verify-otp', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ phone: draft.phone, code: smsCodeInput }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            setErrorMsg(data.error || 'Incorrect code.');
                            return;
                          }
                          const updatedPhone = data.normalizedPhone || draft.phone;
                          setDraft({ ...draft, phone: updatedPhone, phoneVerified: true });
                          await onSaveProfile(provider.id, {
                            phone: updatedPhone,
                            phoneVerified: true,
                          });
                          setFeedback('Phone number verified and saved to cloud!');
                        }}
                        className="min-h-[40px] px-4 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm SMS Code
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <h3 className="font-display font-semibold text-lg text-[#181A1B]">
              Services offered &amp; price ranges
            </h3>
            <div className="space-y-2">
              {draft.services.map((srv) => (
                <div
                  key={srv.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]"
                >
                  <div className="text-sm">
                    <span className="font-medium text-[#181A1B]">{srv.name}</span>
                    <span className="text-[#5E6266] ml-2 tabular-nums">({srv.priceRange})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        services: draft.services.filter((s) => s.id !== srv.id),
                      })
                    }
                    className="min-h-[36px] min-w-[36px] text-[#6B7075] hover:text-[#B91C1C] flex items-center justify-center cursor-pointer"
                    aria-label="Remove service"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newServiceName}
                onChange={(e) => setNewServiceName(e.target.value)}
                placeholder="Service name (e.g. Tap repair)"
                className="sm:col-span-6 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
              />
              <input
                type="text"
                value={newServicePrice}
                onChange={(e) => setNewServicePrice(e.target.value)}
                placeholder="Price range (e.g. R300 – R500)"
                className="sm:col-span-4 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newServiceName.trim() || !newServicePrice.trim()) return;
                  const item: ServiceItem = {
                    id: `srv-${Date.now()}`,
                    name: newServiceName.trim(),
                    priceRange: newServicePrice.trim(),
                  };
                  setDraft({ ...draft, services: [...draft.services, item] });
                  setNewServiceName('');
                  setNewServicePrice('');
                }}
                className="sm:col-span-2 min-h-[44px] px-3 rounded-xl border border-[#181A1B] text-sm font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus size={16} />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-lg text-[#181A1B]">
                  Profile photo &amp; past work ({draft.workPhotos.length} / 3 minimum)
                </h3>
                <p className="text-xs text-[#5E6266]">
                  Upload real photos from your phone or add a trade sample below.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                  <Upload size={16} />
                  <span>Change profile photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'profile')}
                    className="hidden"
                  />
                </label>
                <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] hover:border-[#1B5E3F] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                  <Upload size={16} />
                  <span>{draft.coverPhoto ? 'Change cover image' : 'Add cover image (optional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'cover')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {draft.coverPhoto && (
              <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#5E6266]">
                    Optional cover image preview (shown at top of your profile)
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, coverPhoto: '' })}
                    className="text-xs text-[#B91C1C] font-medium cursor-pointer"
                  >
                    Remove cover image
                  </button>
                </div>
                <img
                  src={draft.coverPhoto}
                  alt="Business cover preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover rounded-lg border border-black/8"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {draft.workPhotos.map((wp) => (
                <div key={wp.id} className="space-y-1.5 relative group">
                  <WorkPhotoTile url={wp.url} caption={wp.caption} />
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-[#5E6266] leading-snug">{wp.caption}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          workPhotos: draft.workPhotos.filter((x) => x.id !== wp.id),
                        })
                      }
                      className="text-xs text-[#B91C1C] shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <select
                value={newPhotoUrl}
                onChange={(e) => setNewPhotoUrl(e.target.value)}
                className="sm:col-span-4 min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              >
                {SAMPLE_WORK_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newPhotoCaption}
                onChange={(e) => setNewPhotoCaption(e.target.value)}
                placeholder="Caption (e.g. New sink tap in Postdene)"
                className="sm:col-span-4 min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const wp: PortfolioPhoto = {
                    id: `wp-${Date.now()}`,
                    url: newPhotoUrl,
                    caption: newPhotoCaption.trim() || 'Completed job in Postmasburg',
                  };
                  setDraft({ ...draft, workPhotos: [...draft.workPhotos, wp] });
                  setNewPhotoCaption('');
                }}
                className="sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
              >
                Add sample
              </button>
              <label className="sm:col-span-2 min-h-[44px] px-3 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Upload size={14} />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'work')}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-base cursor-pointer"
          >
            {busy ? 'Saving to cloud...' : 'Save profile changes'}
          </button>
        </form>
      )}

      {/* TAB 4: SUBSCRIPTION (PAYFAST / YOCO / SANDBOX DEMO) */}
      {tab === 'subscription' && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 space-y-5 max-w-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#5E6266]">
                Monthly directory listing · South African ZAR billing
              </p>
              <h2 className="font-display text-2xl font-bold text-[#181A1B] mt-0.5">
                R{monthlyPriceZar} / month
              </h2>
            </div>
            <span
              className={`text-sm font-semibold ${
                provider.subscriptionStatus === 'active' ? 'text-[#1B5E3F]' : 'text-[#B91C1C]'
              }`}
            >
              {provider.subscriptionStatus === 'active' ? 'Active' : 'Expired'}
            </span>
          </div>

          <p className="text-sm text-[#42464A] leading-relaxed">
            Your monthly subscription keeps {provider.businessName} visible in Postmasburg AI search
            and category listings. If your subscription lapses, your listing is hidden from search
            while your profile details, past work photos, and verified reviews are kept safe.
          </p>

          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm space-y-1">
            <p>
              <span className="text-[#5E6266]">Current period ends:</span>{' '}
              <strong className="tabular-nums">{provider.subscriptionEndsAt}</strong>
            </p>
            <p className="text-xs text-[#6B7075]">
              Active payment gateway:{' '}
              <strong>
                {integrationStatus.payments.activeGateway === 'demo'
                  ? 'Sandbox Demo (add PayFast or Yoco keys in Secrets to accept real ZAR cards)'
                  : integrationStatus.payments.activeGateway.toUpperCase()}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg('');
                try {
                  await onActivateCheckout(provider, 'auto');
                  setFeedback('Subscription activated!');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
                } finally {
                  setBusy(false);
                }
              }}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm cursor-pointer"
            >
              {provider.subscriptionStatus === 'expired'
                ? `Pay R${monthlyPriceZar} & Renew Now`
                : `Pay / Extend 1 Month (R${monthlyPriceZar})`}
            </button>

            {provider.subscriptionStatus === 'active' && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onExpireSubscription(provider.id);
                  setFeedback(
                    'Subscription marked expired: listing is now hidden from search, while reviews are kept.'
                  );
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#D4D0C5] hover:border-[#B91C1C] text-[#B91C1C] font-medium text-sm cursor-pointer"
              >
                Simulate Subscription Lapse
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
