import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  CustomerAccount,
  PortfolioPhoto,
  ProviderProfile,
  Review,
  ServiceRequest,
} from '../types';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { evaluateContactChannels } from '../utils/contactAvailability';
import { WhatWeDoShowcase } from './WhatWeDoShowcase';
import {
  formatServicePriceDisplay,
  inferPhotoSubCategory,
  inferServiceSubCategory,
} from '../utils/categoryExperiences';

type ProfileTab =
  | 'what_we_do'
  | 'book'
  | 'contact'
  | 'qualifications'
  | 'photos'
  | 'reviews'
  | 'history';

interface ProviderProfilePageProps {
  provider: ProviderProfile;
  reviews: Review[];
  requests: ServiceRequest[];
  customer: CustomerAccount;
  onBack: () => void;
  onContactInApp: (provider: ProviderProfile, initialDraftMessage?: string) => void | Promise<void>;
  onSendRequest: (payload: {
    providerId: string;
    serviceNeeded: string;
    details: string;
    preferredTime: string;
    customerArea: string;
  }) => Promise<void>;
  onReportReview: (reviewId: string, reason: string) => Promise<void>;
  onFlagProvider: (provider: ProviderProfile) => void;
}

export const ProviderProfilePage: React.FC<ProviderProfilePageProps> = ({
  provider,
  reviews,
  requests,
  customer,
  onBack,
  onContactInApp,
  onSendRequest,
  onReportReview,
  onFlagProvider,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('what_we_do');
  const [selectedPhotoCategory, setSelectedPhotoCategory] = useState<string>('ALL');
  const [coverFailed, setCoverFailed] = useState(false);
  const [headerNotice, setHeaderNotice] = useState<string | null>(null);

  const contactTarget = {
    displayName: provider.businessName,
    phone: provider.phone,
    email: provider.email,
    websiteUrl: provider.websiteUrl,
    workingHours: provider.workingHours,
    contactStartTime: provider.contactStartTime,
    contactEndTime: provider.contactEndTime,
    allowInAppChat: provider.allowInAppChat,
    allowCall: provider.allowCall,
    allowWhatsApp: provider.allowWhatsApp,
    allowEmail: provider.allowEmail,
    contextLabel: provider.businessName,
  };
  const contactEval = evaluateContactChannels(contactTarget, new Date());

  const visibleReviews = reviews.filter((r) => r.providerId === provider.id && !r.hiddenByAdmin);
  const avgRating =
    visibleReviews.length > 0
      ? (visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length).toFixed(1)
      : null;

  const providerRequests = requests.filter((r) => r.providerId === provider.id);
  const confirmedJobsFromRequests = providerRequests.filter(
    (r) => r.status === 'provider_completed' || r.status === 'customer_confirmed'
  ).length;
  const completedJobsCount = Math.max(visibleReviews.length, confirmedJobsFromRequests);

  const [selectedService, setSelectedService] = useState(
    provider.services[0]?.name || 'General enquiry'
  );
  const [details, setDetails] = useState('');
  const [preferredTime, setPreferredTime] = useState('This week, morning or afternoon');
  const [area, setArea] = useState(customer.area || 'Postmasburg Town Centre');
  const [submitting, setSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [lightboxPhoto, setLightboxPhoto] = useState<PortfolioPhoto | null>(null);

  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportMessage, setReportMessage] = useState('');

  useEffect(() => {
    setActiveTab('what_we_do');
    setSelectedPhotoCategory('ALL');
    setCoverFailed(false);
    setHeaderNotice(null);
    setSelectedService(provider.services[0]?.name || 'General enquiry');
    setDetails('');
    setSentSuccess(false);
    setErrorMsg('');
    setLightboxPhoto(null);
  }, [provider.id, provider.services]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onSendRequest({
        providerId: provider.id,
        serviceNeeded: selectedService,
        details: details.trim() || `Booking request for ${selectedService}`,
        preferredTime,
        customerArea: area,
      });
      setSentSuccess(true);
      setDetails('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send your booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (reviewId: string) => {
    if (reportReason.trim().length < 3) return;
    await onReportReview(reviewId, reportReason.trim());
    setReportingReviewId(null);
    setReportReason('');
    setReportMessage('Thank you. Our website owner will review this report.');
  };

  const tabs: Array<{ id: ProfileTab; label: string; icon: React.ReactNode }> = [
    {
      id: 'what_we_do',
      label: `What We Do (${provider.services.length})`,
      icon: <Layers size={18} />,
    },
    { id: 'book', label: 'Book', icon: <CalendarCheck2 size={18} /> },
    { id: 'contact', label: 'Contact', icon: <Phone size={18} /> },
    { id: 'qualifications', label: 'Qualifications', icon: <Award size={18} /> },
    {
      id: 'photos',
      label: `Photos (${provider.workPhotos.length})`,
      icon: <ImageIcon size={18} />,
    },
    {
      id: 'reviews',
      label: `Reviews (${visibleReviews.length})`,
      icon: <Star size={18} />,
    },
    { id: 'history', label: 'History', icon: <History size={18} /> },
  ];

  const categorizedPhotos = provider.workPhotos.map((photo) => ({
    ...photo,
    resolvedCategory: inferPhotoSubCategory(photo, provider.category),
  }));

  const photoCategories = Array.from(
    new Set(categorizedPhotos.map((p) => p.resolvedCategory))
  );

  const visiblePhotos =
    selectedPhotoCategory === 'ALL'
      ? categorizedPhotos
      : categorizedPhotos.filter((p) => p.resolvedCategory === selectedPhotoCategory);

  const hasCoverImage = Boolean(provider.coverPhoto) && !coverFailed;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Simple Top Back Button & Trust Report Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[46px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-base font-medium text-[#181A1B] inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>Back to businesses</span>
        </button>

        <button
          type="button"
          onClick={() => onFlagProvider(provider)}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5E3DC] bg-white hover:border-[#FECACA] hover:text-[#B91C1C] text-xs font-semibold text-[#5E6266] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Flag size={14} />
          <span>Report / Flag Business</span>
        </button>
      </div>

      {/* FACEBOOK-STYLE PROFILE HEADER CARD */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden">
        {/* Optional Cover Image Banner */}
        {hasCoverImage ? (
          <div className="h-44 sm:h-56 md:h-64 w-full bg-[#EFECE6] relative overflow-hidden">
            <img
              src={provider.coverPhoto}
              alt={`${provider.businessName} cover`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="h-28 sm:h-36 w-full bg-gradient-to-r from-[#14281D] via-[#1B5E3F] to-[#236B48] flex items-end justify-end px-6 py-4">
            <span className="text-xs font-medium text-white/75">
              Postmasburg · 8420 Local Business
            </span>
          </div>
        )}

        {/* Business Name, Photo & Primary Buttons */}
        <div className="px-5 sm:px-8 pb-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="-mt-12 sm:-mt-14 w-fit rounded-2xl bg-white p-1.5 shadow-sm border border-[#E5E3DC] relative z-10">
                <ProviderAvatar
                  src={provider.profilePhoto}
                  name={provider.businessName}
                  sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#181A1B] leading-tight">
                  {provider.businessName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#42464A]">
                  <span className="font-semibold text-[#1B5E3F]">{provider.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{provider.ownerName}</span>
                  <span aria-hidden="true">·</span>
                  {avgRating ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#181A1B] tabular-nums">
                      <Star size={15} className="fill-[#D97706] text-[#D97706]" />
                      {avgRating} ({visibleReviews.length}{' '}
                      {visibleReviews.length === 1 ? 'review' : 'reviews'})
                    </span>
                  ) : (
                    <span className="font-semibold text-[#1B5E3F]">New on 8420 Pages</span>
                  )}
                  {provider.phoneVerified && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-[#1B5E3F] font-medium">
                        <ShieldCheck size={15} />
                        Verified local business
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Easy Direct Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setHeaderNotice(null);
                  setActiveTab('book');
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck2 size={18} />
                <span>Book Now</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fresh = evaluateContactChannels(contactTarget, new Date());
                  if (!fresh.inApp.available) {
                    setHeaderNotice(fresh.inApp.reason || 'Messaging not available.');
                    return;
                  }
                  setHeaderNotice(null);
                  await onContactInApp(provider);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare size={17} />
                <span>Message in App</span>
              </button>
              {contactEval.call.availableNow && contactEval.call.href ? (
                <a
                  href={contactEval.call.href}
                  onClick={(e) => {
                    const fresh = evaluateContactChannels(contactTarget, new Date());
                    if (!fresh.call.availableNow) {
                      e.preventDefault();
                      setHeaderNotice(fresh.call.reason || 'User is not available.');
                    } else {
                      setHeaderNotice(null);
                    }
                  }}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-[#181A1B] text-base font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Phone size={17} className="text-[#1B5E3F]" />
                  <span>Call {provider.phone}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const fresh = evaluateContactChannels(contactTarget, new Date());
                    setHeaderNotice(fresh.call.reason || 'User is not available.');
                  }}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] text-[#5E6266] text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Phone size={17} />
                  <span>Call</span>
                </button>
              )}
            </div>
          </div>

          {headerNotice && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] text-sm text-[#78350F] flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#181A1B]">{headerNotice}</span>
              <button
                type="button"
                onClick={() => {
                  setHeaderNotice(null);
                  setActiveTab('contact');
                }}
                className="text-xs font-semibold text-[#1B5E3F] underline cursor-pointer"
              >
                See all contact options →
              </button>
            </div>
          )}
        </div>

        {/* FACEBOOK-STYLE SECTION TABS UNDERNEATH THE NAME */}
        <nav
          aria-label="Business profile sections"
          className="border-t border-[#ECEAE3] px-3 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto bg-[#FAF9F6]/60"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[52px] px-4 py-3 text-sm sm:text-base font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 border-b-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#1B5E3F] text-[#1B5E3F] bg-white'
                    : 'border-transparent text-[#5E6266] hover:text-[#181A1B]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </section>

      {/* ACTIVE TAB CONTENT — ONE CLEAR, FOCUSED SECTION AT A TIME */}

      {/* 0. WHAT WE DO TAB (CATEGORY-TAILORED STOREFRONT & QUOTE CALCULATOR) */}
      {activeTab === 'what_we_do' && (
        <WhatWeDoShowcase
          provider={provider}
          allowInAppChat={provider.allowInAppChat !== false}
          onBookWithQuote={(serviceNeeded, quoteSummaryDetails) => {
            setSelectedService(serviceNeeded);
            setDetails(quoteSummaryDetails);
            setSentSuccess(false);
            setActiveTab('book');
          }}
          onAskInAppWithQuote={async (quoteMessage) => {
            const fresh = evaluateContactChannels(contactTarget, new Date());
            if (!fresh.inApp.available) {
              setHeaderNotice(fresh.inApp.reason || 'Messaging not available.');
              return;
            }
            setHeaderNotice(null);
            await onContactInApp(provider, quoteMessage);
          }}
        />
      )}

      {/* 1. BOOK TAB */}
      {activeTab === 'book' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 border-b border-[#F0EEE8] pb-5">
            <h2 className="font-display text-2xl font-bold text-[#181A1B]">
              Book {provider.businessName}
            </h2>
            <p className="text-base text-[#42464A] leading-relaxed">
              Free for customers. Tap what you need help with below, fill in your area, and send
              your request.
            </p>
          </div>

          {sentSuccess ? (
            <div className="p-6 rounded-2xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={24} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h3 className="font-display text-xl font-bold text-[#181A1B]">
                    Your booking request has been sent!
                  </h3>
                  <p className="text-base text-[#2D3134] leading-relaxed">
                    {provider.businessName} will receive your request right away. You can check
                    updates anytime under <strong>My Bookings</strong> at the top of the page, or{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('contact')}
                      className="font-semibold text-[#1B5E3F] underline cursor-pointer"
                    >
                      view all contact options
                    </button>
                    .
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSentSuccess(false)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#1B5E3F] bg-white text-[#1B5E3F] text-base font-semibold cursor-pointer"
              >
                Send another booking request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1: Big easy service buttons */}
              <div className="space-y-3">
                <label className="block text-base font-semibold text-[#181A1B]">
                  1. Tap the service you need
                </label>
                <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-xl overflow-hidden">
                  {provider.services.map((srv) => {
                    const isSelected = selectedService === srv.name;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedService(srv.name)}
                        className={`w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                            : 'bg-white hover:bg-[#FAF9F6] text-[#181A1B]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                : 'border-[#C9C5B9] bg-white'
                            }`}
                          >
                            {isSelected && <Check size={14} />}
                          </span>
                          <div className="min-w-0">
                            <span className="text-base font-medium block">{srv.name}</span>
                            <span className="text-xs text-[#5E6266]">
                              {inferServiceSubCategory(srv, provider.category)}
                            </span>
                          </div>
                        </div>
                        <span className="text-base font-semibold tabular-nums whitespace-nowrap shrink-0">
                          {formatServicePriceDisplay(srv)}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setSelectedService('Custom job / quote')}
                    className={`w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      selectedService === 'Custom job / quote'
                        ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                        : 'bg-white hover:bg-[#FAF9F6] text-[#181A1B]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          selectedService === 'Custom job / quote'
                            ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                            : 'border-[#C9C5B9] bg-white'
                        }`}
                      >
                        {selectedService === 'Custom job / quote' && <Check size={14} />}
                      </span>
                      <span className="text-base font-medium">
                        Something else — ask for a quote
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Step 2: Simple plain-English form fields */}
              <div className="space-y-4">
                <div>
                  <label className="block text-base font-semibold text-[#181A1B] mb-1.5">
                    2. Tell {provider.ownerName} briefly what you need done
                  </label>
                  <textarea
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Write in your own words, e.g. My kitchen tap is leaking and won't close properly..."
                    className="w-full px-4 py-3 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B] placeholder:text-[#7A7E82]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-base font-semibold text-[#181A1B] mb-1.5">
                      3. Best day &amp; time for you
                    </label>
                    <input
                      type="text"
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B]"
                    />
                  </div>
                  <div>
                    <label className="block text-base font-semibold text-[#181A1B] mb-1.5">
                      4. Your area in Postmasburg
                    </label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-base text-[#181A1B]"
                    />
                  </div>
                </div>
              </div>

              {errorMsg && (
                <p className="text-base text-[#B91C1C] bg-[#FEF2F2] px-4 py-3 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[54px] px-8 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white font-semibold text-lg transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Sending your booking...'
                    : customer.uid === 'guest'
                    ? 'Sign in with Google & Send Booking'
                    : `Send Booking Request`}
                </button>
                <p className="text-sm text-[#5E6266]">
                  Want to message or check contact hours first?{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('contact')}
                    className="font-semibold text-[#1B5E3F] underline cursor-pointer"
                  >
                    Open Contact Options
                  </button>
                </p>
              </div>
              <p className="text-xs text-[#6B7075]">
                8420 Pages is a local directory only and is not responsible for quotes, workmanship,
                payments, or agreements between customers and advertisers.
              </p>
            </form>
          )}
        </section>
      )}

      {/* 2. CONTACT TAB */}
      {activeTab === 'contact' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE8] pb-5">
            <h2 className="font-display text-2xl font-bold text-[#181A1B]">
              Contact Options &amp; Available Hours
            </h2>
            <p className="text-base text-[#42464A]">
              How to reach {provider.ownerName} at {provider.businessName}. Call &amp; WhatsApp
              follow their listed contact hours; you can message through the app anytime it is enabled.
            </p>
          </div>

          <ContactOptionsPanel
            target={contactTarget}
            onContactInApp={() => onContactInApp(provider)}
          />

          <div className="divide-y divide-[#F0EEE8] pt-2 border-t border-[#F0EEE8]">
            <div className="py-4 flex items-start gap-3">
              <Phone size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
              <div>
                <p className="text-sm text-[#5E6266]">Cellphone / WhatsApp number</p>
                <p className="text-xl font-mono font-bold text-[#181A1B] mt-0.5">
                  {provider.allowCall === false && provider.allowWhatsApp === false
                    ? 'Hidden by provider (use in-app chat or email)'
                    : provider.phone || 'Not provided'}
                </p>
              </div>
            </div>

            <div className="py-4 flex items-start gap-3">
              <Mail size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
              <div>
                <p className="text-sm text-[#5E6266]">Email address</p>
                <p className="text-lg font-medium text-[#181A1B] mt-0.5 break-all">
                  {provider.allowEmail === false
                    ? 'Email contact disabled by provider'
                    : provider.email || 'Not provided'}
                </p>
              </div>
            </div>

            <div className="py-4 flex items-start gap-3">
              <Clock size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
              <div>
                <p className="text-sm text-[#5E6266]">Working &amp; contact hours</p>
                <p className="text-lg font-medium text-[#181A1B] mt-0.5">
                  {provider.workingHours}
                </p>
                {provider.contactStartTime && provider.contactEndTime && (
                  <p className="text-sm text-[#1B5E3F] font-medium mt-0.5">
                    Call / WhatsApp hours: {provider.contactStartTime} – {provider.contactEndTime}
                  </p>
                )}
              </div>
            </div>

            {contactEval.website.available && contactEval.website.href && (
              <div className="py-4 flex items-start gap-3">
                <Globe size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
                <div>
                  <p className="text-sm text-[#5E6266]">Business website</p>
                  <a
                    href={contactEval.website.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-lg font-medium text-[#1B5E3F] underline mt-0.5 inline-block break-all"
                  >
                    {contactEval.website.href}
                  </a>
                </div>
              </div>
            )}

            <div className="py-4 flex items-start gap-3">
              <MapPin size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
              <div>
                <p className="text-sm text-[#5E6266]">Areas covered</p>
                <p className="text-lg font-medium text-[#181A1B] mt-0.5">
                  {provider.serviceArea}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-base font-semibold cursor-pointer"
            >
              Or send an online booking request
            </button>
          </div>
        </section>
      )}

      {/* 3. QUALIFICATIONS TAB */}
      {activeTab === 'qualifications' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE8] pb-5">
            <h2 className="font-display text-2xl font-bold text-[#181A1B]">
              Qualifications, Licences &amp; Trust Checks
            </h2>
            <p className="text-base text-[#42464A]">
              Training, certificates, and safety checks for {provider.businessName}.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] flex items-start gap-3.5">
            <Award size={24} className="text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#78350F]">
                Qualifications &amp; Licences
              </p>
              <p className="text-lg font-semibold text-[#181A1B] mt-1 leading-snug">
                {provider.qualifications}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-sm text-[#5E6266]">Experience in {provider.category}</p>
              <p className="font-display text-2xl font-bold text-[#181A1B] mt-1 tabular-nums">
                {provider.yearsExperience} years
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-sm text-[#5E6266]">Person in charge</p>
              <p className="font-display text-2xl font-bold text-[#181A1B] mt-1">
                {provider.ownerName}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="text-base font-semibold text-[#181A1B]">
              8420 Pages checks passed
            </h3>
            <ul className="space-y-2.5 text-base text-[#2D3134]">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0" />
                <span>
                  {provider.phoneVerified
                    ? 'Cellphone number checked and verified'
                    : 'Cellphone listed on file'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0" />
                <span>Approved by the 8420 Pages website owner</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0" />
                <span>
                  Provided {provider.workPhotos.length} photos of their own completed work
                </span>
              </li>
            </ul>
          </div>
        </section>
      )}

      {/* 4. PHOTOS TAB (CATEGORIZED BY WORK / ITEM CATEGORY) */}
      {activeTab === 'photos' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F0EEE8] pb-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                Photos &amp; Work Gallery ({provider.workPhotos.length})
              </h2>
              <p className="text-base text-[#42464A]">
                Pick a category below to filter photos (e.g. only Cakes or Cupcakes), or tap any
                picture to inspect it larger.
              </p>
            </div>

            {photoCategories.length > 1 && (
              <div className="w-full sm:w-64 shrink-0">
                <label htmlFor="photo-cat-select" className="block text-xs font-semibold text-[#5E6266] mb-1">
                  Photo category
                </label>
                <select
                  id="photo-cat-select"
                  value={selectedPhotoCategory}
                  onChange={(e) => setSelectedPhotoCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm font-semibold text-[#181A1B]"
                >
                  <option value="ALL">All photos ({categorizedPhotos.length})</option>
                  {photoCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat} ({categorizedPhotos.filter((p) => p.resolvedCategory === cat).length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {photoCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedPhotoCategory('ALL')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  selectedPhotoCategory === 'ALL'
                    ? 'bg-[#181A1B] text-white border-[#181A1B]'
                    : 'bg-white text-[#42464A] border-[#D4D0C5] hover:border-[#181A1B]'
                }`}
              >
                All ({categorizedPhotos.length})
              </button>
              {photoCategories.map((cat) => {
                const count = categorizedPhotos.filter((p) => p.resolvedCategory === cat).length;
                const active = selectedPhotoCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedPhotoCategory(cat)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                        : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {visiblePhotos.length === 0 ? (
            <p className="text-base text-[#5E6266] py-6">
              No photos found in this category yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {visiblePhotos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="text-left space-y-2 group cursor-pointer"
                >
                  <div className="transition-transform duration-150 group-hover:scale-[1.01]">
                    <WorkPhotoTile url={photo.url} caption={photo.caption} />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#1B5E3F]">
                      {photo.resolvedCategory}
                    </p>
                    <p className="text-sm font-medium text-[#2D3134] leading-snug">
                      {photo.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. REVIEWS TAB */}
      {activeTab === 'reviews' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                Verified Customer Reviews ({visibleReviews.length})
              </h2>
              <p className="text-base text-[#42464A]">
                Only customers who booked and finished a real job through 8420 Pages can leave a
                review.
              </p>
            </div>
            {avgRating && (
              <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-center shrink-0">
                <p className="font-display text-2xl font-bold text-[#181A1B] tabular-nums inline-flex items-center gap-1.5">
                  <Star size={20} className="fill-[#D97706] text-[#D97706]" />
                  <span>{avgRating} / 5</span>
                </p>
              </div>
            )}
          </div>

          {reportMessage && (
            <p className="text-sm font-medium text-[#1B5E3F] bg-[#EEF5F0] px-4 py-3 rounded-xl">
              {reportMessage}
            </p>
          )}

          {visibleReviews.length === 0 ? (
            <div className="py-6 space-y-3">
              <p className="text-base text-[#42464A]">
                {provider.businessName} is newly listed and does not have any completed job reviews
                yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('book')}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] text-white text-base font-semibold cursor-pointer"
              >
                Book their first job on 8420 Pages
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {visibleReviews.map((review) => (
                <div key={review.id} className="py-5 first:pt-1 last:pb-0 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base">
                      <span className="font-semibold text-[#181A1B]">{review.customerName}</span>
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-[#1B5E3F]">
                        <ShieldCheck size={15} />
                        Verified customer
                      </span>
                      <span aria-hidden="true" className="text-[#A3A7AC]">
                        ·
                      </span>
                      <span className="text-sm text-[#5E6266] tabular-nums">
                        {review.createdAt}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div
                        className="inline-flex items-center gap-0.5"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={17}
                            className={
                              star <= review.rating
                                ? 'fill-[#D97706] text-[#D97706]'
                                : 'text-[#D4D0C5]'
                            }
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setReportingReviewId(
                            reportingReviewId === review.id ? null : review.id
                          )
                        }
                        className="min-h-[40px] px-2.5 text-sm text-[#6B7075] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flag size={14} />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-[#5E6266]">Job done: {review.serviceName}</p>
                  <p className="text-base text-[#181A1B] leading-relaxed">{review.comment}</p>

                  {review.providerReply && (
                    <div className="mt-3 p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm space-y-1">
                      <p className="font-semibold text-[#181A1B]">
                        Reply from {provider.businessName} · {review.providerRepliedAt}
                      </p>
                      <p className="text-[#42464A] text-base">{review.providerReply}</p>
                    </div>
                  )}

                  {reportingReviewId === review.id && (
                    <div className="mt-3 p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E3DC] flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Why are you reporting this review?"
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-base"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReportSubmit(review.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-[#B91C1C] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Send report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReportingReviewId(null);
                            setReportReason('');
                          }}
                          className="min-h-[44px] px-4 rounded-xl border border-[#D4D0C5] bg-white text-sm cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6. HISTORY TAB */}
      {activeTab === 'history' && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE8] pb-5">
            <h2 className="font-display text-2xl font-bold text-[#181A1B]">
              About &amp; Business History
            </h2>
            <p className="text-base text-[#42464A]">
              Background and track record for {provider.businessName}.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#5E6266]">About this business</h3>
            <p className="text-lg text-[#181A1B] leading-relaxed">{provider.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-sm text-[#5E6266]">Joined 8420 Pages</p>
              <p className="font-display text-2xl font-bold text-[#181A1B] mt-1 tabular-nums">
                {provider.joinedAt || '2026'}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-sm text-[#5E6266]">Jobs completed / reviewed</p>
              <p className="font-display text-2xl font-bold text-[#181A1B] mt-1 tabular-nums">
                {completedJobsCount}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3]">
              <p className="text-sm text-[#5E6266]">Customer enquiries</p>
              <p className="font-display text-2xl font-bold text-[#181A1B] mt-1 tabular-nums">
                {provider.requestsReceived}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#F0EEE8]">
            <h3 className="text-base font-semibold text-[#181A1B]">Timeline on 8420 Pages</h3>
            <div className="space-y-3 text-base text-[#2D3134]">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0 mt-1" />
                <p>
                  <strong>{provider.joinedAt || '2026'}</strong> — Listed in{' '}
                  <strong>{provider.category}</strong> for {provider.serviceArea}.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0 mt-1" />
                <p>
                  <strong>{provider.yearsExperience} years</strong> of hands-on experience in this
                  trade ({provider.qualifications}).
                </p>
              </div>
              {visibleReviews.length > 0 && (
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0 mt-1" />
                  <p>
                    Latest verified customer review received on{' '}
                    <strong className="tabular-nums">{visibleReviews[0].createdAt}</strong> from{' '}
                    {visibleReviews[0].customerName}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Lightbox for inspecting work photos */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E3DC] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1B5E3F]">
                  {inferPhotoSubCategory(lightboxPhoto, provider.category)}
                </p>
                <p className="text-base font-medium text-[#181A1B] truncate">
                  {lightboxPhoto.caption}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#E5E3DC] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                aria-label="Close photo"
              >
                <X size={18} />
                <span>Close</span>
              </button>
            </div>
            <div className="p-4 bg-[#F9F9F7]">
              <WorkPhotoTile url={lightboxPhoto.url} caption={lightboxPhoto.caption} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
