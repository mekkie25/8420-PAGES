import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookmarkCheck,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Globe,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  AttachmentDoc,
  CustomerAccount,
  PortfolioPhoto,
  ProfileSectionConfig,
  ProfileSectionKind,
  ProviderProfile,
  Review,
  ServiceRequest,
} from '../types';
import { ProviderAvatar, WorkPhotoTile } from './PortfolioVisual';
import { ContactOptionsPanel } from './ContactOptionsPanel';
import { evaluateContactChannels } from '../utils/contactAvailability';
import { WhatWeDoShowcase } from './WhatWeDoShowcase';
import { AttachmentViewerModal } from './AttachmentViewerModal';
import { SafetyNoticeBanner } from './SafetyNoticeBanner';
import {
  formatServicePriceDisplay,
  inferPhotoSubCategory,
  inferServiceSubCategory,
} from '../utils/categoryExperiences';
import { HumanCheckBox } from './HumanCheckBox';
import {
  getVisiblePublicSections,
  parseLegacyQualifications,
  sectionHasNonEmptyEntries,
} from '../utils/profileSections';
import {
  getActiveSpecialOccasionForDate,
  getPublicHolidayPolicyLabel,
  getSouthAfricanPublicHolidayName,
  getUpcomingSpecialOccasions,
  SPECIAL_OCCASION_REASON_LABELS,
} from '../utils/workingSchedule';

interface ProviderProfilePageProps {
  provider: ProviderProfile;
  reviews: Review[];
  requests: ServiceRequest[];
  customer: CustomerAccount;
  isPreview?: boolean;
  initialSectionKind?: ProfileSectionKind;
  isSaved?: boolean;
  savedNumberAlready?: boolean;
  onToggleSave?: (provider: ProviderProfile) => void;
  onSaveNumber?: (provider: ProviderProfile) => void;
  onLoadExtraPriceFiles?: (providerId: string) => Promise<AttachmentDoc[]>;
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

function getPublicSectionIcon(
  kind: ProfileSectionKind,
  section?: ProfileSectionConfig
) {
  switch (kind) {
    case 'services':
      return <Layers size={18} />;
    case 'products':
      return <Package size={18} />;
    case 'prices':
      return <Receipt size={18} />;
    case 'contact':
      return <Phone size={18} />;
    case 'reviews':
      return <Star size={18} />;
    case 'qualifications':
      return <Award size={18} />;
    case 'portfolio':
      return <ImageIcon size={18} />;
    case 'hours':
      return <Clock size={18} />;
    case 'custom':
    default:
      if (section?.title.toLowerCase().includes('delivery')) {
        return <MapPin size={18} />;
      }
      return <Sparkles size={18} />;
  }
}

export const ProviderProfilePage: React.FC<ProviderProfilePageProps> = ({
  provider,
  reviews,
  requests: _requests,
  customer,
  isPreview = false,
  initialSectionKind,
  isSaved = false,
  savedNumberAlready = false,
  onToggleSave,
  onSaveNumber,
  onLoadExtraPriceFiles,
  onBack,
  onContactInApp,
  onSendRequest,
  onReportReview,
  onFlagProvider,
}) => {
  const [extraPriceFiles, setExtraPriceFiles] = useState<AttachmentDoc[]>([]);

  useEffect(() => {
    let cancelled = false;
    setExtraPriceFiles([]);
    if (isPreview || !provider.hasExtraPriceFiles || !onLoadExtraPriceFiles) {
      return;
    }
    onLoadExtraPriceFiles(provider.id)
      .then((docs) => {
        if (!cancelled && Array.isArray(docs)) {
          setExtraPriceFiles(docs);
        }
      })
      .catch(() => {
        // Non-fatal fallback to inline attachments
      });
    return () => {
      cancelled = true;
    };
  }, [provider.id, provider.hasExtraPriceFiles, isPreview, onLoadExtraPriceFiles]);

  const mergedPriceAttachments = (() => {
    const map = new Map<string, AttachmentDoc>();
    for (const doc of provider.priceListAttachments || []) {
      map.set(doc.id, doc);
    }
    for (const doc of extraPriceFiles) {
      if (!map.has(doc.id)) {
        map.set(doc.id, doc);
      }
    }
    return Array.from(map.values());
  })();

  const effectiveProvider: ProviderProfile =
    mergedPriceAttachments.length !== (provider.priceListAttachments?.length ?? 0)
      ? { ...provider, priceListAttachments: mergedPriceAttachments }
      : provider;

  const visibleReviews = reviews.filter(
    (r) => r.providerId === provider.id && !r.hiddenByAdmin
  );
  const visibleSections = getVisiblePublicSections(effectiveProvider, visibleReviews);

  const [activeSectionId, setActiveSectionId] = useState<string>(() => {
    if (initialSectionKind) {
      const target = visibleSections.find((s) => s.kind === initialSectionKind);
      if (target) return target.id;
    }
    return visibleSections[0]?.id || '';
  });

  useEffect(() => {
    if (initialSectionKind) {
      const target = visibleSections.find((s) => s.kind === initialSectionKind);
      if (target) {
        setActiveSectionId(target.id);
        return;
      }
    }
    if (!visibleSections.some((s) => s.id === activeSectionId)) {
      setActiveSectionId(visibleSections[0]?.id || '');
    }
  }, [provider.id, initialSectionKind]);
  const [selectedPhotoCategory, setSelectedPhotoCategory] = useState<string>('ALL');
  const [coverFailed, setCoverFailed] = useState(false);
  const [headerNotice, setHeaderNotice] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);

  const contactTarget = {
    displayName: provider.businessName,
    phone: provider.phone,
    email: provider.email,
    websiteUrl: provider.websiteUrl,
    customLinks: provider.customLinks,
    workingHours: provider.workingHours,
    workingSchedule: provider.workingSchedule,
    specialOccasions: provider.specialOccasions,
    publicHolidayPolicy: provider.publicHolidayPolicy,
    contactStartTime: provider.contactStartTime,
    contactEndTime: provider.contactEndTime,
    allowInAppChat: provider.allowInAppChat,
    allowCall: provider.allowCall,
    allowWhatsApp: provider.allowWhatsApp,
    allowEmail: provider.allowEmail,
    contactInstructions: provider.contactInstructions,
    contextLabel: provider.businessName,
  };
  const contactEval = evaluateContactChannels(contactTarget, new Date());
  const activeSpecialOccasion = getActiveSpecialOccasionForDate(provider.specialOccasions, new Date());
  const upcomingSpecialOccasions = getUpcomingSpecialOccasions(provider.specialOccasions, new Date());
  const todayHolidayName = getSouthAfricanPublicHolidayName(new Date());
  const publicHolidaySummary = getPublicHolidayPolicyLabel(provider.publicHolidayPolicy);

  const avgRating =
    visibleReviews.length > 0
      ? (
          visibleReviews.reduce((sum, r) => sum + r.rating, 0) / visibleReviews.length
        ).toFixed(1)
      : null;

  const [selectedService, setSelectedService] = useState(
    provider.services[0]?.name || 'General enquiry'
  );
  const [openedFromQuote, setOpenedFromQuote] = useState(false);
  const [showPickerInQuoteMode, setShowPickerInQuoteMode] = useState(false);
  const [details, setDetails] = useState('');
  const [preferredTime, setPreferredTime] = useState('This week, morning or afternoon');
  const [area, setArea] = useState(customer.area || 'Postmasburg Town Centre');
  const [notRobotChecked, setNotRobotChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [lightboxPhoto, setLightboxPhoto] = useState<PortfolioPhoto | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<AttachmentDoc | null>(null);

  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportMessage, setReportMessage] = useState('');

  useEffect(() => {
    setActiveSectionId(visibleSections[0]?.id || '');
    setSelectedPhotoCategory('ALL');
    setCoverFailed(false);
    setHeaderNotice(null);
    setShowBookingModal(false);
    setNotRobotChecked(false);
    setSelectedService(provider.services[0]?.name || 'General enquiry');
    setOpenedFromQuote(false);
    setShowPickerInQuoteMode(false);
    setDetails('');
    setSentSuccess(false);
    setErrorMsg('');
    setLightboxPhoto(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider.id]);

  // Keep activeSectionId valid if sections change during live editing/preview
  useEffect(() => {
    if (
      visibleSections.length > 0 &&
      !visibleSections.some((sec) => sec.id === activeSectionId)
    ) {
      setActiveSectionId(visibleSections[0].id);
    }
  }, [visibleSections, activeSectionId]);

  const activeSection =
    visibleSections.find((sec) => sec.id === activeSectionId) || visibleSections[0] || null;

  const openContactSectionOrNotice = () => {
    const contactSec = visibleSections.find((s) => s.kind === 'contact');
    if (contactSec) {
      setActiveSectionId(contactSec.id);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isPreview && !notRobotChecked) {
      setErrorMsg('Please tick "I\'m not a robot" before sending your booking request.');
      return;
    }
    if (isPreview) {
      setSentSuccess(true);
      return;
    }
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
      setNotRobotChecked(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send your booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReportSubmit = async (reviewId: string) => {
    if (isPreview) return;
    if (reportReason.trim().length < 3) return;
    await onReportReview(reviewId, reportReason.trim());
    setReportingReviewId(null);
    setReportReason('');
    setReportMessage('Thank you. Our website owner will review this report.');
  };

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

  const getTabLabel = (sec: ProfileSectionConfig) => {
    if (sec.kind === 'services' && provider.services.length > 0) {
      return `${sec.title} (${provider.services.length})`;
    }
    if (sec.kind === 'portfolio' && provider.workPhotos.length > 0) {
      return `${sec.title} (${provider.workPhotos.length})`;
    }
    if (sec.kind === 'reviews') {
      return `${sec.title} (${visibleReviews.length})`;
    }
    if (sec.kind === 'qualifications' && sectionHasNonEmptyEntries(sec)) {
      const count = sec.entries.filter((e) => e.heading.trim() || e.detail?.trim()).length;
      return count > 0 ? `${sec.title} (${count})` : sec.title;
    }
    if (
      (sec.kind === 'products' || sec.kind === 'custom') &&
      sectionHasNonEmptyEntries(sec)
    ) {
      const count = sec.entries.filter((e) => e.heading.trim() || e.detail?.trim()).length;
      return count > 0 ? `${sec.title} (${count})` : sec.title;
    }
    return sec.title;
  };

  const renderSectionBody = (sec: ProfileSectionConfig) => {
    const validEntries = (sec.entries || []).filter(
      (entry) =>
        entry.heading.trim().length > 0 ||
        (entry.detail || '').trim().length > 0 ||
        (entry.badge || '').trim().length > 0
    );

    switch (sec.kind) {
      case 'services': {
        return (
          <div className="space-y-6">
            {sec.content && sec.content.trim() && (
              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-6">
                <h2 className="font-display text-lg font-bold text-[#181A1B] mb-1.5">
                  {sec.title}
                </h2>
                <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line">
                  {sec.content}
                </p>
              </section>
            )}

            {(effectiveProvider.services.length > 0 ||
              Boolean(effectiveProvider.typedPriceList?.trim()) ||
              (effectiveProvider.priceListAttachments?.length ?? 0) > 0) && (
              <WhatWeDoShowcase
                provider={effectiveProvider}
                allowInAppChat={effectiveProvider.allowInAppChat !== false}
                onBookWithQuote={(serviceNeeded, quoteSummaryDetails) => {
                  const hasBuiltQuote = Boolean(quoteSummaryDetails.trim());
                  setSelectedService(serviceNeeded);
                  setOpenedFromQuote(hasBuiltQuote);
                  setShowPickerInQuoteMode(false);
                  setDetails(quoteSummaryDetails);
                  setNotRobotChecked(false);
                  setSentSuccess(false);
                  setShowBookingModal(true);
                }}
                onAskInAppWithQuote={async (quoteMessage) => {
                  if (isPreview) return;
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

            {validEntries.length > 0 && (
              <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-7 space-y-4">
                <h3 className="font-display text-xl font-bold text-[#181A1B]">
                  Additional Service Highlights
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {validEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display font-semibold text-base text-[#181A1B]">
                          {entry.heading}
                        </h4>
                        {entry.badge && (
                          <span className="text-xs font-bold text-[#1B5E3F] bg-[#EEF5F0] px-2.5 py-0.5 rounded-lg whitespace-nowrap tabular-nums">
                            {entry.badge}
                          </span>
                        )}
                      </div>
                      {entry.detail && (
                        <p className="text-sm text-[#42464A] leading-relaxed whitespace-pre-line">
                          {entry.detail}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        );
      }

      case 'products': {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#F0EEE8] pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
                <p className="text-sm sm:text-base text-[#5E6266] mt-0.5">
                  Products and items available from {provider.businessName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedService(sec.title);
                  setOpenedFromQuote(false);
                  setShowPickerInQuoteMode(false);
                  setSentSuccess(false);
                  setShowBookingModal(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
              >
                <MessageSquare size={16} />
                <span>Order / Enquire</span>
              </button>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {validEntries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {validEntries.map((entry) => (
                  <article
                    key={entry.id}
                    className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display font-bold text-base sm:text-lg text-[#181A1B]">
                          {entry.heading}
                        </h3>
                        {entry.badge && (
                          <span className="font-display font-bold text-base text-[#1B5E3F] tabular-nums whitespace-nowrap">
                            {entry.badge}
                          </span>
                        )}
                      </div>
                      {entry.detail && (
                        <p className="text-sm text-[#42464A] leading-relaxed whitespace-pre-line">
                          {entry.detail}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'prices': {
        const pricedServices =
          validEntries.length === 0
            ? provider.services.filter((s) => s.name.trim() && s.priceRange.trim())
            : [];
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#F0EEE8] pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
                <p className="text-sm sm:text-base text-[#5E6266] mt-0.5">
                  Published Rand pricing &amp; rates for {provider.businessName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedService('Price list / custom quote');
                  setOpenedFromQuote(false);
                  setShowPickerInQuoteMode(false);
                  setSentSuccess(false);
                  setShowBookingModal(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer self-start sm:self-auto"
              >
                Request Custom Quote
              </button>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {validEntries.length > 0 && (
              <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-2xl overflow-hidden">
                {validEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-base text-[#181A1B]">
                        {entry.heading}
                      </p>
                      {entry.detail && (
                        <p className="text-sm text-[#5E6266] mt-0.5">{entry.detail}</p>
                      )}
                    </div>
                    {entry.badge && (
                      <span className="font-display font-bold text-base sm:text-lg text-[#1B5E3F] tabular-nums whitespace-nowrap shrink-0">
                        {entry.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {pricedServices.length > 0 && (
              <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-2xl overflow-hidden">
                {pricedServices.map((srv) => (
                  <div
                    key={srv.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-semibold text-base text-[#181A1B]">
                        {srv.name}
                      </p>
                      <p className="text-xs text-[#5E6266] mt-0.5">
                        {inferServiceSubCategory(srv, provider.category)}
                      </p>
                    </div>
                    <span className="font-display font-bold text-base sm:text-lg text-[#1B5E3F] tabular-nums whitespace-nowrap shrink-0">
                      {formatServicePriceDisplay(srv)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'contact': {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="space-y-1 border-b border-[#F0EEE8] pb-5">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
              <p className="text-base text-[#42464A]">
                How to reach {provider.ownerName} at {provider.businessName}. Call &amp; WhatsApp
                follow their listed contact hours; you can message through the app anytime it is
                enabled.
              </p>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            <ContactOptionsPanel
              target={contactTarget}
              onContactInApp={() => {
                if (!isPreview) onContactInApp(provider);
              }}
            />

            <SafetyNoticeBanner
              variant="service"
              compact
              onReportClick={!isPreview ? () => onFlagProvider(provider) : undefined}
            />

            <div className="divide-y divide-[#F0EEE8] pt-2 border-t border-[#F0EEE8]">
              {(provider.allowCall !== false || provider.allowWhatsApp !== false) &&
                provider.phone && (
                  <div className="py-4 flex items-start gap-3">
                    <Phone size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
                    <div>
                      <p className="text-sm text-[#5E6266]">Cellphone / WhatsApp number</p>
                      <p className="text-xl font-mono font-bold text-[#181A1B] mt-0.5">
                        {provider.phone}
                      </p>
                    </div>
                  </div>
                )}

              {provider.allowEmail !== false && provider.email && (
                <div className="py-4 flex items-start gap-3">
                  <Mail size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
                  <div>
                    <p className="text-sm text-[#5E6266]">Email address</p>
                    <p className="text-lg font-medium text-[#181A1B] mt-0.5 break-all">
                      {provider.email}
                    </p>
                  </div>
                </div>
              )}

              <div className="py-4 flex items-start gap-3">
                <Clock size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
                <div className="space-y-1">
                  <p className="text-sm text-[#5E6266]">Working &amp; contact hours</p>
                  <p className="text-lg font-medium text-[#181A1B] mt-0.5">
                    {provider.workingHours}
                  </p>
                  {provider.contactStartTime && provider.contactEndTime && (
                    <p className="text-sm text-[#1B5E3F] font-medium">
                      Call / WhatsApp hours: {provider.contactStartTime} – {provider.contactEndTime}
                    </p>
                  )}
                  {publicHolidaySummary && (
                    <p className="text-sm text-[#42464A]">
                      <strong>Public Holidays:</strong> {publicHolidaySummary}
                      {provider.publicHolidayPolicy?.note
                        ? ` (${provider.publicHolidayPolicy.note})`
                        : ''}
                    </p>
                  )}
                </div>
              </div>

              {contactEval.links.length > 0 && (
                <div className="py-4 flex items-start gap-3">
                  <Globe size={20} className="text-[#1B5E3F] shrink-0 mt-1" />
                  <div className="space-y-2 min-w-0 flex-1">
                    <p className="text-sm text-[#5E6266]">
                      {contactEval.links.length > 1
                        ? 'Business links & portfolios'
                        : 'Business website / link'}
                    </p>
                    <div className="space-y-1.5">
                      {contactEval.links.map((link) => (
                        <div key={link.id} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                            {link.label}:
                          </span>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-base sm:text-lg font-medium text-[#1B5E3F] underline break-all"
                          >
                            {link.href}
                          </a>
                        </div>
                      ))}
                    </div>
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

            {validEntries.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[#F0EEE8]">
                <h3 className="text-sm font-semibold text-[#181A1B]">
                  Additional Contact Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {validEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#181A1B]">
                          {entry.heading}
                        </span>
                        {entry.badge && (
                          <span className="text-xs font-semibold text-[#1B5E3F]">
                            {entry.badge}
                          </span>
                        )}
                      </div>
                      {entry.detail && (
                        <p className="text-xs text-[#42464A]">{entry.detail}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setOpenedFromQuote(false);
                  setShowPickerInQuoteMode(false);
                  setSentSuccess(false);
                  setShowBookingModal(true);
                }}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-base font-semibold cursor-pointer"
              >
                Or send an online booking request
              </button>
            </div>
          </section>
        );
      }

      case 'qualifications': {
        const displayEntries =
          validEntries.length > 0
            ? validEntries
            : !Array.isArray(provider.profileSections)
            ? parseLegacyQualifications(provider.qualifications)
            : [];

        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="space-y-1 border-b border-[#F0EEE8] pb-5">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
              <p className="text-base text-[#42464A]">
                Verified licences, certificates, and credentials for {provider.businessName}.
              </p>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {displayEntries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {displayEntries.map((entry, idx) => {
                  const matchedQual = (provider.qualificationsList || []).find(
                    (q, qIdx) =>
                      q.id === entry.id ||
                      q.name.trim().toLowerCase() === entry.heading.trim().toLowerCase() ||
                      qIdx === idx
                  );
                  const doc = matchedQual?.attachment;
                  return (
                    <div
                      key={entry.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] flex items-start gap-3"
                    >
                      <Award size={22} className="text-[#B45309] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-base text-[#181A1B]">
                            {entry.heading}
                          </h3>
                          {entry.badge && (
                            <span className="text-xs font-semibold text-[#78350F] bg-white/80 px-2 py-0.5 rounded-md border border-[#F5E0A3]">
                              {entry.badge}
                            </span>
                          )}
                        </div>
                        {entry.detail && (
                          <p className="text-sm text-[#42464A] leading-relaxed whitespace-pre-line">
                            {entry.detail}
                          </p>
                        )}
                        {doc && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => setViewingAttachment(doc)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-white hover:bg-[#EEF5F0] border border-[#C6DFCD] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileText size={13} />
                              <span>View document</span>
                              <Eye size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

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
                {provider.workPhotos.length > 0 && (
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={19} className="text-[#1B5E3F] shrink-0" />
                    <span>
                      Provided {provider.workPhotos.length} photos of their own completed work
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </section>
        );
      }

      case 'portfolio': {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#F0EEE8] pb-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                  {sec.title} ({provider.workPhotos.length})
                </h2>
                <p className="text-base text-[#42464A]">
                  Inspect photos and featured projects from {provider.businessName}.
                </p>
              </div>

              {photoCategories.length > 1 && (
                <div className="w-full sm:w-64 shrink-0">
                  <label
                    htmlFor="photo-cat-select"
                    className="block text-xs font-semibold text-[#5E6266] mb-1"
                  >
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

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {validEntries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {validEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-semibold text-base text-[#181A1B]">
                        {entry.heading}
                      </h3>
                      {entry.badge && (
                        <span className="text-xs font-semibold text-[#1B5E3F] bg-[#EEF5F0] px-2.5 py-0.5 rounded-md whitespace-nowrap">
                          {entry.badge}
                        </span>
                      )}
                    </div>
                    {entry.detail && (
                      <p className="text-sm text-[#42464A] leading-relaxed whitespace-pre-line">
                        {entry.detail}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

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

            {visiblePhotos.length > 0 && (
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
        );
      }

      case 'hours': {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="space-y-1 border-b border-[#F0EEE8] pb-4">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
              <p className="text-sm sm:text-base text-[#5E6266]">
                Operating hours and call availability for {provider.businessName}.
              </p>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {validEntries.length > 0 && (
              <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-2xl overflow-hidden">
                {validEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white"
                  >
                    <div>
                      <p className="font-display font-semibold text-base text-[#181A1B]">
                        {entry.heading}
                      </p>
                      {entry.detail && (
                        <p className="text-sm text-[#5E6266] mt-0.5">{entry.detail}</p>
                      )}
                    </div>
                    {entry.badge && (
                      <span className="font-semibold text-sm sm:text-base text-[#1B5E3F] tabular-nums whitespace-nowrap">
                        {entry.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {provider.workingHours && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                    Standard Hours
                  </p>
                  <p className="text-base sm:text-lg font-semibold text-[#181A1B]">
                    {provider.workingHours}
                  </p>
                </div>
              )}
              {provider.contactStartTime && provider.contactEndTime && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
                    Call &amp; WhatsApp Window
                  </p>
                  <p className="text-base sm:text-lg font-semibold text-[#181A1B] tabular-nums">
                    {provider.contactStartTime} – {provider.contactEndTime}
                  </p>
                </div>
              )}
              {publicHolidaySummary && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1 sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5E6266]">
                    South African Public Holidays
                  </p>
                  <p className="text-base font-semibold text-[#181A1B]">{publicHolidaySummary}</p>
                  {provider.publicHolidayPolicy?.note && (
                    <p className="text-sm text-[#42464A]">{provider.publicHolidayPolicy.note}</p>
                  )}
                </div>
              )}
            </div>

            {upcomingSpecialOccasions.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#F0EEE8]">
                <h3 className="text-sm font-semibold text-[#181A1B]">
                  Upcoming Special Occasions &amp; Unavailable Dates
                </h3>
                <div className="space-y-2">
                  {upcomingSpecialOccasions.map((occ) => (
                    <div
                      key={occ.id}
                      className="p-3.5 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] space-y-0.5 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#181A1B]">
                          {occ.title || SPECIAL_OCCASION_REASON_LABELS[occ.reasonType]}
                        </span>
                        <span className="text-xs font-bold text-[#78350F] tabular-nums">
                          {occ.startDate}
                          {occ.endDate ? ` → ${occ.endDate}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#78350F]">
                        {occ.status === 'closed'
                          ? 'Unavailable / Closed all day'
                          : `Special hours: ${occ.openTime || '09:00'}–${occ.closeTime || '13:00'}`}
                        {occ.note ? ` · ${occ.note}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      }

      case 'reviews': {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0EEE8] pb-5">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-[#181A1B]">
                  {sec.title} ({visibleReviews.length})
                </h2>
                <p className="text-base text-[#42464A]">
                  Verified reviews are permanently linked to this business listing ID (1 review per
                  verified 8420 Pages user).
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

            {sec.content && sec.content.trim() && (
              <p className="text-sm sm:text-base text-[#2D3134] leading-relaxed whitespace-pre-line bg-[#FAF9F6] p-4 rounded-xl border border-[#ECEAE3]">
                {sec.content}
              </p>
            )}

            {reportMessage && (
              <p className="text-sm font-medium text-[#1B5E3F] bg-[#EEF5F0] px-4 py-3 rounded-xl">
                {reportMessage}
              </p>
            )}

            {visibleReviews.length === 0 ? (
              <div className="py-6 space-y-3">
                <p className="text-base text-[#42464A]">
                  {provider.businessName} does not have any verified job reviews yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpenedFromQuote(false);
                    setShowPickerInQuoteMode(false);
                    setSentSuccess(false);
                    setShowBookingModal(true);
                  }}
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
                        {!isPreview && (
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
                        )}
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
        );
      }

      case 'custom':
      default: {
        return (
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 sm:p-8 space-y-5">
            <div className="space-y-1 border-b border-[#F0EEE8] pb-4">
              <h2 className="font-display text-2xl font-bold text-[#181A1B]">{sec.title}</h2>
              <p className="text-sm text-[#5E6266]">
                Information published by {provider.businessName}.
              </p>
            </div>

            {sec.content && sec.content.trim() && (
              <p className="text-base text-[#181A1B] leading-relaxed whitespace-pre-line">
                {sec.content}
              </p>
            )}

            {validEntries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {validEntries.map((entry) => (
                  <article
                    key={entry.id}
                    className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <h3 className="font-display font-bold text-base sm:text-lg text-[#181A1B]">
                        {entry.heading}
                      </h3>
                      {entry.badge && (
                        <span className="text-xs sm:text-sm font-bold text-[#1B5E3F] bg-[#EEF5F0] px-2.5 py-0.5 rounded-lg whitespace-nowrap shrink-0">
                          {entry.badge}
                        </span>
                      )}
                    </div>
                    {entry.detail && (
                      <p className="text-sm text-[#42464A] leading-relaxed whitespace-pre-line">
                        {entry.detail}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      }
    }
  };

  return (
    <div className="space-y-5 md:space-y-6 w-full max-w-5xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="w-full md:w-auto min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-sm sm:text-base font-medium text-[#181A1B] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>{isPreview ? 'Back to Profile Editor' : 'Back to businesses'}</span>
        </button>

        {!isPreview && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(provider)}
                className={`w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isSaved
                    ? 'border-[#1B5E3F] bg-[#EEF5F0] text-[#1B5E3F]'
                    : 'border-[#D4D0C5] bg-white text-[#181A1B] hover:border-[#181A1B]'
                }`}
              >
                {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                <span>{isSaved ? 'Saved Profile' : 'Save Profile'}</span>
              </button>
            )}
            {onSaveNumber && provider.phone && (
              <button
                type="button"
                onClick={() => onSaveNumber(provider)}
                className={`w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  savedNumberAlready
                    ? 'border-[#1B5E3F] bg-[#EEF5F0] text-[#1B5E3F]'
                    : 'border-[#D4D0C5] bg-white text-[#181A1B] hover:border-[#181A1B]'
                }`}
              >
                <Phone size={14} />
                <span>{savedNumberAlready ? 'Number Saved' : 'Save Number'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onFlagProvider(provider)}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-xs font-semibold text-[#B91C1C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag size={14} />
              <span>Report</span>
            </button>
          </div>
        )}
      </div>

      {provider.approvalStatus === 'pending' && (
        <div className="p-3.5 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] text-xs sm:text-sm text-[#78350F] font-medium">
          <strong>Pending Admin Approval:</strong> Listings are reviewed before going public —
          please allow <strong>0 to 3 business days</strong> before officially being listed in
          Postmasburg search.
        </div>
      )}

      {/* PROFILE HEADER CARD */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden">
        {hasCoverImage ? (
          provider.coverFitMode === 'contain_border' ? (
            <div className="h-36 sm:h-56 md:h-64 w-full bg-[#181A1B] relative overflow-hidden flex items-center justify-center">
              <img
                src={provider.coverPhoto}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
              />
              <img
                src={provider.coverPhoto}
                alt={`${provider.businessName} cover`}
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="relative z-10 max-w-full max-h-full object-contain p-2"
              />
            </div>
          ) : (
            <div className="h-36 sm:h-56 md:h-64 w-full bg-[#EFECE6] relative overflow-hidden">
              <img
                src={provider.coverPhoto}
                alt={`${provider.businessName} cover`}
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )
        ) : (
          <div className="h-24 sm:h-36 w-full bg-gradient-to-r from-[#14281D] via-[#1B5E3F] to-[#236B48] flex items-end justify-end px-4 sm:px-6 py-3 sm:py-4">
            <span className="text-xs font-medium text-white/75">
              Postmasburg · 8420 Local Business
            </span>
          </div>
        )}

        <div className="px-4 sm:px-8 pb-4 sm:pb-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-5">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4">
              <div className="-mt-10 sm:-mt-14 w-fit rounded-2xl bg-white p-1.5 shadow-sm border border-[#E5E3DC] relative z-10">
                <ProviderAvatar
                  src={provider.profilePhoto}
                  name={provider.businessName}
                  sizeClass="w-20 h-20 sm:w-28 sm:h-28"
                  shape={provider.avatarShape}
                />
              </div>

              <div className="space-y-1 sm:space-y-1.5 pt-0.5 sm:pt-1">
                <h1 className="font-display text-xl sm:text-3xl font-bold text-[#181A1B] leading-tight">
                  {provider.businessName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#42464A]">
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
                </div>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setHeaderNotice(null);
                  setOpenedFromQuote(false);
                  setShowPickerInQuoteMode(false);
                  setSentSuccess(false);
                  setShowBookingModal(true);
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck2 size={18} />
                <span>Book Now</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (isPreview) {
                    setHeaderNotice('Preview mode: In-App Chat opens your conversation with this customer.');
                    return;
                  }
                  const fresh = evaluateContactChannels(contactTarget, new Date());
                  if (!fresh.inApp.available) {
                    setHeaderNotice(fresh.inApp.reason || 'Messaging not available.');
                    return;
                  }
                  setHeaderNotice(null);
                  await onContactInApp(provider);
                }}
                className="w-full md:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#2D3134] text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare size={17} />
                <span>Message in App</span>
              </button>
              {contactEval.links.slice(0, 2).map((link) => {
                const isBnb =
                  provider.category === 'B&Bs & Guest Houses' ||
                  provider.category.toLowerCase().includes('b&b') ||
                  provider.category.toLowerCase().includes('guest house');
                return (
                  <a
                    key={link.id}
                    href={isPreview ? undefined : link.href}
                    target={isPreview ? undefined : '_blank'}
                    rel={isPreview ? undefined : 'noopener noreferrer'}
                    onClick={(e) => {
                      if (isPreview) {
                        e.preventDefault();
                        setHeaderNotice(`Preview mode: Tapping opens ${link.label} (${link.href}).`);
                      }
                    }}
                    className="w-full md:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-[#1B5E3F] bg-[#EEF5F0] hover:bg-[#DFECE3] text-[#1B5E3F] text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <ExternalLink size={16} />
                    <span>{isBnb ? `Book via ${link.label}` : `Visit ${link.label}`}</span>
                  </a>
                );
              })}
              {contactEval.call.availableNow && contactEval.call.href ? (
                <a
                  href={isPreview ? undefined : contactEval.call.href}
                  onClick={(e) => {
                    if (isPreview) {
                      e.preventDefault();
                      setHeaderNotice(`Preview mode: Tapping Call dials ${provider.phone}.`);
                      return;
                    }
                    const fresh = evaluateContactChannels(contactTarget, new Date());
                    if (!fresh.call.availableNow) {
                      e.preventDefault();
                      setHeaderNotice(fresh.call.reason || 'User is not available.');
                    } else {
                      setHeaderNotice(null);
                    }
                  }}
                  className="w-full md:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] bg-white text-[#181A1B] text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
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
                  className="w-full md:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4D0C5] bg-[#FAF9F6] text-[#5E6266] text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Phone size={17} />
                  <span>Call</span>
                </button>
              )}
            </div>
          </div>

          {activeSpecialOccasion && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] text-sm text-[#78350F] space-y-0.5">
              <p className="font-semibold text-[#181A1B]">
                Notice ({activeSpecialOccasion.startDate}
                {activeSpecialOccasion.endDate ? ` → ${activeSpecialOccasion.endDate}` : ''}):{' '}
                {activeSpecialOccasion.title ||
                  SPECIAL_OCCASION_REASON_LABELS[activeSpecialOccasion.reasonType]}
              </p>
              <p className="text-xs">
                {activeSpecialOccasion.status === 'closed'
                  ? 'Currently unavailable / closed on this date.'
                  : `Special hours today: ${activeSpecialOccasion.openTime || '09:00'}–${
                      activeSpecialOccasion.closeTime || '13:00'
                    }`}
                {activeSpecialOccasion.note ? ` · ${activeSpecialOccasion.note}` : ''}
              </p>
            </div>
          )}

          {!activeSpecialOccasion && todayHolidayName && publicHolidaySummary && (
            <div className="mt-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs text-[#42464A]">
              <strong>Public Holiday ({todayHolidayName}):</strong> {publicHolidaySummary}
              {provider.publicHolidayPolicy?.note ? ` · ${provider.publicHolidayPolicy.note}` : ''}
            </div>
          )}

          {headerNotice && (
            <div className="mt-4 p-3.5 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] text-sm text-[#78350F] flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#181A1B]">{headerNotice}</span>
              {visibleSections.some((s) => s.kind === 'contact') && (
                <button
                  type="button"
                  onClick={() => {
                    setHeaderNotice(null);
                    openContactSectionOrNotice();
                  }}
                  className="text-xs font-semibold text-[#1B5E3F] underline cursor-pointer"
                >
                  See all contact options →
                </button>
              )}
            </div>
          )}
        </div>

        {/* OWNER-CONFIGURED SECTION TABS ONLY (HIDDEN / EMPTY TABS AUTOMATICALLY OMITTED) */}
        {visibleSections.length > 0 && (
          <nav
            aria-label="Business profile sections"
            className="border-t border-[#ECEAE3] px-3 sm:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto bg-[#FAF9F6]/60"
          >
            {visibleSections.map((sec) => {
              const isActive = activeSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSectionId(sec.id)}
                  className={`min-h-[52px] px-4 py-3 text-sm sm:text-base font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 border-b-3 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#1B5E3F] text-[#1B5E3F] bg-white'
                      : 'border-transparent text-[#5E6266] hover:text-[#181A1B]'
                  }`}
                >
                  {getPublicSectionIcon(sec.kind, sec)}
                  <span>{getTabLabel(sec)}</span>
                </button>
              );
            })}
          </nav>
        )}
      </section>

      {/* ACTIVE CUSTOM SECTION CONTENT */}
      {activeSection ? (
        renderSectionBody(activeSection)
      ) : (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-6 sm:p-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#181A1B]">
            About {provider.businessName}
          </h2>
          <p className="text-base text-[#2D3134] leading-relaxed">
            {provider.description ||
              `${provider.businessName} serves ${provider.serviceArea} in ${provider.category}.`}
          </p>
        </section>
      )}

      {/* BOOKING REQUEST MODAL */}
      {showBookingModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Book ${provider.businessName}`}
          onClick={() => setShowBookingModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5E3DC] shadow-2xl p-5 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#F0EEE8] pb-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
                  Book {provider.businessName}
                </h2>
                <p className="text-sm text-[#42464A] mt-0.5">
                  Free for customers. Send a request straight to {provider.ownerName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E3DC] flex items-center justify-center text-[#42464A] hover:text-[#181A1B] cursor-pointer"
                aria-label="Close booking dialog"
              >
                <X size={20} />
              </button>
            </div>

            {sentSuccess ? (
              <div className="p-5 rounded-2xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={24} className="text-[#1B5E3F] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-[#181A1B]">
                      {isPreview
                        ? 'Booking form preview submitted'
                        : 'Your booking request has been sent!'}
                    </h3>
                    <p className="text-sm text-[#2D3134] leading-relaxed">
                      {isPreview
                        ? 'In live mode, this sends a real job notification to your Business Portal.'
                        : `${provider.businessName} will receive your request right away. You can check updates anytime under My Bookings.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="space-y-4 sm:space-y-5">
                {openedFromQuote && !showPickerInQuoteMode ? (
                  <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#1B5E3F]">
                          Selected Items from Your Quote
                        </p>
                        <p className="text-sm font-semibold text-[#181A1B] mt-0.5 break-words">
                          {selectedService}
                        </p>
                      </div>
                      {provider.services.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowPickerInQuoteMode(true)}
                          className="text-xs font-semibold text-[#1B5E3F] underline underline-offset-2 shrink-0 cursor-pointer"
                        >
                          Switch to single service
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#2D3134]">
                      Your itemised quote list is pre-filled below — no need to pick services again.
                    </p>
                  </div>
                ) : (
                  provider.services.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-sm font-semibold text-[#181A1B]">
                          1. Tap the service you need
                        </label>
                        {openedFromQuote && (
                          <button
                            type="button"
                            onClick={() => setShowPickerInQuoteMode(false)}
                            className="text-xs font-semibold text-[#1B5E3F] underline underline-offset-2 cursor-pointer"
                          >
                            Back to quote summary
                          </button>
                        )}
                      </div>
                      <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                        {provider.services.map((srv) => {
                          const isSelected = selectedService === srv.name;
                          return (
                            <button
                              key={srv.id}
                              type="button"
                              onClick={() => setSelectedService(srv.name)}
                              className={`w-full min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                                  : 'bg-white hover:bg-[#FAF9F6] text-[#181A1B]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                      : 'border-[#C9C5B9] bg-white'
                                  }`}
                                >
                                  {isSelected && <Check size={12} />}
                                </span>
                                <div className="min-w-0">
                                  <span className="text-sm font-medium block truncate">
                                    {srv.name}
                                  </span>
                                  <span className="text-xs text-[#5E6266]">
                                    {inferServiceSubCategory(srv, provider.category)}
                                  </span>
                                </div>
                              </div>
                              <span className="text-sm font-semibold tabular-nums whitespace-nowrap shrink-0">
                                {formatServicePriceDisplay(srv)}
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => setSelectedService('Custom job / quote')}
                          className={`w-full min-h-[50px] px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            selectedService === 'Custom job / quote'
                              ? 'bg-[#EEF5F0] text-[#1B5E3F]'
                              : 'bg-white hover:bg-[#FAF9F6] text-[#181A1B]'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                              selectedService === 'Custom job / quote'
                                ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                : 'border-[#C9C5B9] bg-white'
                            }`}
                          >
                            {selectedService === 'Custom job / quote' && <Check size={12} />}
                          </span>
                          <span className="text-sm font-medium">
                            Something else — ask for a quote
                          </span>
                        </button>
                      </div>
                    </div>
                  )
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                      Tell {provider.ownerName} briefly what you need
                    </label>
                    <textarea
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Write in your own words, e.g. Looking for a quote or service..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                        Best day &amp; time
                      </label>
                      <input
                        type="text"
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-[#181A1B] mb-1.5">
                        Your area in Postmasburg
                      </label>
                      <input
                        type="text"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm text-[#181A1B]"
                      />
                    </div>
                  </div>
                </div>

                {!isPreview && (
                  <HumanCheckBox
                    checked={notRobotChecked}
                    onChange={setNotRobotChecked}
                    id="booking-human-check"
                  />
                )}

                <SafetyNoticeBanner variant="service" compact />

                {errorMsg && (
                  <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] px-4 py-3 rounded-xl">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBookingModal(false)}
                    className="min-h-[46px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white font-semibold text-sm sm:text-base cursor-pointer"
                  >
                    {submitting
                      ? 'Sending booking...'
                      : customer.uid === 'guest' && !isPreview
                      ? 'Sign in with Google & Send'
                      : 'Send Booking Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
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
              <WorkPhotoTile
                url={lightboxPhoto.url}
                caption={lightboxPhoto.caption}
                fitMode="contain_border"
              />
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
    </div>
  );
};
