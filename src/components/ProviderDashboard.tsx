import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Camera,
  CheckCircle2,
  Circle,
  CreditCard,
  Eye,
  EyeOff,
  Flag,
  Image as ImageIcon,
  Inbox,
  LifeBuoy,
  Lock,
  LogIn,
  MessageSquare,
  MessageSquareReply,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  Upload,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  AttachmentDoc,
  BanAppeal,
  BanRecord,
  Conversation,
  IntegrationStatus,
  MarketplaceProduct,
  OpenTownRequest,
  PortfolioPhoto,
  ProviderProfile,
  QualificationItem,
  Review,
  ServiceRequest,
  SubscriptionBillingPlan,
  SubscriptionBillingPlanType,
  TermsConsentRecord,
} from '../types';
import { mergeCategoryLists } from '../data/seedData';
import { ContactInstructionsEditor } from './ContactInstructionsEditor';
import {
  evaluateProfileCompleteness,
  getProviderRatingStats,
  isProviderLive,
} from '../utils/profileCompleteness';
import { AVATAR_SHAPE_OPTIONS, ProviderAvatar } from './PortfolioVisual';
import { CategorizedPhotosEditor, ServiceCatalogEditor } from './ProviderCatalogEditor';
import { formatZarPrice } from './ProductsMarketplace';
import { ProfileSectionsEditor } from './ProfileSectionsEditor';
import { ProviderProfilePage } from './ProviderProfilePage';
import {
  applyQualificationsToSections,
  extractQualificationItemsFromProvider,
  formatQualificationSummary,
  getResolvedProfileSections,
} from '../utils/profileSections';
import { compressImageDataUrl, readFileAsDataUrl } from '../utils/attachmentHelpers';
import { validateEmailAddress, validatePhoneNumber } from '../utils/contactValidation';
import { parseWorkingScheduleFromText } from '../utils/workingSchedule';
import {
  buildSupportMailtoHref,
  collectProviderSaveValidationErrors,
  diagnoseCloudSaveError,
  SaveDiagnosticReport,
} from '../utils/saveDiagnostics';
import { WorkingHoursEditor } from './WorkingHoursEditor';
import { QualificationsEditor } from './QualificationsEditor';
import { CustomLinksEditor, resolveEditableLinks } from './CustomLinksEditor';
import { BanNoticeCard } from './BanNoticeCard';
import { ImageCropApplyMeta, ImageCropModal, ImageCropMode } from './ImageCropModal';
import { PaymentTermsModal } from './PaymentTermsModal';

interface ProviderDashboardProps {
  providers: ProviderProfile[];
  products: MarketplaceProduct[];
  conversations?: Conversation[];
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
  activeBan?: BanRecord | null;
  banAppeals?: BanAppeal[];
  onSubmitBanAppeal?: (payload: {
    ban: BanRecord;
    message: string;
    phone?: string;
  }) => Promise<void>;
  onStartNewProvider: () => void;
  onOpenSellModal: () => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
  onEditProduct?: (product: MarketplaceProduct) => void;
  onToggleProductSold: (product: MarketplaceProduct) => Promise<void>;
  onToggleProductHidden?: (product: MarketplaceProduct) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onDeleteProvider?: (providerId: string, reason: string) => Promise<void>;
  onLoadExtraPriceFiles?: (providerId: string) => Promise<AttachmentDoc[]>;
  onUpdateRequestStatus: (
    requestId: string,
    status: 'accepted' | 'declined' | 'provider_completed'
  ) => Promise<void>;
  onReplyReview: (reviewId: string, providerId: string, reply: string) => Promise<void>;
  onReportReview: (reviewId: string, reason: string, reporterName: string) => Promise<void>;
  onSaveProfile: (providerId: string, updates: Partial<ProviderProfile>) => Promise<void>;
  onActivateCheckout: (
    provider: ProviderProfile,
    gateway: 'paystack' | 'payfast' | 'yoco' | 'auto',
    billingPlan?: SubscriptionBillingPlan,
    termsConsent?: TermsConsentRecord
  ) => Promise<void>;
  onExpireSubscription: (providerId: string) => Promise<void>;
  unreadMessagesCount?: number;
  onOpenMessages?: () => void;
}

type PortalCategory = 'service' | 'product';
type ProviderTab = 'requests' | 'reviews' | 'profile' | 'subscription';

const SAMPLE_WORK_PRESETS = [
  { url: '/src/assets/images/work_plumbing_geyser_1796719208608.jpg', label: 'Geyser & pipe photo' },
  { url: '/src/assets/images/work_bakery_cake_1796719208945.jpg', label: 'Celebration cake photo' },
  { url: 'svg:bakery-cake', label: 'Red velvet / custom cake card' },
  { url: 'svg:bakery-cupcakes', label: 'Fresh cupcakes card' },
  { url: 'svg:bakery-muffins', label: 'Morning muffins card' },
  { url: 'svg:bakery-bread', label: 'Freshly baked bread card' },
  { url: '/src/assets/images/work_electrical_panel_1796719210297.jpg', label: 'Electrical DB board photo' },
  { url: '/src/assets/images/work_mechanic_engine_1796719210295.jpg', label: 'Mechanic bay photo' },
  { url: '/src/assets/images/work_garden_lawn_1796719211290.jpg', label: 'Landscaped garden photo' },
  { url: 'svg:plumbing-pipes', label: 'Trade work sample card' },
];

export const ProviderDashboard: React.FC<ProviderDashboardProps> = ({
  providers,
  products,
  conversations = [],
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
  activeBan = null,
  banAppeals = [],
  onSubmitBanAppeal,
  onStartNewProvider,
  onOpenSellModal,
  onSelectProduct,
  onEditProduct,
  onToggleProductSold,
  onToggleProductHidden,
  onDeleteProduct,
  onDeleteProvider,
  onLoadExtraPriceFiles,
  onUpdateRequestStatus,
  onReplyReview,
  onReportReview,
  onSaveProfile,
  onActivateCheckout,
  onExpireSubscription,
  unreadMessagesCount = 0,
  onOpenMessages,
}) => {
  const manageableProviders = providers.filter(
    (p) => currentUserUid && p.ownerUid === currentUserUid
  );
  const myProducts = products.filter(
    (p) => currentUserUid && p.sellerUid === currentUserUid
  );

  const provider =
    manageableProviders.find((p) => p.id === selectedProviderId) || manageableProviders[0] || null;

  const [portalCategory, setPortalCategory] = useState<PortalCategory>('service');
  const [tab, setTab] = useState<ProviderTab>('requests');
  const [busy, setBusy] = useState(false);
  const [productBusyId, setProductBusyId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [diagnosticReport, setDiagnosticReport] = useState<SaveDiagnosticReport | null>(null);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [draft, setDraft] = useState<ProviderProfile | null>(provider);
  const [showPublicPreview, setShowPublicPreview] = useState(false);

  // Safe Business Deletion modal state (5-digit random safety number + mandatory reason)
  const [deleteBusinessModalOpen, setDeleteBusinessModalOpen] = useState(false);
  const [deleteSafetyCode, setDeleteSafetyCode] = useState('');
  const [deleteSafetyInput, setDeleteSafetyInput] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteBusinessError, setDeleteBusinessError] = useState('');
  const [deletingBusiness, setDeletingBusiness] = useState(false);

  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('8420_dashboard_autosave_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState('');
  const [restoredEditDraft, setRestoredEditDraft] = useState(false);
  const [hydratedDraftId, setHydratedDraftId] = useState('');

  const [cropSession, setCropSession] = useState<{
    imageSrc: string;
    mode: ImageCropMode;
    photoId?: string;
    caption?: string;
    subCategory?: string;
  } | null>(null);

  // Payment Gate billing state in Subscription tab
  const [subPlanType, setSubPlanType] = useState<SubscriptionBillingPlanType>(
    provider?.subscriptionPlan?.planType || 'monthly_recurring'
  );
  const [subMonths, setSubMonths] = useState<number>(
    provider?.subscriptionPlan?.planType === 'multi_month'
      ? Math.max(2, provider.subscriptionPlan.months || 10)
      : 10
  );
  // 1 = ongoing until cancelled; 2..24 = fixed number of monthly auto-renewals via Paystack
  const [subRecurringMonths, setSubRecurringMonths] = useState<number>(
    provider?.subscriptionPlan?.planType === 'monthly_recurring'
      ? Math.max(1, Math.min(24, provider.subscriptionPlan.months || 1))
      : 1
  );
  const subBillingDay = Math.min(28, Math.max(1, new Date().getDate()));
  const [showSubTermsModal, setShowSubTermsModal] = useState(false);

  const [smsSent, setSmsSent] = useState(false);
  const [smsCodeInput, setSmsCodeInput] = useState('');
  const [smsDemoCode, setSmsDemoCode] = useState('');
  const [smsNotice, setSmsNotice] = useState('');

  useEffect(() => {
    if (!provider) {
      setDraft(null);
      setHydratedDraftId('');
      return;
    }
    const baseNormalized: ProviderProfile = {
      ...provider,
      workingSchedule:
        provider.workingSchedule || parseWorkingScheduleFromText(provider.workingHours),
      qualificationsList: extractQualificationItemsFromProvider(provider),
      specialOccasions: Array.isArray(provider.specialOccasions)
        ? provider.specialOccasions
        : [],
      publicHolidayPolicy: provider.publicHolidayPolicy || {
        enabled: false,
        mode: 'closed',
        openTime: '09:00',
        closeTime: '13:00',
        note: '',
      },
    };
    let nextDraft = baseNormalized;
    let restored = false;
    try {
      const savedRaw = localStorage.getItem(`8420_edit_draft_v1_${provider.id}`);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as { draft?: ProviderProfile; updatedAt?: string };
        if (parsed.draft && parsed.draft.id === provider.id) {
          nextDraft = { ...baseNormalized, ...parsed.draft };
          setLastDraftSavedAt(parsed.updatedAt || '');
          restored = true;
        }
      }
    } catch {
      // Ignore draft parse errors
    }

    setDraft(nextDraft);
    setRestoredEditDraft(restored);
    setHydratedDraftId(provider.id);
    setShowPublicPreview(false);
    setFeedback('');
    setErrorMsg('');
    setDiagnosticReport(null);
    setSmsSent(false);
    setSmsDemoCode('');
    if (provider.subscriptionPlan?.planType) {
      setSubPlanType(provider.subscriptionPlan.planType);
    }
    if (
      provider.subscriptionPlan?.planType === 'multi_month' &&
      provider.subscriptionPlan?.months &&
      provider.subscriptionPlan.months >= 2
    ) {
      setSubMonths(provider.subscriptionPlan.months);
    }
    if (
      provider.subscriptionPlan?.planType === 'monthly_recurring' &&
      provider.subscriptionPlan?.months
    ) {
      setSubRecurringMonths(Math.max(1, Math.min(24, provider.subscriptionPlan.months)));
    }
  }, [provider]);

  useEffect(() => {
    let cancelled = false;
    if (!provider?.id || !provider.hasExtraPriceFiles || !onLoadExtraPriceFiles) return;
    onLoadExtraPriceFiles(provider.id)
      .then((extraDocs) => {
        if (cancelled || extraDocs.length === 0) return;
        setDraft((prev) => {
          if (!prev || prev.id !== provider.id) return prev;
          const existing = prev.priceListAttachments || [];
          const seen = new Set(existing.map((d) => d.id));
          const merged = [...existing];
          for (const d of extraDocs) {
            if (!seen.has(d.id)) {
              seen.add(d.id);
              merged.push(d);
            }
          }
          if (merged.length === existing.length) return prev;
          return { ...prev, priceListAttachments: merged };
        });
      })
      .catch(() => {
        // Ignore overflow price file fetch error
      });
    return () => {
      cancelled = true;
    };
  }, [provider?.id, provider?.hasExtraPriceFiles, onLoadExtraPriceFiles]);

  useEffect(() => {
    try {
      localStorage.setItem('8420_dashboard_autosave_enabled', String(autoSaveEnabled));
    } catch {
      // Ignore
    }
  }, [autoSaveEnabled]);

  useEffect(() => {
    if (!autoSaveEnabled || !draft || !provider || hydratedDraftId !== provider.id) return;
    const timer = window.setTimeout(() => {
      const nowTime = new Date().toLocaleTimeString('en-ZA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      try {
        localStorage.setItem(
          `8420_edit_draft_v1_${provider.id}`,
          JSON.stringify({ draft, updatedAt: nowTime })
        );
        setLastDraftSavedAt(nowTime);
      } catch {
        // Fallback if images exceed storage quota
        try {
          const lightDraft: ProviderProfile = {
            ...draft,
            coverPhoto: draft.coverPhoto?.startsWith('data:') ? '' : draft.coverPhoto,
            workPhotos: draft.workPhotos.filter((wp) => !wp.url.startsWith('data:')),
          };
          localStorage.setItem(
            `8420_edit_draft_v1_${provider.id}`,
            JSON.stringify({ draft: lightDraft, updatedAt: nowTime })
          );
          setLastDraftSavedAt(`${nowTime} (text)`);
        } catch {
          // Storage full
        }
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [autoSaveEnabled, draft, provider, hydratedDraftId]);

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
          Sign in with your Google account to <strong>sell a service</strong> (check listing traffic,
          reply to customer job requests, and respond to verified reviews) or{' '}
          <strong>sell a product</strong> in the Postmasburg Buy &amp; Sell marketplace.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn size={18} />
            <span>Sign in to Business Portal</span>
          </button>
          <button
            type="button"
            onClick={onStartNewProvider}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] text-sm font-semibold cursor-pointer"
          >
            Register a Service Business
          </button>
        </div>
      </div>
    );
  }

  const availableMyProducts = myProducts.filter((p) => p.status === 'available').length;
  const soldMyProducts = myProducts.filter((p) => p.status === 'sold').length;

  const completeness = draft ? evaluateProfileCompleteness(draft) : null;
  const live = provider ? isProviderLive(provider) : false;
  const { avgRating, reviewCount } = provider
    ? getProviderRatingStats(provider.id, reviews)
    : { avgRating: 0, reviewCount: 0 };

  const incomingRequests = provider
    ? requests.filter((r) => r.providerId === provider.id)
    : [];
  const completedCount = incomingRequests.filter(
    (r) => r.status === 'provider_completed' || r.status === 'customer_confirmed'
  ).length;
  const providerReviews = provider
    ? reviews.filter((r) => r.providerId === provider.id && !r.hiddenByAdmin)
    : [];
  const matchingTownLeads = provider
    ? openTownRequests.filter(
        (tr) =>
          tr.notifiedProviderIds.includes(provider.id) ||
          tr.categoryHint.toLowerCase() === provider.category.toLowerCase()
      )
    : [];

  const handleRequestAction = async (
    requestId: string,
    nextStatus: 'accepted' | 'declined' | 'provider_completed'
  ) => {
    if (!provider) return;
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
    if (!provider) return;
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

  const saveDraftProfileToCloud = async () => {
    if (!provider || !draft) return;
    setErrorMsg('');
    setDiagnosticReport(null);
    setFeedback('');

    const normalizedCategory = categories.includes(draft.category)
      ? draft.category
      : 'Other Services';

    const validationErrors = collectProviderSaveValidationErrors(draft, {
      isSignedIn,
      resolvedCategory: normalizedCategory,
    });
    if (validationErrors.length > 0) {
      setDiagnosticReport({
        summary: validationErrors[0],
        reasons: validationErrors,
        canRetry: true,
      });
      return;
    }

    const baseSections = Array.isArray(draft.profileSections)
      ? draft.profileSections
      : getResolvedProfileSections(draft);
    const syncedSections = applyQualificationsToSections(
      baseSections,
      draft.qualificationsList || []
    );

    setBusy(true);
    try {
      await onSaveProfile(provider.id, {
        businessName: draft.businessName.trim(),
        ownerName: draft.ownerName.trim(),
        category: normalizedCategory,
        description: draft.description.trim(),
        services: draft.services.filter((s) => s.name.trim() && s.priceRange.trim()),
        serviceArea: draft.serviceArea.trim(),
        workingHours: draft.workingHours.trim(),
        ...(draft.workingSchedule ? { workingSchedule: draft.workingSchedule } : {}),
        ...(Array.isArray(draft.specialOccasions)
          ? { specialOccasions: draft.specialOccasions }
          : {}),
        ...(draft.publicHolidayPolicy ? { publicHolidayPolicy: draft.publicHolidayPolicy } : {}),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        profilePhoto: draft.profilePhoto,
        ...(draft.avatarShape ? { avatarShape: draft.avatarShape } : {}),
        coverPhoto: draft.coverPhoto || '',
        ...(draft.coverFitMode ? { coverFitMode: draft.coverFitMode } : {}),
        ...(draft.coverAspectPreset ? { coverAspectPreset: draft.coverAspectPreset } : {}),
        workPhotos: draft.workPhotos,
        popularServiceIds: (draft.popularServiceIds || []).slice(0, 4),
        showRecentWorkInQuickView: draft.showRecentWorkInQuickView !== false,
        typedPriceList: draft.typedPriceList || '',
        priceListAttachments: draft.priceListAttachments || [],
        yearsExperience: Number(draft.yearsExperience) || 0,
        qualifications:
          (draft.qualificationsList && draft.qualificationsList.length > 0
            ? formatQualificationSummary(draft.qualificationsList)
            : draft.qualifications.trim()),
        ...(Array.isArray(draft.qualificationsList)
          ? { qualificationsList: draft.qualificationsList }
          : {}),
        contactStartTime: (draft.contactStartTime || '').trim(),
        contactEndTime: (draft.contactEndTime || '').trim(),
        allowInAppChat: draft.allowInAppChat !== false,
        allowCall: draft.allowCall !== false,
        allowWhatsApp: draft.allowWhatsApp !== false,
        allowEmail: draft.allowEmail !== false,
        contactInstructions: (draft.contactInstructions || '').trim(),
        customLinks: (draft.customLinks || [])
          .filter((l) => l.url && l.url.trim().length > 0)
          .map((l) => ({
            id: l.id,
            label: l.label.trim() || 'Website Link',
            url: l.url.trim(),
          })),
        websiteUrl:
          (draft.customLinks && draft.customLinks[0]?.url?.trim()) ||
          (draft.websiteUrl || '').trim(),
        profileSections: syncedSections,
        ...(draft.termsConsent ? { termsConsent: draft.termsConsent } : {}),
      });
      try {
        localStorage.removeItem(`8420_edit_draft_v1_${provider.id}`);
      } catch {
        // Ignore
      }
      setRestoredEditDraft(false);
      setLastDraftSavedAt('');
      setFeedback('Profile saved to cloud!');
    } catch (err) {
      setDiagnosticReport(diagnoseCloudSaveError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDraftProfileToCloud();
  };

  const handleImageUploadWithCrop = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'profile' | 'cover'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSession({ imageSrc: dataUrl, mode });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleWorkPhotoFileUploadWithCrop = async (
    file: File,
    caption: string,
    photoSubCategory: string
  ) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSession({
        imageSrc: dataUrl,
        mode: 'work',
        caption: caption.trim() || file.name.replace(/\.[^.]+$/, ''),
        subCategory: photoSubCategory,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleWorkPhotoBatchUpload = async (
    files: File[],
    caption: string,
    photoSubCategory: string
  ) => {
    if (!draft) return;
    const newPhotos: PortfolioPhoto[] = [];
    for (let idx = 0; idx < files.length; idx += 1) {
      const file = files[idx];
      try {
        const rawUrl = await readFileAsDataUrl(file);
        const compressed = await compressImageDataUrl(rawUrl, 960, 0.8);
        const baseName = file.name.replace(/\.[^.]+$/, '');
        newPhotos.push({
          id: `wp-${Date.now()}-${idx}`,
          url: compressed,
          caption: caption.trim()
            ? files.length > 1
              ? `${caption.trim()} (${idx + 1})`
              : caption.trim()
            : baseName || `${photoSubCategory || 'Work'} showcase`,
          subCategory: photoSubCategory,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : `Could not process image ${file.name}.`
        );
      }
    }
    if (newPhotos.length > 0) {
      setDraft({ ...draft, workPhotos: [...draft.workPhotos, ...newPhotos] });
    }
  };

  const handleApplyCroppedImage = (croppedDataUrl: string, meta?: ImageCropApplyMeta) => {
    if (!cropSession || !draft) return;
    if (cropSession.mode === 'profile') {
      setDraft({
        ...draft,
        profilePhoto: croppedDataUrl,
        ...(meta?.avatarShape ? { avatarShape: meta.avatarShape } : {}),
      });
    } else if (cropSession.mode === 'cover') {
      setDraft({
        ...draft,
        coverPhoto: croppedDataUrl,
        ...(meta?.coverFitMode ? { coverFitMode: meta.coverFitMode } : {}),
        ...(meta?.coverAspectPreset ? { coverAspectPreset: meta.coverAspectPreset } : {}),
      });
    } else if (cropSession.mode === 'work') {
      if (cropSession.photoId) {
        setDraft({
          ...draft,
          workPhotos: draft.workPhotos.map((wp) =>
            wp.id === cropSession.photoId ? { ...wp, url: croppedDataUrl } : wp
          ),
        });
      } else {
        const nextPhoto: PortfolioPhoto = {
          id: `wp-${Date.now()}`,
          url: croppedDataUrl,
          caption: cropSession.caption || `${cropSession.subCategory || 'Work'} showcase`,
          subCategory: cropSession.subCategory,
        };
        setDraft({ ...draft, workPhotos: [...draft.workPhotos, nextPhoto] });
      }
    }
    setCropSession(null);
  };

  const handleQualificationsListChange = (nextList: QualificationItem[]) => {
    if (!draft) return;
    const baseSections = Array.isArray(draft.profileSections)
      ? draft.profileSections
      : getResolvedProfileSections(draft);
    setDraft({
      ...draft,
      qualificationsList: nextList,
      qualifications: formatQualificationSummary(nextList),
      profileSections: applyQualificationsToSections(baseSections, nextList),
    });
  };

  const openDeleteBusinessModal = () => {
    const code = String(Math.floor(10000 + Math.random() * 90000));
    setDeleteSafetyCode(code);
    setDeleteSafetyInput('');
    setDeleteReason('');
    setDeleteBusinessError('');
    setDeleteBusinessModalOpen(true);
  };

  const handleConfirmDeleteBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider || !onDeleteProvider) return;
    setDeleteBusinessError('');
    if (deleteSafetyInput.trim() !== deleteSafetyCode) {
      setDeleteBusinessError(`Please enter the exact 5-digit safety number: ${deleteSafetyCode}`);
      return;
    }
    if (deleteReason.trim().length < 5) {
      setDeleteBusinessError('Please tell us briefly why you are closing this business profile.');
      return;
    }
    setDeletingBusiness(true);
    try {
      await onDeleteProvider(provider.id, deleteReason.trim());
      try {
        localStorage.removeItem(`8420_edit_draft_v1_${provider.id}`);
      } catch {
        // Ignore storage error
      }
      setDeleteBusinessModalOpen(false);
      setFeedback(`Business profile "${provider.businessName}" permanently closed.`);
    } catch (err) {
      setDeleteBusinessError(
        err instanceof Error ? err.message : 'Could not delete business profile.'
      );
    } finally {
      setDeletingBusiness(false);
    }
  };

  if (activeBan && onSubmitBanAppeal) {
    return (
      <BanNoticeCard
        ban={activeBan}
        existingAppeals={banAppeals}
        onSubmitAppeal={onSubmitBanAppeal}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* BUSINESS PORTAL: TWO DISTINCT CATEGORIES (SELL A SERVICE / SELL A PRODUCT) */}
      <section className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#1B5E3F]">
              8420 Pages Business Portal
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
              Choose what you want to manage
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenMessages && (
              <button
                type="button"
                onClick={onOpenMessages}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquare size={14} />
                <span>
                  Customer Messages{unreadMessagesCount > 0 ? ` (${unreadMessagesCount})` : ''}
                </span>
              </button>
            )}
            {isAdmin && (
              <span className="text-xs font-medium text-[#5E6266]">
                Signed in as Admin &amp; Seller
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setPortalCategory('service');
              setFeedback('');
              setErrorMsg('');
            }}
            className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
              portalCategory === 'service'
                ? 'border-[#1B5E3F] bg-[#EEF5F0] shadow-xs'
                : 'border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#C9C5B9]'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                portalCategory === 'service'
                  ? 'bg-[#1B5E3F] text-white'
                  : 'bg-white border border-[#E5E3DC] text-[#181A1B]'
              }`}
            >
              <Wrench size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-base text-[#181A1B]">
                  Sell a Service
                </span>
                <span className="text-xs font-semibold text-[#1B5E3F] tabular-nums">
                  {manageableProviders.length > 0
                    ? `${manageableProviders.length} listing${manageableProviders.length === 1 ? '' : 's'}`
                    : 'Not registered'}
                </span>
              </div>
              <p className="text-xs text-[#5E6266] mt-0.5 leading-relaxed">
                Manage your trade or business profile, incoming job requests, verified reviews, and
                listing subscription.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setPortalCategory('product');
              setFeedback('');
              setErrorMsg('');
            }}
            className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
              portalCategory === 'product'
                ? 'border-[#1B5E3F] bg-[#EEF5F0] shadow-xs'
                : 'border-[#E5E3DC] bg-[#FAF9F6] hover:border-[#C9C5B9]'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                portalCategory === 'product'
                  ? 'bg-[#1B5E3F] text-white'
                  : 'bg-white border border-[#E5E3DC] text-[#181A1B]'
              }`}
            >
              <ShoppingBag size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-base text-[#181A1B]">
                  Sell a Product
                </span>
                <span className="text-xs font-semibold text-[#1B5E3F] tabular-nums">
                  {myProducts.length} item{myProducts.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-[#5E6266] mt-0.5 leading-relaxed">
                Post goods for free to Postmasburg Buy &amp; Sell, mark items as sold, or remove
                listings anytime.
              </p>
            </div>
          </button>
        </div>
      </section>

      {portalCategory === 'service' && (!provider || !draft || !completeness) && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 max-w-xl mx-auto text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#181A1B]">
            No service business linked to your account yet
          </h2>
          <p className="text-sm text-[#42464A]">
            {integrationStatus.sms.activeSmsProvider !== 'demo'
              ? 'Create your Postmasburg service profile, verify your phone number, and start receiving local job requests on 8420 Pages.'
              : 'Create your Postmasburg service profile, add your contact number, and start receiving local job requests on 8420 Pages.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onStartNewProvider}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus size={18} />
              <span>Add Your Service Business</span>
            </button>
            <button
              type="button"
              onClick={() => setPortalCategory('product')}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] hover:border-[#181A1B] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ShoppingBag size={16} />
              <span>Sell a Product Instead</span>
            </button>
          </div>
        </div>
      )}

      {portalCategory === 'service' && manageableProviders.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#E5E3DC] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#181A1B]">
                Your Business Listings ({manageableProviders.length})
              </h2>
              <p className="text-xs text-[#5E6266]">
                Click any business below to open its full statistics, messages, and profile editor.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartNewProvider}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus size={14} />
              <span>Add Another Business</span>
            </button>
          </div>

          <div className="divide-y divide-[#ECEAE3] border border-[#E5E3DC] rounded-xl overflow-hidden">
            {manageableProviders.map((biz) => {
              const isSelected = provider?.id === biz.id;
              const bizRequestsCount = requests.filter((r) => r.providerId === biz.id).length;
              const bizChatsCount = conversations.filter(
                (c) => c.contextType === 'service' && c.contextId === biz.id
              ).length;
              const totalMsgCount = bizRequestsCount + bizChatsCount;
              const approvalBadge =
                biz.approvalStatus === 'approved'
                  ? { label: 'Approved', cls: 'bg-[#EEF5F0] text-[#1B5E3F] border-[#C6DFCD]' }
                  : biz.approvalStatus === 'rejected'
                  ? { label: 'Rejected', cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' }
                  : {
                      label: 'Pending — still waiting',
                      cls: 'bg-[#FEF9EC] text-[#B45309] border-[#F5E0A3]',
                    };
              const publishedLabel = biz.publishedAt
                ? `Published ${biz.publishedAt}`
                : isProviderLive(biz)
                ? 'Published & Live'
                : 'Not published yet';

              return (
                <button
                  key={biz.id}
                  type="button"
                  onClick={() => {
                    onSelectProviderId(biz.id);
                    setFeedback('');
                    setErrorMsg('');
                  }}
                  className={`w-full text-left p-3.5 sm:px-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EEF5F0]/75 ring-1 ring-inset ring-[#1B5E3F]'
                      : 'bg-white hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProviderAvatar
                      src={biz.profilePhoto}
                      name={biz.businessName}
                      shape={biz.avatarShape}
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#181A1B] truncate">
                          {biz.businessName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${approvalBadge.cls}`}>
                          {approvalBadge.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#5E6266] truncate">
                        {biz.category} · {publishedLabel} ·{' '}
                        {biz.subscriptionStatus === 'active'
                          ? 'Subscription active'
                          : 'Subscription inactive'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs font-semibold text-[#42464A] tabular-nums">
                    <span
                      className="inline-flex items-center gap-1.5"
                      title="Total listing views"
                    >
                      <Eye size={15} className="text-[#1B5E3F]" />
                      <span>{biz.profileViews}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5"
                      title="Requests and customer messages received"
                    >
                      <MessageSquare size={15} className="text-[#1B5E3F]" />
                      <span>{totalMsgCount}</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {portalCategory === 'service' && provider && draft && completeness && (
        <div className="space-y-6">
          {/* Top Switcher Bar */}
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <ProviderAvatar
              src={provider.profilePhoto}
              name={provider.businessName}
              shape={provider.avatarShape}
            />
            <div>
              <p className="text-xs text-[#5E6266]">
                Provider workspace · {provider.category}
                {provider.publishedAt ? ` · Published ${provider.publishedAt}` : ''}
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

      {provider.approvalStatus === 'pending' && (
        <div className="p-4 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] text-xs sm:text-sm text-[#78350F] flex items-start gap-3">
          <AlertTriangle size={20} className="text-[#DC2626] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#181A1B]">
              Pending Admin Approval — Please allow 0 to 3 business days
            </p>
            <p>
              Your business profile is safely queued for admin review. Once approved (and with an
              active subscription), Postmasburg residents will see your listing in search.
            </p>
          </div>
        </div>
      )}

      {provider.subscriptionStatus === 'expired' && (
        <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#DC2626] shrink-0 mt-0.5" />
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

      {/* TAB 3: PROFILE EDITOR WITH AUTO-SAVE DRAFT, CHECKLIST, HOURS & QUALIFICATIONS */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveEditor} className="space-y-6">
          {/* Auto-save status strip */}
          <div className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#42464A]">
              <Save size={14} className="text-[#1B5E3F]" />
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#181A1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSaveEnabled}
                  onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5E3F]"
                />
                <span>Auto-save draft</span>
              </label>
              <span className="text-[#5E6266]">
                {autoSaveEnabled
                  ? lastDraftSavedAt
                    ? `· Unsaved edits auto-saved at ${lastDraftSavedAt}`
                    : '· Automatically keeps edits safe on this device'
                  : '· Off'}
              </span>
              {restoredEditDraft && (
                <span className="px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F] font-semibold">
                  Restored draft
                </span>
              )}
            </div>
            {restoredEditDraft && (
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem(`8420_edit_draft_v1_${provider.id}`);
                  } catch {
                    // Ignore
                  }
                  setDraft({
                    ...provider,
                    workingSchedule:
                      provider.workingSchedule || parseWorkingScheduleFromText(provider.workingHours),
                    qualificationsList: extractQualificationItemsFromProvider(provider),
                  });
                  setRestoredEditDraft(false);
                  setLastDraftSavedAt('');
                }}
                className="text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>Discard draft</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#181A1B]">
                  Profile completeness: <span className="tabular-nums">{completeness.percent}%</span>
                </h2>
                <p className="text-xs text-[#5E6266]">
                  All {completeness.items.length} items must be checked off before your listing can
                  appear in search.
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
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border ${
                    item.done
                      ? 'text-[#1B5E3F] bg-[#EEF5F0] border-[#C6DFCD]'
                      : 'text-[#78350F] bg-[#FEF9EC] border-[#F5E0A3]'
                  }`}
                >
                  {item.done ? (
                    <CheckCircle2 size={14} className="text-[#1B5E3F] shrink-0" />
                  ) : (
                    <Circle size={14} className="text-[#D97706] shrink-0" />
                  )}
                  <span className={item.done ? 'font-medium' : 'font-semibold'}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-5">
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
                  value={categories.includes(draft.category) ? draft.category : 'Other Services'}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {!categories.includes(draft.category) && draft.category && (
                  <p className="text-[11px] text-[#5E6266] mt-1">
                    Custom category &ldquo;{draft.category}&rdquo; is mapped under{' '}
                    <strong>Other Services</strong> to keep directory categories fixed.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email address</label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  placeholder="name@gmail.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
                {draft.email.trim().length > 0 &&
                  (() => {
                    const check = validateEmailAddress(draft.email, { required: false });
                    return !check.valid && check.error ? (
                      <p className="text-[11px] font-medium text-[#B91C1C] mt-1">{check.error}</p>
                    ) : null;
                  })()}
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
                <label className="block text-sm font-medium mb-1">Years of experience</label>
                <input
                  type="number"
                  min={0}
                  value={draft.yearsExperience}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      yearsExperience: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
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

            {/* Selection-based Working Hours + Public Holidays + Special Occasions */}
            <WorkingHoursEditor
              workingHours={draft.workingHours}
              workingSchedule={draft.workingSchedule}
              specialOccasions={draft.specialOccasions}
              publicHolidayPolicy={draft.publicHolidayPolicy}
              onChange={(patch) =>
                setDraft({
                  ...draft,
                  workingHours: patch.workingHours,
                  workingSchedule: patch.workingSchedule,
                  specialOccasions: patch.specialOccasions,
                  publicHolidayPolicy: patch.publicHolidayPolicy,
                })
              }
            />

            {/* Stackable 3-part Qualifications */}
            <QualificationsEditor
              qualifications={draft.qualificationsList || []}
              onChange={handleQualificationsListChange}
            />

            {/* Contact Channels, Available Hours & Website */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-[#181A1B]">
                  Contact channels &amp; available hours
                </h4>
                <p className="text-xs text-[#5E6266] mt-0.5">
                  Calls and WhatsApp will automatically tell customers your available hours when
                  contacted outside this time window.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Calls &amp; WhatsApp available from
                  </label>
                  <input
                    type="time"
                    value={draft.contactStartTime || ''}
                    onChange={(e) => setDraft({ ...draft, contactStartTime: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available until
                  </label>
                  <input
                    type="time"
                    value={draft.contactEndTime || ''}
                    onChange={(e) => setDraft({ ...draft, contactEndTime: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              </div>

              {draft.idNumberMasked && (
                <div className="px-3 py-2 rounded-lg bg-[#EEF5F0] border border-[#C6DFCD] text-xs text-[#1B5E3F] font-medium inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  <span>Verified SA ID on file: {draft.idNumberMasked}</span>
                </div>
              )}

              <CustomLinksEditor
                category={draft.category}
                customLinks={resolveEditableLinks(draft.customLinks, draft.websiteUrl)}
                legacyWebsiteUrl={draft.websiteUrl}
                onChange={(nextLinks, primaryUrl) =>
                  setDraft({
                    ...draft,
                    customLinks: nextLinks,
                    websiteUrl: primaryUrl,
                  })
                }
              />

              {(draft.contactStartTime || draft.contactEndTime) && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, contactStartTime: '', contactEndTime: '' })
                  }
                  className="text-xs font-medium text-[#1B5E3F] underline cursor-pointer"
                >
                  Clear custom time window (use Working Hours / Anytime instead)
                </button>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowInAppChat !== false}
                    onChange={(e) =>
                      setDraft({ ...draft, allowInAppChat: e.target.checked })
                    }
                    className="accent-[#1B5E3F]"
                  />
                  <span>In-App Chat</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowCall !== false}
                    onChange={(e) => setDraft({ ...draft, allowCall: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Phone Call</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowWhatsApp !== false}
                    onChange={(e) =>
                      setDraft({ ...draft, allowWhatsApp: e.target.checked })
                    }
                    className="accent-[#1B5E3F]"
                  />
                  <span>WhatsApp</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowEmail !== false}
                    onChange={(e) => setDraft({ ...draft, allowEmail: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Email</span>
                </label>
              </div>

              <ContactInstructionsEditor
                value={draft.contactInstructions || ''}
                onChange={(val) => setDraft({ ...draft, contactInstructions: val })}
                userInfo={{
                  name: draft.ownerName || draft.businessName,
                  phone: draft.phone,
                  email: draft.email,
                  area: draft.serviceArea,
                  hoursLabel:
                    draft.contactStartTime && draft.contactEndTime
                      ? `${draft.contactStartTime}–${draft.contactEndTime}`
                      : draft.workingHours,
                  contextTitle: draft.businessName,
                  mode: 'service',
                }}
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
                    placeholder="082 123 4567"
                    className="min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm font-mono"
                  />
                </div>
                {(draft.phoneVerified || integrationStatus.sms.activeSmsProvider !== 'demo') && (
                  <span
                    className={`text-xs font-semibold ${
                      draft.phoneVerified ? 'text-[#1B5E3F]' : 'text-[#B45309]'
                    }`}
                  >
                    {draft.phoneVerified ? 'Phone verified' : 'Not verified yet'}
                  </span>
                )}
              </div>
              {draft.phone.trim().length > 0 &&
                (() => {
                  const check = validatePhoneNumber(draft.phone, {
                    required: false,
                    label: 'Cellphone number',
                  });
                  return !check.valid && check.error ? (
                    <p className="text-[11px] font-medium text-[#B91C1C]">{check.error}</p>
                  ) : null;
                })()}

              {integrationStatus.sms.activeSmsProvider !== 'demo' && !draft.phoneVerified && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      const phoneCheck = validatePhoneNumber(draft.phone, {
                        required: true,
                        label: 'Cellphone number',
                      });
                      if (!phoneCheck.valid) {
                        setErrorMsg(phoneCheck.error || 'Enter a valid cellphone number first.');
                        return;
                      }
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
            <ServiceCatalogEditor
              category={draft.category}
              services={draft.services}
              workPhotos={draft.workPhotos}
              onChange={(nextServices) => {
                const validIds = new Set(nextServices.map((s) => s.id));
                setDraft({
                  ...draft,
                  services: nextServices,
                  popularServiceIds: (draft.popularServiceIds || []).filter((id) =>
                    validIds.has(id)
                  ),
                });
              }}
              typedPriceList={draft.typedPriceList || ''}
              onChangeTypedPriceList={(nextText) =>
                setDraft({ ...draft, typedPriceList: nextText })
              }
              priceListAttachments={draft.priceListAttachments || []}
              onChangePriceListAttachments={(nextDocs) =>
                setDraft({ ...draft, priceListAttachments: nextDocs })
              }
            />

            {draft.services.length > 0 && (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#181A1B]">
                      Popular Services in Quick View (Pick up to 4)
                    </p>
                    <p className="text-xs text-[#5E6266]">
                      Highlight your top services first inside the Quick Summary popup.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#1B5E3F] tabular-nums">
                    {(draft.popularServiceIds || []).length}/4 selected
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {draft.services.map((srv) => {
                    const currentIds = draft.popularServiceIds || [];
                    const selected = currentIds.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          if (selected) {
                            setDraft({
                              ...draft,
                              popularServiceIds: currentIds.filter((id) => id !== srv.id),
                            });
                          } else if (currentIds.length < 4) {
                            setDraft({
                              ...draft,
                              popularServiceIds: [...currentIds, srv.id],
                            });
                          }
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                            : currentIds.length >= 4
                              ? 'bg-white text-[#9CA3AF] border-[#E5E3DC] cursor-not-allowed'
                              : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#1B5E3F]'
                        }`}
                      >
                        {selected ? '★ ' : '+ '}
                        {srv.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Separated Branding & Photos Card */}
          <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-5">
            <div>
              <h3 className="font-display font-semibold text-lg text-[#181A1B]">
                Logo, Cover Banner &amp; Optional Showcase Gallery
              </h3>
              <p className="text-xs text-[#5E6266]">
                Each photo uploads cleanly with Auto-Adjust, custom avatar shapes, cover banner
                Auto-Borders, and batch upload support.
              </p>
            </div>

            {/* Profile Photo / Logo */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <ProviderAvatar
                    src={draft.profilePhoto}
                    name={draft.businessName}
                    sizeClass="w-16 h-16"
                    shape={draft.avatarShape}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#181A1B]">
                      Business Logo / Profile Photo
                    </p>
                    <p className="text-xs text-[#5E6266]">
                      Custom shape avatar shown beside your business name
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#181A1B] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload size={15} />
                    <span>Upload &amp; crop photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUploadWithCrop(e, 'profile')}
                      className="hidden"
                    />
                  </label>
                  {draft.profilePhoto && !draft.profilePhoto.startsWith('avatar:') && (
                    <button
                      type="button"
                      onClick={() =>
                        setCropSession({ imageSrc: draft.profilePhoto, mode: 'profile' })
                      }
                      className="min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal size={14} />
                      <span>Adjust</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-[#ECEAE3] flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#5E6266] mr-1">Avatar shape:</span>
                {AVATAR_SHAPE_OPTIONS.map((opt) => {
                  const active = (draft.avatarShape || 'rounded') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, avatarShape: opt.id })}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                          : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cover Banner */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImageIcon size={16} className="text-[#1B5E3F]" />
                  <span className="text-sm font-semibold text-[#181A1B]">
                    Cover Banner Image (Optional)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload size={14} />
                    <span>{draft.coverPhoto ? 'Replace cover' : 'Upload & crop cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUploadWithCrop(e, 'cover')}
                      className="hidden"
                    />
                  </label>
                  {draft.coverPhoto && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setCropSession({ imageSrc: draft.coverPhoto || '', mode: 'cover' })
                        }
                        className="min-h-[38px] px-3 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal size={13} />
                        <span>Presets &amp; Auto-Borders</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, coverPhoto: '' })}
                        aria-label="Delete cover image"
                        className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {draft.coverPhoto && (
                draft.coverFitMode === 'contain_border' ? (
                  <div className="h-32 w-full rounded-xl border border-black/10 bg-[#181A1B] relative overflow-hidden flex items-center justify-center">
                    <img
                      src={draft.coverPhoto}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
                    />
                    <img
                      src={draft.coverPhoto}
                      alt="Business cover preview"
                      referrerPolicy="no-referrer"
                      className="relative z-10 max-w-full max-h-full object-contain p-1.5"
                    />
                  </div>
                ) : (
                  <img
                    src={draft.coverPhoto}
                    alt="Business cover preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-32 object-cover rounded-xl border border-black/10"
                  />
                )
              )}
            </div>

            {/* Optional Work Gallery */}
            <div className="space-y-2 pt-1">
              <p className="text-sm font-semibold text-[#181A1B]">
                Past Work Showcase Gallery ({draft.workPhotos.length} photos · Optional)
              </p>
              <CategorizedPhotosEditor
                category={draft.category}
                services={draft.services}
                workPhotos={draft.workPhotos}
                samplePresets={SAMPLE_WORK_PRESETS}
                onUpdatePhotos={(nextPhotos) => setDraft({ ...draft, workPhotos: nextPhotos })}
                onUploadWorkFile={handleWorkPhotoFileUploadWithCrop}
                onUploadWorkFilesBatch={handleWorkPhotoBatchUpload}
                onCropWorkPhoto={(photoId, currentUrl) =>
                  setCropSession({ imageSrc: currentUrl, mode: 'work', photoId })
                }
              />

              <label className="mt-2 flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs sm:text-sm text-[#181A1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showRecentWorkInQuickView !== false}
                  onChange={(e) =>
                    setDraft({ ...draft, showRecentWorkInQuickView: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1B5E3F]"
                />
                <span>
                  Show up to 3 &ldquo;Recent work&rdquo; photos inside your Quick View popup
                </span>
              </label>
            </div>
          </div>

          {/* MANAGE SECTIONS EDITOR */}
          <ProfileSectionsEditor
            draft={draft}
            reviews={reviews}
            onChange={(nextDraft) => setDraft(nextDraft)}
            onOpenPublicPreview={() => setShowPublicPreview(true)}
          />

          {/* Itemized Save Diagnostics Box */}
          {diagnosticReport && (
            <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <p className="font-semibold text-sm">
                    Could not save profile changes — specific reasons:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm">
                    {diagnosticReport.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  {diagnosticReport.technicalDetails && (
                    <p className="text-[11px] font-mono bg-white/75 px-2.5 py-1.5 rounded-lg border border-[#FECACA] break-all">
                      {diagnosticReport.technicalDetails}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={saveDraftProfileToCloud}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>Retry Save</span>
                </button>
                <a
                  href={buildSupportMailtoHref(draft.businessName, diagnosticReport)}
                  className="min-h-[38px] px-3.5 rounded-lg bg-white border border-[#FECACA] text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <LifeBuoy size={13} />
                  <span>Contact Customer Support</span>
                </a>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-base cursor-pointer"
            >
              {busy ? 'Saving to cloud...' : 'Save profile changes'}
            </button>
            <button
              type="button"
              onClick={() => setShowPublicPreview(true)}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-[#181A1B] bg-white hover:bg-[#FAF9F6] text-[#181A1B] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Eye size={17} />
              <span>Preview public profile</span>
            </button>
          </div>

          {onDeleteProvider && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FEF2F2]/60 border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={19} className="text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-display font-bold text-sm sm:text-base text-[#991B1B]">
                    Permanently Delete Business Profile
                  </h4>
                  <p className="text-xs text-[#7F1D1D] mt-0.5 leading-relaxed">
                    Made a mistake or closing this listing? Permanently remove{' '}
                    <strong>{provider.businessName}</strong> from 8420 Pages. This cannot be undone.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openDeleteBusinessModal}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Trash2 size={15} />
                <span>Delete Business</span>
              </button>
            </div>
          )}
        </form>
      )}

      {deleteBusinessModalOpen && provider && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmDeleteBusiness}
            className="bg-white rounded-2xl border border-[#E5E3DC] max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#B91C1C]">
                <AlertTriangle size={20} />
                <h3 className="font-display text-lg font-bold">
                  Confirm Permanent Business Deletion
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteBusinessModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F3F1EB] cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#42464A] leading-relaxed">
              You are about to permanently close <strong>{provider.businessName}</strong>. To prevent
              accidental deletion, enter the 5-digit safety number below and tell us why you are
              removing this business.
            </p>

            <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-center space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5E6266] block">
                Safety confirmation number
              </span>
              <span className="font-mono text-2xl font-bold tracking-widest text-[#181A1B] select-all">
                {deleteSafetyCode}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A1B] mb-1">
                Type the 5-digit number above *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={deleteSafetyInput}
                onChange={(e) => setDeleteSafetyInput(e.target.value.replace(/\D/g, '').slice(0, 5))}
                placeholder="Enter 5-digit safety number"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#181A1B] mb-1">
                Reason for closing this business *
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="e.g. Duplicate listing created by mistake / Business closed"
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>

            {deleteBusinessError && (
              <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] px-3 py-2 rounded-lg border border-[#FECACA]">
                {deleteBusinessError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteBusinessModalOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#D4D0C5] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingBusiness}
                className="min-h-[42px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {deletingBusiness ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: PAYMENT GATE (ONE-OFF / RECURRING WITH DAY / MULTI-MONTH ADVANCE) */}
      {tab === 'subscription' && (
        <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 space-y-5 max-w-2xl">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#5E6266]">
                Monthly Listing Subscription · South African ZAR billing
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

          <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] text-sm space-y-1.5">
            <p>
              <span className="text-[#5E6266]">Current period ends:</span>{' '}
              <strong className="tabular-nums">{provider.subscriptionEndsAt || '—'}</strong>
            </p>
            <p className="text-xs text-[#6B7075]">
              Active payment gateway:{' '}
              <strong>
                {integrationStatus.payments.activeGateway === 'demo'
                  ? 'Sandbox Demo (add Paystack, PayFast, or Yoco keys to accept real ZAR cards & EFT)'
                  : integrationStatus.payments.activeGateway.toUpperCase()}
              </strong>
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#181A1B]">Select payment plan</p>

            <label
              className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer ${
                subPlanType === 'one_off'
                  ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                  : 'border-[#E5E3DC] bg-white'
              }`}
            >
              <input
                type="radio"
                name="subPlanType"
                checked={subPlanType === 'one_off'}
                onChange={() => setSubPlanType('one_off')}
                className="mt-1 accent-[#1B5E3F]"
              />
              <div className="flex-1 flex items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold text-[#181A1B]">One-Off Payment (1 Month)</span>
                  <span className="block text-xs text-[#5E6266]">Does not auto-renew.</span>
                </div>
                <strong className="text-[#1B5E3F] tabular-nums">R{monthlyPriceZar}</strong>
              </div>
            </label>

            <div
              onClick={() => setSubPlanType('monthly_recurring')}
              className={`p-3.5 rounded-xl border space-y-2.5 cursor-pointer ${
                subPlanType === 'monthly_recurring'
                  ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                  : 'border-[#E5E3DC] bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="radio"
                  name="subPlanType"
                  checked={subPlanType === 'monthly_recurring'}
                  onChange={() => setSubPlanType('monthly_recurring')}
                  className="mt-1 accent-[#1B5E3F]"
                />
                <div className="flex-1 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-semibold text-[#181A1B]">
                      Monthly Recurring Subscription
                    </span>
                    <span className="block text-xs text-[#5E6266]">
                      Bills R{monthlyPriceZar} today, then automatically on the same day each month.
                    </span>
                  </div>
                  <strong className="text-[#1B5E3F] tabular-nums">R{monthlyPriceZar}/mo</strong>
                </div>
              </div>
              {subPlanType === 'monthly_recurring' && (
                <div
                  className="ml-6 space-y-2.5 pt-2 border-t border-[#C6DFCD]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="space-y-1.5 text-xs">
                    <label
                      htmlFor="dash-recurring-duration"
                      className="font-semibold text-[#181A1B] inline-flex items-center gap-1"
                    >
                      <CalendarDays size={13} className="text-[#1B5E3F]" />
                      <span>How long should it auto-renew?</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { value: 1, label: 'Ongoing' },
                        { value: 3, label: '3 mo' },
                        { value: 6, label: '6 mo' },
                        { value: 12, label: '12 mo' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setSubRecurringMonths(opt.value)}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            subRecurringMonths === opt.value
                              ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                              : 'bg-white border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                      <select
                        id="dash-recurring-duration"
                        aria-label="Choose custom auto-renewal duration"
                        value={subRecurringMonths}
                        onChange={(e) => setSubRecurringMonths(Number(e.target.value))}
                        className="min-h-[32px] px-2 rounded-lg border border-[#D4D0C5] bg-white font-semibold text-xs"
                      >
                        <option value={1}>Ongoing (until cancelled)</option>
                        {Array.from({ length: 23 }, (_, idx) => idx + 2).map((m) => (
                          <option key={m} value={m}>
                            {m} months total
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="text-xs text-[#7F1D1D] bg-[#FEF2F2] border border-[#FECACA] p-2.5 rounded-lg flex items-start gap-2">
                    <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
                    <p>
                      <strong>Auto-Renewal Notice:</strong> Bills{' '}
                      <strong>R{monthlyPriceZar} today</strong>, then automatically on day{' '}
                      {subBillingDay} each month{' '}
                      {subRecurringMonths >= 2
                        ? `for ${subRecurringMonths} monthly payments total, then stops automatically.`
                        : 'until cancelled.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div
              onClick={() => setSubPlanType('multi_month')}
              className={`p-3.5 rounded-xl border space-y-2.5 cursor-pointer ${
                subPlanType === 'multi_month'
                  ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                  : 'border-[#E5E3DC] bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="radio"
                  name="subPlanType"
                  checked={subPlanType === 'multi_month'}
                  onChange={() => setSubPlanType('multi_month')}
                  className="mt-1 accent-[#1B5E3F]"
                />
                <div className="flex-1 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-semibold text-[#181A1B]">
                      Custom Advance Range (Upfront)
                    </span>
                    <span className="block text-xs text-[#5E6266]">
                      Pay for {subMonths} months upfront at once.
                    </span>
                  </div>
                  <strong className="text-[#1B5E3F] tabular-nums">
                    R{monthlyPriceZar * subMonths}
                  </strong>
                </div>
              </div>
              {subPlanType === 'multi_month' && (
                <div
                  className="ml-6 p-2.5 rounded-lg bg-white border border-[#C6DFCD] space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Months upfront: {subMonths}</span>
                    <select
                      value={subMonths}
                      onChange={(e) => setSubMonths(Number(e.target.value))}
                      className="min-h-[32px] px-2 rounded border border-[#D4D0C5]"
                    >
                      {Array.from({ length: 23 }, (_, i) => i + 2).map((m) => (
                        <option key={m} value={m}>
                          {m} months (R{m * monthlyPriceZar})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={24}
                    value={subMonths}
                    onChange={(e) => setSubMonths(Number(e.target.value))}
                    className="w-full accent-[#1B5E3F]"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowSubTermsModal(true)}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm cursor-pointer"
            >
              Review Terms &amp; Pay R
              {subPlanType === 'multi_month' ? monthlyPriceZar * subMonths : monthlyPriceZar}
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

      {/* Crop & Terms Modals for Dashboard */}
      {cropSession && draft && (
        <ImageCropModal
          imageSrc={cropSession.imageSrc}
          mode={cropSession.mode}
          businessName={draft.businessName || draft.ownerName}
          initialShape={draft.avatarShape || 'rounded'}
          initialCoverFitMode={draft.coverFitMode || 'cover'}
          initialCoverPreset={draft.coverAspectPreset || 'facebook'}
          onCancel={() => setCropSession(null)}
          onApply={handleApplyCroppedImage}
        />
      )}

      <PaymentTermsModal
        open={showSubTermsModal}
        businessName={provider.businessName}
        planType={subPlanType}
        months={
          subPlanType === 'multi_month'
            ? subMonths
            : subPlanType === 'monthly_recurring'
            ? subRecurringMonths
            : 1
        }
        billingDayOfMonth={subBillingDay}
        monthlyPriceZar={monthlyPriceZar}
        totalAmountZar={
          subPlanType === 'multi_month' ? monthlyPriceZar * subMonths : monthlyPriceZar
        }
        onCancel={() => setShowSubTermsModal(false)}
        onAcceptAndPay={async () => {
          setShowSubTermsModal(false);
          const planMonths =
            subPlanType === 'multi_month'
              ? subMonths
              : subPlanType === 'monthly_recurring'
              ? subRecurringMonths
              : 1;
          const totalAmountZar =
            subPlanType === 'multi_month' ? monthlyPriceZar * subMonths : monthlyPriceZar;
          const acceptedAt = new Date().toISOString();
          const billingPlan: SubscriptionBillingPlan = {
            planType: subPlanType,
            months: planMonths,
            ...(subPlanType === 'monthly_recurring' ? { billingDayOfMonth: subBillingDay } : {}),
            totalAmountZar,
            acceptedTermsAt: acceptedAt,
          };
          const termsConsent: TermsConsentRecord = {
            accepted: true,
            acceptedAt,
            version: '2026-v1',
            signerName: provider.ownerName || 'Business Owner',
            businessName: provider.businessName || 'Local Business',
            planType: subPlanType,
            months: planMonths,
            ...(subPlanType === 'monthly_recurring' ? { billingDayOfMonth: subBillingDay } : {}),
            totalAmountZar,
            summary: `Accepted 8420 Pages billing & no-refund terms (${subPlanType}, ${planMonths}mo, R${totalAmountZar})`,
          };
          setBusy(true);
          setErrorMsg('');
          try {
            await onSaveProfile(provider.id, {
              subscriptionPlan: billingPlan,
              termsConsent,
            });
            await onActivateCheckout(provider, 'auto', billingPlan, termsConsent);
            setFeedback('Subscription activated!');
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
          } finally {
            setBusy(false);
          }
        }}
      />
        </div>
      )}

      {/* CATEGORY 2: SELL A PRODUCT */}
      {portalCategory === 'product' && (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-[#E5E3DC] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#1B5E3F]">
                  Free Postmasburg Buy &amp; Sell
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#181A1B]">
                  Sell a Product in 8420
                </h2>
                <p className="text-sm text-[#5E6266] mt-0.5">
                  List new or secondhand tools, appliances, furniture, baked goods, or solar gear
                  with zero listing fees.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSellModal}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus size={18} />
                <span>Post a Product for Free</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#F0EEE8]">
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <span className="text-xs text-[#5E6266] block">Your products</span>
                <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
                  {myProducts.length}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <span className="text-xs text-[#5E6266] block">Currently available</span>
                <span className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
                  {availableMyProducts}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <span className="text-xs text-[#5E6266] block">Marked sold</span>
                <span className="font-display text-2xl font-bold text-[#181A1B] tabular-nums">
                  {soldMyProducts}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3]">
                <span className="text-xs text-[#5E6266] block">Listing cost</span>
                <span className="font-display text-2xl font-bold text-[#1B5E3F]">R0</span>
              </div>
            </div>
          </section>

          {feedback && (
            <div className="p-3.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] text-sm font-medium text-[#1B5E3F]">
              {feedback}
            </div>
          )}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C] flex items-start gap-2.5">
              <AlertTriangle size={17} className="text-[#DC2626] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {myProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center mx-auto">
                <Tag size={22} />
              </div>
              <h3 className="font-display text-lg font-bold text-[#181A1B]">
                You haven’t listed any products yet
              </h3>
              <p className="text-sm text-[#5E6266] max-w-md mx-auto">
                Post items directly from here and they appear immediately in the Buy &amp; Sell
                marketplace for everyone in Postmasburg.
              </p>
              <button
                type="button"
                onClick={onOpenSellModal}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={16} />
                <span>Post Your First Product</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] divide-y divide-[#ECEAE3] overflow-hidden">
              {myProducts.map((prod) => {
                const isBusy = productBusyId === prod.id;
                const confirmingDelete = confirmDeleteProductId === prod.id;
                const isSold = prod.status === 'sold';
                const thumb = prod.photos[0] || '';
                return (
                  <div
                    key={prod.id}
                    className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(prod)}
                      className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer group"
                    >
                      <div className="w-16 h-16 sm:w-20 sm:h-16 rounded-xl bg-[#EFECE6] border border-[#E5E3DC] overflow-hidden shrink-0 relative">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={prod.title}
                            className={`w-full h-full object-cover ${
                              isSold ? 'opacity-65 grayscale-[30%]' : ''
                            }`}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#6B7075]">
                            <Camera size={18} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-bold text-sm sm:text-base text-[#181A1B] group-hover:text-[#1B5E3F] truncate">
                            {prod.title}
                          </h3>
                          {isSold ? (
                            <span className="px-2 py-0.5 rounded-md bg-[#DC2626] text-white text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                              SOLD
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#1B5E3F] text-[10px] font-bold uppercase tracking-wide shrink-0">
                              Available
                            </span>
                          )}
                          {prod.hiddenFromPublic && (
                            <span className="px-2 py-0.5 rounded-md bg-[#FEF9EC] border border-[#F5E0A3] text-[#78350F] text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                              <EyeOff size={10} />
                              Sold History Only
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-baseline gap-2 text-xs sm:text-sm">
                          {!isSold &&
                            prod.previousPriceZar !== undefined &&
                            prod.previousPriceZar > 0 &&
                            prod.previousPriceZar !== prod.priceZar && (
                              <span className="text-xs text-[#6B7075] line-through tabular-nums">
                                {formatZarPrice(prod.previousPriceZar)}
                              </span>
                            )}
                          <span
                            className={`font-display font-bold tabular-nums ${
                              isSold ? 'line-through text-[#6B7075]' : 'text-[#1B5E3F]'
                            }`}
                          >
                            {formatZarPrice(prod.priceZar)}
                          </span>
                          {isSold && (
                            <span className="text-xs font-extrabold text-[#DC2626]">SOLD!</span>
                          )}
                          <span className="text-xs text-[#5E6266] truncate">
                            · {prod.category} · {prod.condition} · {prod.area} · {prod.createdAt}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div
                      className="flex flex-wrap items-center gap-1.5 shrink-0 text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(prod)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#181A1B] font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </button>

                      {onEditProduct && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onEditProduct(prod)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#181A1B] bg-[#181A1B] hover:bg-[#1B5E3F] hover:border-[#1B5E3F] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={12} />
                          <span>Edit Ad</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setProductBusyId(prod.id);
                          setErrorMsg('');
                          try {
                            await onToggleProductSold(prod);
                            setFeedback(
                              prod.status === 'sold'
                                ? `"${prod.title}" marked as available.`
                                : `"${prod.title}" marked as sold.`
                            );
                          } catch (err) {
                            setErrorMsg(
                              err instanceof Error
                                ? err.message
                                : 'Could not update product status.'
                            );
                          } finally {
                            setProductBusyId(null);
                          }
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#181A1B] font-semibold text-[#181A1B] cursor-pointer"
                      >
                        {prod.status === 'sold' ? 'Mark Available' : 'Mark Sold'}
                      </button>

                      {isSold && onToggleProductHidden && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setProductBusyId(prod.id);
                            setErrorMsg('');
                            try {
                              await onToggleProductHidden(prod);
                              setFeedback(
                                prod.hiddenFromPublic
                                  ? `"${prod.title}" is now visible in public Buy & Sell history again.`
                                  : `"${prod.title}" is now kept only in your Seller Portal Sold History.`
                              );
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error
                                  ? err.message
                                  : 'Could not update listing visibility.'
                              );
                            } finally {
                              setProductBusyId(null);
                            }
                          }}
                          className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
                          title={
                            prod.hiddenFromPublic
                              ? 'Show publicly in Buy & Sell'
                              : 'Hide from public Buy & Sell and keep in backend Sold History'
                          }
                        >
                          {prod.hiddenFromPublic ? <Eye size={13} /> : <EyeOff size={13} />}
                          <span>{prod.hiddenFromPublic ? 'Show Public' : 'History Only'}</span>
                        </button>
                      )}

                      {!confirmingDelete ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteProductId(prod.id)}
                          aria-label={`Delete ${prod.title}`}
                          className="min-h-[36px] px-2.5 rounded-lg border border-[#E5E3DC] bg-white hover:border-[#B91C1C] text-[#B91C1C] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setProductBusyId(prod.id);
                              setErrorMsg('');
                              try {
                                await onDeleteProduct(prod.id);
                                setConfirmDeleteProductId(null);
                                setFeedback(`"${prod.title}" removed.`);
                              } catch (err) {
                                setErrorMsg(
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not delete product.'
                                );
                              } finally {
                                setProductBusyId(null);
                              }
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#B91C1C] text-white font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteProductId(null)}
                            className="min-h-[36px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-[#5E6266] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LIVE DRAFT PUBLIC PROFILE PREVIEW MODAL */}
      {showPublicPreview && draft && (
        <div
          className="fixed inset-0 z-50 bg-[#F9F9F7] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Preview public profile"
        >
          <div className="sticky top-0 z-20 bg-[#181A1B] text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <Eye size={18} className="text-[#6EE7B7] shrink-0" />
              <span>
                <strong>Public Profile Preview</strong> — Hidden and empty sections are removed
                automatically. Remember to save when finished.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPublicPreview(false)}
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-white text-[#181A1B] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X size={16} />
              <span>Back to Editor</span>
            </button>
          </div>

          <div className="p-4 sm:p-8">
            <ProviderProfilePage
              isPreview={true}
              provider={draft}
              reviews={reviews}
              requests={requests}
              customer={{
                id: 'preview-visitor',
                uid: 'preview-visitor',
                name: 'Postmasburg Visitor',
                area: 'Postmasburg Town Centre',
                phone: '',
                email: '',
              }}
              onBack={() => setShowPublicPreview(false)}
              onContactInApp={() => {}}
              onSendRequest={async () => {}}
              onReportReview={async () => {}}
              onFlagProvider={() => {}}
            />
          </div>
        </div>
      )}
    </div>
  );
};
