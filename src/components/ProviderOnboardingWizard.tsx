import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  CreditCard,
  Eye,
  Image as ImageIcon,
  LifeBuoy,
  LogIn,
  Pencil,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BanAppeal,
  BanRecord,
  IntegrationStatus,
  PortfolioPhoto,
  ProviderProfile,
  QualificationItem,
  SubscriptionBillingPlan,
  SubscriptionBillingPlanType,
  TermsConsentRecord,
} from '../types';
import { sha256Hex, validateSouthAfricanId } from '../utils/saIdValidator';
import {
  evaluateProfileCompleteness,
  ProfileCheckKey,
} from '../utils/profileCompleteness';
import { checkProhibitedContent } from '../utils/contentModeration';
import { compressImageDataUrl, readFileAsDataUrl } from '../utils/attachmentHelpers';
import {
  applyQualificationsToSections,
  formatQualificationSummary,
  getDefaultProfileSections,
} from '../utils/profileSections';
import {
  DEFAULT_WORKING_SCHEDULE,
  formatWorkingScheduleSummary,
} from '../utils/workingSchedule';
import {
  buildSupportMailtoHref,
  collectProviderSaveValidationErrors,
  diagnoseCloudSaveError,
  SaveDiagnosticReport,
} from '../utils/saveDiagnostics';
import { AVATAR_SHAPE_OPTIONS, ProviderAvatar } from './PortfolioVisual';
import { CategorizedPhotosEditor, ServiceCatalogEditor } from './ProviderCatalogEditor';
import { WorkingHoursEditor } from './WorkingHoursEditor';
import { QualificationsEditor } from './QualificationsEditor';
import { CustomLinksEditor, resolveEditableLinks } from './CustomLinksEditor';
import { BanNoticeCard } from './BanNoticeCard';
import { ImageCropApplyMeta, ImageCropModal, ImageCropMode } from './ImageCropModal';
import { PaymentTermsModal } from './PaymentTermsModal';
import { WaveLoader } from './WaveLoader';
import { ContactInstructionsEditor } from './ContactInstructionsEditor';
import { BusinessListingPreview } from './BusinessListingPreview';
import { validateEmailAddress, validatePhoneNumber } from '../utils/contactValidation';

interface ProviderOnboardingWizardProps {
  categories: string[];
  monthlyPriceZar: number;
  existingProviders?: ProviderProfile[];
  isSignedIn: boolean;
  userUid?: string | null;
  userEmail: string;
  userName: string;
  integrationStatus: IntegrationStatus;
  activeBan?: BanRecord | null;
  banAppeals?: BanAppeal[];
  onSubmitBanAppeal?: (payload: {
    ban: BanRecord;
    message: string;
    phone?: string;
  }) => Promise<void>;
  onCheckBanForSignup?: (opts: {
    phone?: string;
    email?: string;
    idNumber?: string;
  }) => Promise<BanRecord | null>;
  onSignIn: () => Promise<void>;
  onCancel: () => void;
  onBackToHome?: () => void;
  onCompleteSignup: (providerData: Partial<ProviderProfile>) => Promise<ProviderProfile>;
  onActivateCheckout: (
    provider: ProviderProfile,
    gateway: 'paystack' | 'payfast' | 'yoco' | 'auto',
    billingPlan?: SubscriptionBillingPlan,
    termsConsent?: TermsConsentRecord
  ) => Promise<void>;
}

const DEMO_WORK_OPTIONS = [
  { url: 'svg:plumbing-pipes', label: 'Plumbing / maintenance sample' },
  { url: 'svg:bakery-cake', label: 'Bakery cake sample' },
  { url: 'svg:bakery-cupcakes', label: 'Bakery cupcakes sample' },
  { url: 'svg:bakery-muffins', label: 'Bakery muffins sample' },
  { url: 'svg:bakery-bread', label: 'Bakery bread sample' },
  { url: 'svg:electrical-solar', label: 'Electrical / solar sample' },
  { url: 'svg:mechanic-diagnostic', label: 'Mechanical / workshop sample' },
  { url: 'svg:garden-irrigation', label: 'Garden / outdoor sample' },
  { url: 'svg:cleaning-kitchen', label: 'Cleaning / home care sample' },
  { url: 'svg:tutor-desk', label: 'Tutoring / lessons sample' },
  { url: 'svg:beauty-hair', label: 'Beauty / hair sample' },
];

type WizardStep = 1 | 2 | 3 | 4 | 5;

interface DraftSnapshot {
  step: WizardStep;
  form: ProviderProfile;
  customCategory: string;
  billingPlanType: SubscriptionBillingPlanType;
  billingMonths: number;
  recurringMonths?: number;
  billingDayOfMonth: number;
  updatedAt: string;
}

const DRAFT_STORAGE_PREFIX = '8420_onboarding_draft_v2_';

function getDefaultInitialAvatar(businessName: string, ownerName: string): string {
  const letters = (businessName || ownerName || '84')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return `avatar:${letters || '84'}:#1B5E3F`;
}

function createInitialForm(userName: string, userEmail: string, defaultCategory: string): ProviderProfile {
  return {
    id: 'draft',
    ownerUid: 'draft',
    businessName: '',
    ownerName: userName || '',
    category: defaultCategory,
    description: '',
    services: [],
    serviceArea: 'Postmasburg Town & surrounding areas',
    workingHours: formatWorkingScheduleSummary(DEFAULT_WORKING_SCHEDULE),
    workingSchedule: DEFAULT_WORKING_SCHEDULE,
    specialOccasions: [],
    publicHolidayPolicy: {
      enabled: false,
      mode: 'closed',
      openTime: '09:00',
      closeTime: '13:00',
      note: '',
    },
    phone: '',
    phoneVerified: false,
    email: userEmail || '',
    profilePhoto: getDefaultInitialAvatar('', userName),
    avatarShape: 'rounded',
    coverPhoto: '',
    coverFitMode: 'cover',
    coverAspectPreset: 'facebook',
    workPhotos: [],
    popularServiceIds: [],
    showRecentWorkInQuickView: true,
    typedPriceList: '',
    priceListAttachments: [],
    yearsExperience: 3,
    qualifications: '',
    qualificationsList: [],
    approvalStatus: 'pending',
    subscriptionStatus: 'expired',
    subscriptionEndsAt: '',
    profileViews: 0,
    requestsReceived: 0,
    joinedAt: '',
    contactStartTime: '08:00',
    contactEndTime: '17:00',
    allowInAppChat: true,
    allowCall: true,
    allowWhatsApp: true,
    allowEmail: true,
    contactInstructions: '',
    websiteUrl: '',
  };
}

function normalizeZaPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('27') && digits.length >= 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export const ProviderOnboardingWizard: React.FC<ProviderOnboardingWizardProps> = ({
  categories,
  monthlyPriceZar,
  existingProviders = [],
  isSignedIn,
  userUid,
  userEmail,
  userName,
  integrationStatus,
  activeBan = null,
  banAppeals = [],
  onSubmitBanAppeal,
  onCheckBanForSignup,
  onSignIn,
  onCancel,
  onBackToHome,
  onCompleteSignup,
  onActivateCheckout,
}) => {
  const draftKey = `${DRAFT_STORAGE_PREFIX}${userUid || 'guest'}`;
  const guestDraftKey = `${DRAFT_STORAGE_PREFIX}guest`;

  const [step, setStep] = useState<WizardStep>(1);
  const [smsSent, setSmsSent] = useState(false);
  const [smsDemoCode, setSmsDemoCode] = useState('');
  const [smsNotice, setSmsNotice] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [smsError, setSmsError] = useState('');
  const [smsBusy, setSmsBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittingProgress, setSubmittingProgress] = useState(0);
  const [diagnosticReport, setDiagnosticReport] = useState<SaveDiagnosticReport | null>(null);
  const [createdProvider, setCreatedProvider] = useState<ProviderProfile | null>(null);
  const [copiedDetails, setCopiedDetails] = useState(false);

  // Ephemeral plaintext SA ID (kept strictly in memory, never stored)
  const [saIdInput, setSaIdInput] = useState('');
  const [signupBanBlock, setSignupBanBlock] = useState<BanRecord | null>(null);
  const [checkingBan, setCheckingBan] = useState(false);

  const [form, setForm] = useState<ProviderProfile>(() =>
    createInitialForm(userName, userEmail, categories[0] || 'Plumbing')
  );
  const [customCategory, setCustomCategory] = useState('');
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [stepError, setStepError] = useState('');
  const [stepWarningAckStep, setStepWarningAckStep] = useState<WizardStep | null>(null);
  const [highlightedMissingKeys, setHighlightedMissingKeys] = useState<ProfileCheckKey[]>([]);
  const [shakeTrigger, setShakeTrigger] = useState(0);

  // Auto-save draft state
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('8420_onboarding_autosave_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string>('');
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(false);
  const [hydratedDraftKey, setHydratedDraftKey] = useState<string>('');

  // Payment Gate billing selection state
  const [billingPlanType, setBillingPlanType] =
    useState<SubscriptionBillingPlanType>('monthly_recurring');
  const [billingMonths, setBillingMonths] = useState<number>(10);
  // 1 = ongoing until cancelled; 2..24 = fixed number of monthly auto-renewals via Paystack
  const [recurringMonths, setRecurringMonths] = useState<number>(1);
  const billingDayOfMonth = Math.min(28, Math.max(1, new Date().getDate()));
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Interactive image cropper modal state
  const [cropSession, setCropSession] = useState<{
    imageSrc: string;
    mode: ImageCropMode;
    photoId?: string;
    caption?: string;
    subCategory?: string;
  } | null>(null);

  // Hydrate saved draft once per user key (falling back to guest draft if user just signed in)
  useEffect(() => {
    if (hydratedDraftKey === draftKey) return;
    try {
      const raw =
        localStorage.getItem(draftKey) ||
        (draftKey !== guestDraftKey ? localStorage.getItem(guestDraftKey) : null);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DraftSnapshot>;
        if (parsed.form) {
          setForm((prev) => ({
            ...prev,
            ...parsed.form,
            ownerName: parsed.form?.ownerName || userName || prev.ownerName,
            email: parsed.form?.email || userEmail || prev.email,
          }));
          if (parsed.step && [1, 2, 3, 4, 5].includes(parsed.step)) {
            setStep(parsed.step as WizardStep);
          }
          if (typeof parsed.customCategory === 'string') {
            setCustomCategory(parsed.customCategory);
          }
          if (parsed.billingPlanType) {
            setBillingPlanType(parsed.billingPlanType);
          }
          if (typeof parsed.billingMonths === 'number') {
            setBillingMonths(Math.max(2, Math.min(24, parsed.billingMonths)));
          }
          if (typeof parsed.recurringMonths === 'number') {
            setRecurringMonths(Math.max(1, Math.min(24, Math.round(parsed.recurringMonths))));
          }
          if (parsed.updatedAt) {
            setLastDraftSavedAt(parsed.updatedAt);
          }
          setRestoredDraftNotice(true);
        }
      }
    } catch {
      // Ignore malformed draft
    }
    setHydratedDraftKey(draftKey);
  }, [draftKey, guestDraftKey, hydratedDraftKey, userName, userEmail]);

  // Keep user details synced when Google Sign-In completes
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      ownerName: prev.ownerName || userName || '',
      email: prev.email || userEmail || '',
    }));
  }, [userName, userEmail]);

  const saIdEval = useMemo(() => validateSouthAfricanId(saIdInput), [saIdInput]);

  useEffect(() => {
    let cancelled = false;
    const raw = saIdInput.trim();
    if (!raw) return;
    if (!saIdEval.valid) {
      setForm((prev) =>
        prev.idNumberHash || prev.idNumberMasked
          ? {
              ...prev,
              idNumberHash: undefined,
              idNumberMasked: undefined,
            }
          : prev
      );
      return;
    }
    sha256Hex(saIdEval.digits).then((hash) => {
      if (cancelled) return;
      setForm((prev) => ({
        ...prev,
        idNumberHash: hash,
        idNumberMasked: saIdEval.masked,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [saIdInput, saIdEval]);

  useEffect(() => {
    if (!submitting) {
      setSubmittingProgress(0);
      return;
    }
    setSubmittingProgress(18);
    const interval = window.setInterval(() => {
      setSubmittingProgress((prev) => (prev < 92 ? Math.min(92, prev + 9) : prev));
    }, 220);
    return () => window.clearInterval(interval);
  }, [submitting]);

  // Persist auto-save toggle preference
  useEffect(() => {
    try {
      localStorage.setItem('8420_onboarding_autosave_enabled', String(autoSaveEnabled));
    } catch {
      // Ignore storage error
    }
  }, [autoSaveEnabled]);

  // Debounced auto-save draft to localStorage on every edit
  useEffect(() => {
    if (!autoSaveEnabled || createdProvider || hydratedDraftKey !== draftKey) return;
    const timer = window.setTimeout(() => {
      const nowTime = new Date().toLocaleTimeString('en-ZA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const snapshot: DraftSnapshot = {
        step,
        form,
        customCategory,
        billingPlanType,
        billingMonths,
        recurringMonths,
        billingDayOfMonth,
        updatedAt: nowTime,
      };
      try {
        localStorage.setItem(draftKey, JSON.stringify(snapshot));
        setLastDraftSavedAt(nowTime);
      } catch {
        // Fallback if images exceed browser localStorage 5MB quota: save all text, schedule & qualifications cleanly
        try {
          const lightSnapshot: DraftSnapshot = {
            ...snapshot,
            form: {
              ...form,
              coverPhoto: form.coverPhoto?.startsWith('data:') ? '' : form.coverPhoto,
              workPhotos: form.workPhotos.filter((wp) => !wp.url.startsWith('data:')),
            },
          };
          localStorage.setItem(draftKey, JSON.stringify(lightSnapshot));
          setLastDraftSavedAt(`${nowTime} (text & schedule)`);
        } catch {
          // Storage full
        }
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    autoSaveEnabled,
    createdProvider,
    hydratedDraftKey,
    draftKey,
    step,
    form,
    customCategory,
    billingPlanType,
    billingMonths,
    recurringMonths,
    billingDayOfMonth,
  ]);

  const clearSavedDraft = () => {
    try {
      localStorage.removeItem(draftKey);
      localStorage.removeItem(guestDraftKey);
    } catch {
      // Ignore
    }
    setLastDraftSavedAt('');
    setRestoredDraftNotice(false);
  };

  const handleResetAllFields = () => {
    clearSavedDraft();
    setSaIdInput('');
    setSignupBanBlock(null);
    setForm(createInitialForm(userName, userEmail, categories[0] || 'Plumbing'));
    setCustomCategory('');
    setStep(1);
    setStepError('');
    setDiagnosticReport(null);
  };

  const completeness = evaluateProfileCompleteness(form);
  const resolvedCategory = form.category;
  const specialtyNote =
    form.category === 'Other Services' && customCategory.trim().length >= 2
      ? customCategory.trim().slice(0, 60)
      : '';

  const isFieldMissingHighlighted = (key: ProfileCheckKey): boolean => {
    if (!highlightedMissingKeys.includes(key)) return false;
    if (key === 'ownerName') return form.ownerName.trim().length < 1;
    const item = completeness.items.find((i) => i.key === key);
    return item ? !item.done : false;
  };

  const missingFieldClass = (key: ProfileCheckKey) =>
    isFieldMissingHighlighted(key)
      ? `border-[#DC2626] bg-[#FEF2F2]/65 ring-2 ring-[#FECACA] ${
          shakeTrigger > 0 ? 'animate-shake-field' : ''
        }`
      : 'border-[#D4D0C5]';

  const jumpToMissingField = (key: ProfileCheckKey, targetStep: WizardStep) => {
    setHighlightedMissingKeys((prev) => Array.from(new Set([...prev, key])));
    setShakeTrigger((t) => t + 1);
    setStepError('');
    setStep(targetStep);
    window.setTimeout(() => {
      const el = document.getElementById(`field-${key}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };

  const chargedMonthsCount =
    billingPlanType === 'multi_month' ? Math.max(2, Math.min(24, billingMonths)) : 1;
  const planMonthsCount =
    billingPlanType === 'multi_month'
      ? Math.max(2, Math.min(24, billingMonths))
      : billingPlanType === 'monthly_recurring'
      ? Math.max(1, Math.min(24, recurringMonths))
      : 1;
  const computedTotalZar = monthlyPriceZar * chargedMonthsCount;

  const selectedBillingPlan: SubscriptionBillingPlan = useMemo(
    () => ({
      planType: billingPlanType,
      months: planMonthsCount,
      ...(billingPlanType === 'monthly_recurring' ? { billingDayOfMonth } : {}),
      totalAmountZar: computedTotalZar,
      acceptedTermsAt: new Date().toISOString(),
    }),
    [billingPlanType, planMonthsCount, billingDayOfMonth, computedTotalZar]
  );

  const handleSendSmsOtp = async () => {
    const phoneCheck = validatePhoneNumber(form.phone, {
      required: true,
      label: 'Cellphone number',
    });
    if (!phoneCheck.valid) {
      setSmsError(phoneCheck.error || 'Please enter your South African cellphone number first.');
      return;
    }
    setSmsError('');
    setSmsBusy(true);
    try {
      const res = await fetch('/api/sms/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send SMS code.');
      setSmsSent(true);
      setSmsDemoCode(data.demoCode || '');
      setSmsNotice(data.message || 'Verification code sent.');
    } catch (err) {
      setSmsError(err instanceof Error ? err.message : 'SMS send failed.');
    } finally {
      setSmsBusy(false);
    }
  };

  const handleVerifySmsOtp = async () => {
    setSmsError('');
    setSmsBusy(true);
    try {
      const res = await fetch('/api/sms/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone, code: smsCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code.');
      setForm((prev) => ({
        ...prev,
        phone: data.normalizedPhone || prev.phone,
        phoneVerified: true,
        profilePhoto: prev.profilePhoto.startsWith('avatar:')
          ? getDefaultInitialAvatar(prev.businessName, prev.ownerName)
          : prev.profilePhoto,
      }));
    } catch (err) {
      setSmsError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSmsBusy(false);
    }
  };

  const handleOpenCropForUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'profile' | 'cover'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDiagnosticReport(null);
    setStepError('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSession({ imageSrc: dataUrl, mode });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Could not load selected image.');
    }
  };

  const handleWorkFileUploadWithCrop = async (
    file: File,
    caption: string,
    photoSubCategory: string
  ) => {
    setDiagnosticReport(null);
    setStepError('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSession({
        imageSrc: dataUrl,
        mode: 'work',
        caption: caption.trim() || file.name.replace(/\.[^.]+$/, ''),
        subCategory: photoSubCategory,
      });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleWorkFilesBatchUpload = async (
    files: File[],
    caption: string,
    photoSubCategory: string
  ) => {
    setDiagnosticReport(null);
    setStepError('');
    const newPhotos: PortfolioPhoto[] = [];
    for (let idx = 0; idx < files.length; idx += 1) {
      const file = files[idx];
      try {
        const rawUrl = await readFileAsDataUrl(file);
        const compressedUrl = await compressImageDataUrl(rawUrl, 960, 0.8);
        const baseName = file.name.replace(/\.[^.]+$/, '');
        newPhotos.push({
          id: `wp-${Date.now()}-${idx}`,
          url: compressedUrl,
          caption: caption.trim()
            ? files.length > 1
              ? `${caption.trim()} (${idx + 1})`
              : caption.trim()
            : baseName || `${photoSubCategory || 'Completed'} work`,
          subCategory: photoSubCategory,
        });
      } catch (err) {
        setStepError(
          err instanceof Error ? err.message : `Could not process image ${file.name}.`
        );
      }
    }
    if (newPhotos.length > 0) {
      setForm((prev) => ({
        ...prev,
        workPhotos: [...prev.workPhotos, ...newPhotos],
      }));
    }
  };

  const handleApplyCroppedImage = (croppedDataUrl: string, meta?: ImageCropApplyMeta) => {
    if (!cropSession) return;
    if (cropSession.mode === 'profile') {
      setForm((prev) => ({
        ...prev,
        profilePhoto: croppedDataUrl,
        ...(meta?.avatarShape ? { avatarShape: meta.avatarShape } : {}),
      }));
    } else if (cropSession.mode === 'cover') {
      setForm((prev) => ({
        ...prev,
        coverPhoto: croppedDataUrl,
        ...(meta?.coverFitMode ? { coverFitMode: meta.coverFitMode } : {}),
        ...(meta?.coverAspectPreset ? { coverAspectPreset: meta.coverAspectPreset } : {}),
      }));
    } else if (cropSession.mode === 'work') {
      if (cropSession.photoId) {
        setForm((prev) => ({
          ...prev,
          workPhotos: prev.workPhotos.map((wp) =>
            wp.id === cropSession.photoId ? { ...wp, url: croppedDataUrl } : wp
          ),
        }));
      } else {
        const photo: PortfolioPhoto = {
          id: `wp-${Date.now()}`,
          url: croppedDataUrl,
          caption: cropSession.caption || `${cropSession.subCategory || 'Completed'} work`,
          subCategory: cropSession.subCategory,
        };
        setForm((prev) => ({ ...prev, workPhotos: [...prev.workPhotos, photo] }));
      }
    }
    setCropSession(null);
  };

  const handleQualificationsChange = (nextQuals: QualificationItem[]) => {
    setForm((prev) => {
      const baseSections = Array.isArray(prev.profileSections)
        ? prev.profileSections
        : getDefaultProfileSections(prev);
      return {
        ...prev,
        qualificationsList: nextQuals,
        qualifications: formatQualificationSummary(nextQuals),
        profileSections: applyQualificationsToSections(baseSections, nextQuals),
      };
    });
  };

  const hasValidSaId = Boolean(form.idNumberHash && form.idNumberMasked) || saIdEval.valid;

  const findDuplicateReason = (): string | null => {
    const myPhone = normalizeZaPhoneDigits(form.phone || '');
    if (myPhone.length >= 9) {
      const dupPhone = existingProviders.find(
        (p) =>
          normalizeZaPhoneDigits(p.phone || '') === myPhone &&
          (!userUid || p.ownerUid !== userUid)
      );
      if (dupPhone) {
        return `This cellphone number (${form.phone}) is already linked to "${dupPhone.businessName}" on another account. Only one account per cellphone number is allowed.`;
      }
    }
    if (form.idNumberHash) {
      const dupId = existingProviders.find(
        (p) => p.idNumberHash === form.idNumberHash && (!userUid || p.ownerUid !== userUid)
      );
      if (dupId) {
        return `This South African ID number is already registered on another 8420 PAGES account (${dupId.businessName}). Duplicate accounts are blocked.`;
      }
    }
    return null;
  };

  const validateBeforeSaveOrPay = (): boolean => {
    const validationReasons = collectProviderSaveValidationErrors(form, {
      isSignedIn,
      resolvedCategory,
      requireSaId: true,
      saIdValid: hasValidSaId,
    });
    const dupReason = findDuplicateReason();
    if (dupReason) {
      validationReasons.unshift(dupReason);
    }
    if (validationReasons.length > 0) {
      setDiagnosticReport({
        summary: validationReasons[0],
        reasons: validationReasons,
        canRetry: true,
      });
      return false;
    }
    setDiagnosticReport(null);
    return true;
  };

  const handleFinishAndPay = async (
    payNow: boolean,
    gateway: 'paystack' | 'payfast' | 'yoco' | 'auto' = 'auto',
    billingPlan?: SubscriptionBillingPlan,
    termsConsent?: TermsConsentRecord
  ) => {
    setDiagnosticReport(null);
    if (!validateBeforeSaveOrPay()) return;

    setSubmitting(true);
    try {
      const cleanServices = form.services.filter(
        (s) => s.name.trim().length > 0 && s.priceRange.trim().length > 0
      );
      const baseSections = Array.isArray(form.profileSections)
        ? form.profileSections
        : getDefaultProfileSections(form);
      const syncedSections = applyQualificationsToSections(
        baseSections,
        form.qualificationsList || []
      );

      const finalQualifications =
        specialtyNote &&
        !(form.qualifications || '').toLowerCase().includes(specialtyNote.toLowerCase())
          ? form.qualifications?.trim()
            ? `${specialtyNote} · ${form.qualifications.trim()}`
            : specialtyNote
          : form.qualifications;

      const created = await onCompleteSignup({
        ...form,
        category: resolvedCategory,
        qualifications: finalQualifications,
        services: cleanServices,
        profileSections: syncedSections,
        contactInstructions: (form.contactInstructions || '').trim(),
        subscriptionStatus: 'expired',
        ...(billingPlan ? { subscriptionPlan: billingPlan } : {}),
        ...(termsConsent ? { termsConsent } : {}),
      });

      if (payNow) {
        setSubmittingProgress(75);
        await onActivateCheckout(
          created,
          gateway,
          billingPlan || selectedBillingPlan,
          termsConsent
        );
      }

      setSubmittingProgress(100);
      clearSavedDraft();
      setCreatedProvider(
        payNow
          ? {
              ...created,
              subscriptionStatus: 'active',
              ...(billingPlan ? { subscriptionPlan: billingPlan } : {}),
              ...(termsConsent ? { termsConsent } : {}),
            }
          : created
      );
    } catch (err) {
      setDiagnosticReport(diagnoseCloudSaveError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (createdProvider) {
    const isAutoApproved = createdProvider.approvalStatus === 'approved';
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#E5E3DC] p-6 md:p-8 space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center">
          <ShieldCheck size={26} />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#181A1B]">
            {isAutoApproved
              ? 'Application saved & auto-approved on 8420 Pages!'
              : 'Application saved to cloud & sent for Admin Approval'}
          </h1>
          <p className="text-sm text-[#42464A] mt-2 leading-relaxed">
            Thank you! <strong>{createdProvider.businessName}</strong> is saved to your account with{' '}
            <strong>{completeness.percent}%</strong> profile completeness.{' '}
            {isAutoApproved
              ? 'Your listing passed automated safety checks and is approved. Ensure your monthly subscription is active so Postmasburg residents see it in search.'
              : 'Please allow 0 to 3 business days for admin review and approval before officially going live in Postmasburg search.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] text-white font-semibold text-sm cursor-pointer"
        >
          Go to Provider Dashboard
        </button>
      </div>
    );
  }

  const effectiveBan = activeBan || signupBanBlock;
  if (effectiveBan && onSubmitBanAppeal) {
    return (
      <BanNoticeCard
        ban={effectiveBan}
        existingAppeals={banAppeals}
        onSubmitAppeal={onSubmitBanAppeal}
        onBack={onBackToHome || onCancel}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header + Draft Auto-save Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#5E6266]">
            Step {step} of 5 · New Business Sign-Up
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181A1B]">
            List your skill or business on 8420 Pages
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer self-start sm:self-auto"
        >
          Back
        </button>
      </div>

      {/* Auto-save Draft Status & Controls */}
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
                ? `· Last saved ${lastDraftSavedAt}`
                : '· Protects progress if you lose signal'
              : '· Off'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetAllFields}
          className="text-xs font-medium text-[#5E6266] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw size={12} />
          <span>Clear draft</span>
        </button>
      </div>

      {restoredDraftNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD] flex items-center justify-between gap-2 text-xs text-[#1B5E3F]">
          <span>
            <strong>Saved draft restored.</strong> We picked up right where you left off.
          </span>
          <button
            type="button"
            onClick={() => setRestoredDraftNotice(false)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {!isSignedIn && (
        <div className="p-4 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#181A1B]">
              Sign in with Google to save your business listing
            </p>
            <p className="text-xs text-[#5E6266]">
              Your account links your business profile, requests, and subscription securely.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181A1B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogIn size={16} />
            <span>Sign in with Google</span>
          </button>
        </div>
      )}

      {/* Live Completeness Bar */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[#42464A]">Profile completeness required before going live</span>
          <span className="tabular-nums font-semibold text-[#1B5E3F]">{completeness.percent}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[#EFECE6] overflow-hidden">
          <div
            className="h-full bg-[#1B5E3F] transition-all duration-300"
            style={{ width: `${completeness.percent}%` }}
          />
        </div>
      </div>

      {/* Edit Steps vs Interactive Business Listing Preview Switcher */}
      <div className="inline-flex rounded-xl bg-[#FAF9F6] p-1 border border-[#E5E3DC]">
        <button
          type="button"
          onClick={() => setViewMode('edit')}
          className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            viewMode === 'edit'
              ? 'bg-white text-[#181A1B] shadow-xs border border-[#E5E3DC]'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <Pencil size={14} />
          <span>Edit Steps ({step}/5)</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('preview')}
          className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            viewMode === 'preview'
              ? 'bg-[#1B5E3F] text-white shadow-xs'
              : 'text-[#5E6266] hover:text-[#181A1B]'
          }`}
        >
          <Eye size={14} />
          <span>Preview Business Listing</span>
        </button>
      </div>

      {viewMode === 'preview' ? (
        <BusinessListingPreview
          form={form}
          categories={categories}
          customCategory={customCategory}
          resolvedCategory={resolvedCategory}
          onUpdateForm={setForm}
          onUpdateCustomCategory={setCustomCategory}
          onUploadProfilePhoto={(e) => handleOpenCropForUpload(e, 'profile')}
          onUploadCoverPhoto={(e) => handleOpenCropForUpload(e, 'cover')}
          onOpenCropCover={() => setCropSession({ imageSrc: form.coverPhoto || '', mode: 'cover' })}
          onOpenCropProfile={() =>
            setCropSession({ imageSrc: form.profilePhoto || '', mode: 'profile' })
          }
          onUploadWorkFilesBatch={handleWorkFilesBatchUpload}
          onBackToStep={() => setViewMode('edit')}
          onGoToStep5={() => {
            setViewMode('edit');
            setStep(5);
          }}
        />
      ) : (
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 md:p-7 space-y-6">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#181A1B]">
              {integrationStatus.sms.activeSmsProvider !== 'demo'
                ? '1. Business details & SMS phone verification'
                : '1. Business details & contact number'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div id="field-businessName">
                <label className="block text-sm font-medium mb-1">
                  Business or personal name *
                </label>
                <input
                  type="text"
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  placeholder="e.g. Karoo Handyman Services"
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm transition-colors ${missingFieldClass(
                    'businessName'
                  )}`}
                />
              </div>
              <div id="field-ownerName">
                <label className="block text-sm font-medium mb-1">Your full name *</label>
                <input
                  type="text"
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  placeholder="e.g. Johan van Zyl"
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm transition-colors ${missingFieldClass(
                    'ownerName'
                  )}`}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Main category *</label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    setForm({ ...form, category: e.target.value });
                    if (e.target.value !== 'Other Services') {
                      setCustomCategory('');
                    }
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {form.category === 'Other Services' && (
                  <div className="mt-2 space-y-1">
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      maxLength={60}
                      placeholder="Optional specialty note (e.g. Borehole Drilling)"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                    />
                    <p className="text-[11px] text-[#5E6266]">
                      Listed under <strong>Other Services</strong> so the directory stays neat and easy to browse.
                    </p>
                  </div>
                )}
              </div>
              <div id="field-email">
                <label className="block text-sm font-medium mb-1">Email address *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@gmail.com"
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm transition-colors ${missingFieldClass(
                    'email'
                  )}`}
                />
                {form.email.trim().length > 0 &&
                  (() => {
                    const check = validateEmailAddress(form.email, { required: false });
                    return !check.valid && check.error ? (
                      <p className="text-[11px] font-medium text-[#B91C1C] mt-1">{check.error}</p>
                    ) : null;
                  })()}
              </div>
            </div>

            {/* 13-Digit SA ID Verification (hashed locally with SHA-256) */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-[#181A1B] inline-flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-[#1B5E3F]" />
                  <span>South African ID Number (13 digits) *</span>
                </label>
                {hasValidSaId && (
                  <span className="text-xs font-semibold text-[#1B5E3F] inline-flex items-center gap-1">
                    <CheckCircle2 size={14} />
                    <span>
                      Verified ({saIdEval.valid ? saIdEval.masked : form.idNumberMasked})
                    </span>
                  </span>
                )}
              </div>

              <input
                type="text"
                inputMode="numeric"
                maxLength={22}
                value={saIdInput}
                onChange={(e) => setSaIdInput(e.target.value.slice(0, 22))}
                placeholder={
                  form.idNumberMasked && !saIdInput
                    ? `Verified (${form.idNumberMasked}) — re-enter only to replace`
                    : 'Enter 13-digit SA ID (e.g. YYMMDD SSSS CAZ)'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm font-mono"
              />
              <p className="text-xs text-[#5E6266] leading-relaxed">
                Required once per business account to stop duplicate or banned accounts from
                re-listing. Your SA ID is hashed directly in your browser (SHA-256) and never
                stored in plaintext.
              </p>
              {saIdInput.trim().length > 0 && !saIdEval.valid && saIdEval.error && (
                <p className="text-xs font-medium text-[#B91C1C]">{saIdEval.error}</p>
              )}
            </div>

            {/* Cellphone Number (& Live SMS OTP when Twilio/Clickatell is configured) */}
            <div
              id="field-phone"
              className={`p-4 rounded-xl border space-y-3 transition-colors ${
                isFieldMissingHighlighted('phone')
                  ? `border-[#DC2626] bg-[#FEF2F2]/65 ring-2 ring-[#FECACA] ${
                      shakeTrigger > 0 ? 'animate-shake-field' : ''
                    }`
                  : 'bg-[#FAF9F6] border-[#ECEAE3]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#181A1B]">
                  <Phone size={16} className="text-[#1B5E3F]" />
                  <span>
                    {integrationStatus.sms.activeSmsProvider !== 'demo'
                      ? 'Cellphone verification'
                      : 'Business cellphone number *'}
                  </span>
                </div>
                {integrationStatus.sms.activeSmsProvider !== 'demo' && (
                  <span className="text-xs text-[#5E6266]">
                    SMS service:{' '}
                    <strong>{integrationStatus.sms.activeSmsProvider.toUpperCase()}</strong>
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value, phoneVerified: false })}
                  placeholder="082 123 4567"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                />
                {integrationStatus.sms.activeSmsProvider !== 'demo' && !form.phoneVerified && (
                  <button
                    type="button"
                    disabled={smsBusy}
                    onClick={handleSendSmsOtp}
                    className="min-h-[44px] px-4 rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {smsBusy ? 'Sending...' : 'Send SMS code'}
                  </button>
                )}
              </div>
              {form.phone.trim().length > 0 &&
                (() => {
                  const pCheck = validatePhoneNumber(form.phone, {
                    required: false,
                    label: 'Cellphone number',
                  });
                  return !pCheck.valid && pCheck.error ? (
                    <p className="text-xs font-medium text-[#B91C1C]">{pCheck.error}</p>
                  ) : null;
                })()}

              {integrationStatus.sms.activeSmsProvider !== 'demo' &&
                smsSent &&
                !form.phoneVerified && (
                  <div className="p-3 rounded-lg bg-[#FEF9EC] border border-[#F5E0A3] space-y-2">
                    <p className="text-xs text-[#78350F]">
                      {smsNotice}{' '}
                      {smsDemoCode && (
                        <>
                          Demo code: <span className="font-mono font-bold">{smsDemoCode}</span>
                        </>
                      )}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={smsCode}
                        onChange={(e) => setSmsCode(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm font-mono"
                      />
                      <button
                        type="button"
                        disabled={smsBusy}
                        onClick={handleVerifySmsOtp}
                        className="min-h-[42px] px-4 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify code
                      </button>
                    </div>
                  </div>
                )}

              {form.phoneVerified && (
                <p className="text-xs font-semibold text-[#1B5E3F] inline-flex items-center gap-1.5">
                  <Check size={15} />
                  <span>Phone number verified ({form.phone})</span>
                </p>
              )}
              {integrationStatus.sms.activeSmsProvider !== 'demo' && smsError && (
                <p className="text-xs text-[#B91C1C]">{smsError}</p>
              )}
            </div>
          </div>
        )}

        {/* STEP 2: DESCRIPTION, HOURS, QUALIFICATIONS & CONTACT CHANNELS */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#181A1B]">
              2. Business description, hours, qualifications &amp; contact channels
            </h2>

            <div id="field-description">
              <label className="block text-sm font-medium mb-1">
                Short description of what you do (20+ chars) *
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Tell Postmasburg residents what work you specialise in and why they can trust you."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${missingFieldClass(
                  'description'
                )}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div id="field-serviceArea">
                <label className="block text-sm font-medium mb-1">Service area *</label>
                <input
                  type="text"
                  value={form.serviceArea}
                  onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-sm transition-colors ${missingFieldClass(
                    'serviceArea'
                  )}`}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Years of experience *</label>
                <input
                  type="number"
                  min={0}
                  value={form.yearsExperience}
                  onChange={(e) =>
                    setForm({ ...form, yearsExperience: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
            </div>

            {/* Selection-based Working Hours + Public Holidays + Special Occasions */}
            <div
              id="field-workingHours"
              className={
                isFieldMissingHighlighted('workingHours')
                  ? 'rounded-xl ring-2 ring-[#FECACA] bg-[#FEF2F2]/40 p-1'
                  : ''
              }
            >
              <WorkingHoursEditor
                workingHours={form.workingHours}
                workingSchedule={form.workingSchedule}
                specialOccasions={form.specialOccasions}
                publicHolidayPolicy={form.publicHolidayPolicy}
                onChange={(patch) =>
                  setForm((prev) => ({
                    ...prev,
                    workingHours: patch.workingHours,
                    workingSchedule: patch.workingSchedule,
                    specialOccasions: patch.specialOccasions,
                    publicHolidayPolicy: patch.publicHolidayPolicy,
                  }))
                }
              />
            </div>

            {/* Stackable 3-Part Qualifications with Optional Document Attachment */}
            <div
              id="field-experienceAndQualifications"
              className={
                isFieldMissingHighlighted('experienceAndQualifications')
                  ? `rounded-xl ring-2 ring-[#FECACA] bg-[#FEF2F2]/40 p-1 ${
                      shakeTrigger > 0 ? 'animate-shake-field' : ''
                    }`
                  : ''
              }
            >
              <QualificationsEditor
                qualifications={form.qualificationsList || []}
                onChange={handleQualificationsChange}
              />
            </div>

            {/* Contact Channels */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <p className="text-xs font-semibold text-[#181A1B]">
                Contact channels &amp; available hours (for Calls &amp; WhatsApp)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available from
                  </label>
                  <input
                    type="time"
                    value={form.contactStartTime || ''}
                    onChange={(e) => setForm({ ...form, contactStartTime: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available until
                  </label>
                  <input
                    type="time"
                    value={form.contactEndTime || ''}
                    onChange={(e) => setForm({ ...form, contactEndTime: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              </div>

              <CustomLinksEditor
                category={form.category}
                customLinks={resolveEditableLinks(form.customLinks, form.websiteUrl)}
                legacyWebsiteUrl={form.websiteUrl}
                onChange={(nextLinks, primaryUrl) =>
                  setForm({
                    ...form,
                    customLinks: nextLinks,
                    websiteUrl: primaryUrl,
                  })
                }
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowInAppChat !== false}
                    onChange={(e) => setForm({ ...form, allowInAppChat: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>In-App Chat</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowCall !== false}
                    onChange={(e) => setForm({ ...form, allowCall: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Phone Call</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowWhatsApp !== false}
                    onChange={(e) => setForm({ ...form, allowWhatsApp: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>WhatsApp</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowEmail !== false}
                    onChange={(e) => setForm({ ...form, allowEmail: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Email</span>
                </label>
              </div>

              <ContactInstructionsEditor
                value={form.contactInstructions || ''}
                onChange={(val) => setForm({ ...form, contactInstructions: val })}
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
            </div>
          </div>
        )}

        {/* STEP 3: DEDICATED "WHAT WE DO" MENU, PACKAGES & ZAR PRICE LISTS */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#181A1B]">
                3. “What We Do” — Services, Menu &amp; ZAR Pricing
              </h2>
              <p className="text-sm text-[#5E6266] mt-0.5">
                Every service you add here also becomes selectable when tagging completed work photos
                in Step 4. You can build itemised services, type a free-form price list, or upload
                up to 100 PDF/image price flyers.
              </p>
            </div>

            <div
              id="field-services"
              className={`rounded-2xl transition-colors ${
                isFieldMissingHighlighted('services')
                  ? `p-3 border-2 border-[#DC2626] bg-[#FEF2F2]/60 ${
                      shakeTrigger > 0 ? 'animate-shake-field' : ''
                    }`
                  : ''
              }`}
            >
              <ServiceCatalogEditor
                category={resolvedCategory}
                services={form.services}
                workPhotos={form.workPhotos}
                onChange={(nextServices) => {
                  const validIds = new Set(nextServices.map((s) => s.id));
                  setForm({
                    ...form,
                    services: nextServices,
                    popularServiceIds: (form.popularServiceIds || []).filter((id) =>
                      validIds.has(id)
                    ),
                  });
                }}
                typedPriceList={form.typedPriceList || ''}
                onChangeTypedPriceList={(nextText) =>
                  setForm({ ...form, typedPriceList: nextText })
                }
                priceListAttachments={form.priceListAttachments || []}
                onChangePriceListAttachments={(nextDocs) =>
                  setForm({ ...form, priceListAttachments: nextDocs })
                }
              />

              {form.services.length > 0 && (
                <div className="mt-4 p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#181A1B]">
                        Popular Services in Quick View (Pick up to 4)
                      </p>
                      <p className="text-xs text-[#5E6266]">
                        Choose which services highlight first when customers open your Quick Summary.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#1B5E3F] tabular-nums">
                      {(form.popularServiceIds || []).length}/4 selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {form.services.map((srv) => {
                      const currentIds = form.popularServiceIds || [];
                      const selected = currentIds.includes(srv.id);
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            if (selected) {
                              setForm({
                                ...form,
                                popularServiceIds: currentIds.filter((id) => id !== srv.id),
                              });
                            } else if (currentIds.length < 4) {
                              setForm({
                                ...form,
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
          </div>
        )}

        {/* STEP 4: DISTINCT PROFILE LOGO, COVER BANNER & OPTIONAL WORK GALLERY */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#181A1B]">
                4. Business Logo, Cover Image &amp; Completed Work Visuals
              </h2>
              <p className="text-sm text-[#5E6266] mt-0.5">
                Customize your avatar shape, pick Facebook/Social/Original cover banner ratios with
                Auto-Borders, and batch-upload completed work tagged to your Step 3 services.
              </p>
            </div>

            {/* Section A: Profile Photo / Business Logo */}
            <div
              id="field-profilePhoto"
              className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                isFieldMissingHighlighted('profilePhoto')
                  ? `border-[#DC2626] bg-[#FEF2F2]/65 ring-2 ring-[#FECACA] ${
                      shakeTrigger > 0 ? 'animate-shake-field' : ''
                    }`
                  : 'bg-[#FAF9F6] border-[#E5E3DC]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#1B5E3F]">
                    A. Business Logo / Profile Picture
                  </span>
                  <h3 className="font-display font-semibold text-base text-[#181A1B]">
                    Custom shaped avatar shown beside your business name
                  </h3>
                </div>
                {form.profilePhoto && !form.profilePhoto.startsWith('avatar:') && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        profilePhoto: getDefaultInitialAvatar(form.businessName, form.ownerName),
                      })
                    }
                    className="min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Reset to initials</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="shrink-0">
                  <ProviderAvatar
                    src={form.profilePhoto}
                    name={form.businessName || form.ownerName || '8420'}
                    sizeClass="w-20 h-20"
                    shape={form.avatarShape}
                  />
                </div>
                <div className="space-y-2.5 flex-1">
                  <p className="text-xs text-[#5E6266]">
                    Upload your logo or headshot, crop or Auto-Adjust, and pick any shape frame.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[42px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
                      <Upload size={15} />
                      <span>Upload &amp; customize profile photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleOpenCropForUpload(e, 'profile')}
                        className="hidden"
                      />
                    </label>
                    {form.profilePhoto && !form.profilePhoto.startsWith('avatar:') && (
                      <button
                        type="button"
                        onClick={() =>
                          setCropSession({ imageSrc: form.profilePhoto, mode: 'profile' })
                        }
                        className="min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlidersHorizontal size={14} />
                        <span>Adjust &amp; shape</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#ECEAE3] flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#5E6266] mr-1">Avatar shape:</span>
                {AVATAR_SHAPE_OPTIONS.map((opt) => {
                  const active = (form.avatarShape || 'rounded') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm({ ...form, avatarShape: opt.id })}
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

            {/* Section B: Cover Page Banner Image (Optional) */}
            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#1B5E3F]">
                    B. Cover Banner Image (Optional · Facebook / Social / Auto-Borders)
                  </span>
                  <h3 className="font-display font-semibold text-base text-[#181A1B]">
                    Wide header banner at the top of your public page
                  </h3>
                </div>
                {form.coverPhoto && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, coverPhoto: '' })}
                    aria-label="Delete cover image"
                    className="min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Delete cover</span>
                  </button>
                )}
              </div>

              {form.coverPhoto ? (
                <div className="space-y-2.5">
                  <div className="relative h-36 w-full rounded-xl overflow-hidden border border-[#D4D0C5] bg-[#181A1B] flex items-center justify-center">
                    {form.coverFitMode === 'contain_border' ? (
                      <>
                        <img
                          src={form.coverPhoto}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55"
                        />
                        <img
                          src={form.coverPhoto}
                          alt="Cover preview"
                          referrerPolicy="no-referrer"
                          className="relative z-10 max-w-full max-h-full object-contain p-1.5"
                        />
                      </>
                    ) : (
                      <img
                        src={form.coverPhoto}
                        alt="Cover preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent z-20 pointer-events-none" />
                    <div className="absolute bottom-3 left-4 right-4 text-white z-20 pointer-events-none">
                      <p className="font-display font-bold text-base truncate">
                        {form.businessName || 'Your Business Name'}
                      </p>
                      <p className="text-xs text-white/80">
                        {resolvedCategory} ·{' '}
                        {form.coverFitMode === 'contain_border'
                          ? 'Auto-Borders active'
                          : 'Full cover crop'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload size={14} />
                      <span>Replace cover image</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleOpenCropForUpload(e, 'cover')}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCropSession({ imageSrc: form.coverPhoto || '', mode: 'cover' })
                      }
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <SlidersHorizontal size={14} />
                      <span>Presets &amp; Auto-Borders</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-white border border-dashed border-[#D4D0C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-[#5E6266]">
                    <ImageIcon size={18} className="text-[#1B5E3F] shrink-0" />
                    <span>
                      Optional — upload an existing Facebook/Instagram banner or flyer and choose
                      Auto-Borders so nothing gets clipped.
                    </span>
                  </div>
                  <label className="min-h-[40px] px-4 py-2 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] hover:bg-[#EEF5F0] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                    <Upload size={14} />
                    <span>Upload &amp; adjust cover</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleOpenCropForUpload(e, 'cover')}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Section C: Optional Showcase Work Gallery (No minimum required) */}
            <div className="p-4 rounded-2xl bg-white border border-[#E5E3DC] space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#1B5E3F]">
                  C. Completed Work &amp; Artwork Gallery (Any Size Ratio · Optional)
                </span>
                <h3 className="font-display font-semibold text-base text-[#181A1B]">
                  Completed work &amp; service photos ({form.workPhotos.length} added)
                </h3>
                <p className="text-xs text-[#5E6266] mt-0.5">
                  Upload single or multiple batch photos into any service you listed in Step 3, drag
                  and drop to set order, and keep any image ratio cleanly.
                </p>
              </div>

              <CategorizedPhotosEditor
                category={resolvedCategory}
                services={form.services}
                workPhotos={form.workPhotos}
                samplePresets={DEMO_WORK_OPTIONS}
                onUpdatePhotos={(nextPhotos) => setForm({ ...form, workPhotos: nextPhotos })}
                onUploadWorkFile={handleWorkFileUploadWithCrop}
                onUploadWorkFilesBatch={handleWorkFilesBatchUpload}
                onCropWorkPhoto={(photoId, currentUrl) =>
                  setCropSession({ imageSrc: currentUrl, mode: 'work', photoId })
                }
              />

              <label className="mt-3 flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs sm:text-sm text-[#181A1B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showRecentWorkInQuickView !== false}
                  onChange={(e) =>
                    setForm({ ...form, showRecentWorkInQuickView: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1B5E3F]"
                />
                <span>
                  Show up to 3 &ldquo;Recent work&rdquo; photos inside your Quick View popup
                  (uncheck to keep work photos only on your full profile)
                </span>
              </label>
            </div>
          </div>
        )}

        {/* STEP 5: READINESS CHECKLIST & MONTHLY SUBSCRIPTION */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#181A1B]">
                  5. Profile Readiness &amp; Monthly Listing Subscription
                </h2>
                <p className="text-sm text-[#5E6266] mt-1">
                  Standard rate: <strong>R{monthlyPriceZar} per month</strong>. Choose one-off,
                  automatic monthly deduction, or pay multiple months in advance.
                </p>
              </div>
              <div className="text-right shrink-0 px-3.5 py-2 rounded-xl bg-[#EEF5F0] border border-[#C6DFCD]">
                <span className="block text-[11px] font-semibold text-[#1B5E3F]">
                  Selected total
                </span>
                <span className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
                  R{computedTotalZar}
                </span>
              </div>
            </div>

            {/* Profile Completeness Checklist (Ticks & Unchecked Circles) */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#181A1B]">
                  Profile Readiness Checklist ({completeness.percent}%)
                </p>
                <span
                  className={`text-xs font-semibold ${
                    completeness.isComplete ? 'text-[#1B5E3F]' : 'text-[#B45309]'
                  }`}
                >
                  {completeness.isComplete
                    ? 'All required items complete'
                    : `${completeness.missingLabels.length} item(s) still unchecked`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {completeness.items.map((item) => (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                      item.done
                        ? 'bg-[#EEF5F0] border-[#C6DFCD] text-[#1B5E3F]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      {item.done ? (
                        <CheckCircle2 size={15} className="text-[#1B5E3F] shrink-0" />
                      ) : (
                        <Circle size={15} className="text-[#DC2626] shrink-0" />
                      )}
                      <span className={item.done ? 'font-medium' : 'font-semibold'}>
                        {item.label}
                      </span>
                    </span>
                    {!item.done && item.stepHint && (
                      <button
                        type="button"
                        onClick={() => jumpToMissingField(item.key, item.stepHint as WizardStep)}
                        className="text-[11px] font-bold underline text-[#B91C1C] hover:text-[#7F1D1D] cursor-pointer shrink-0"
                      >
                        Fix → Step {item.stepHint}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Billing Option Selector */}
            <div className="space-y-3">
                <p className="text-sm font-semibold text-[#181A1B]">Choose how you want to pay</p>

                <div className="grid grid-cols-1 gap-3">
                {/* Option 1: One-off payment */}
                <label
                  className={`p-4 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                    billingPlanType === 'one_off'
                      ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                      : 'border-[#E5E3DC] bg-white hover:border-[#BDB8AA]'
                  }`}
                >
                  <input
                    type="radio"
                    name="billingPlanType"
                    checked={billingPlanType === 'one_off'}
                    onChange={() => setBillingPlanType('one_off')}
                    className="mt-1 accent-[#1B5E3F]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm sm:text-base text-[#181A1B]">
                        One-Off Payment (1 Month)
                      </span>
                      <span className="font-display font-bold text-base text-[#1B5E3F] tabular-nums">
                        R{monthlyPriceZar} once
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6266] mt-0.5">
                      Pay once for 1 month of search visibility. Does not automatically deduct next
                      month.
                    </p>
                  </div>
                </label>

                {/* Option 2: Monthly Recurring Subscription + Automatic Deduction Disclaimer + Billing Day */}
                <div
                  onClick={() => setBillingPlanType('monthly_recurring')}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer space-y-3 ${
                    billingPlanType === 'monthly_recurring'
                      ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                      : 'border-[#E5E3DC] bg-white hover:border-[#BDB8AA]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="billingPlanType"
                      checked={billingPlanType === 'monthly_recurring'}
                      onChange={() => setBillingPlanType('monthly_recurring')}
                      className="mt-1 accent-[#1B5E3F]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#181A1B]">
                          Monthly Recurring Subscription
                        </span>
                        <span className="font-display font-bold text-base text-[#1B5E3F] tabular-nums">
                          R{monthlyPriceZar} / month
                        </span>
                      </div>
                      <p className="text-xs text-[#5E6266] mt-0.5">
                        Keep your listing active automatically every month without manual renewals.
                      </p>
                    </div>
                  </div>

                  {billingPlanType === 'monthly_recurring' && (
                    <div
                      className="ml-6 space-y-3 pt-2 border-t border-[#C6DFCD]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-2">
                        <label
                          htmlFor="wizard-recurring-duration"
                          className="text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5"
                        >
                          <CalendarDays size={14} className="text-[#1B5E3F]" />
                          <span>How long should it auto-renew?</span>
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { value: 1, label: 'Ongoing' },
                            { value: 3, label: '3 months' },
                            { value: 6, label: '6 months' },
                            { value: 12, label: '12 months' },
                          ].map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setRecurringMonths(opt.value)}
                              className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                                recurringMonths === opt.value
                                  ? 'bg-[#1B5E3F] border-[#1B5E3F] text-white'
                                  : 'bg-white border-[#D4D0C5] text-[#181A1B] hover:border-[#1B5E3F]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                          <select
                            id="wizard-recurring-duration"
                            aria-label="Choose custom auto-renewal duration"
                            value={recurringMonths}
                            onChange={(e) => setRecurringMonths(Number(e.target.value))}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs font-semibold text-[#181A1B]"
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

                      <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#7F1D1D] flex items-start gap-2">
                        <AlertTriangle size={15} className="text-[#DC2626] shrink-0 mt-0.5" />
                        <p>
                          <strong>Auto-Renewal Notice:</strong> Bills{' '}
                          <strong>R{monthlyPriceZar} today</strong>, then automatically on the same
                          day each month (day {billingDayOfMonth}){' '}
                          {recurringMonths >= 2 ? (
                            <>
                              for <strong>{recurringMonths} monthly payments total</strong>, then
                              stops automatically.
                            </>
                          ) : (
                            <>
                              <strong>until you cancel</strong>.
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Option 3: Custom Advance Multi-Month Range */}
                <div
                  onClick={() => setBillingPlanType('multi_month')}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer space-y-3 ${
                    billingPlanType === 'multi_month'
                      ? 'border-[#1B5E3F] bg-[#EEF5F0]/60'
                      : 'border-[#E5E3DC] bg-white hover:border-[#BDB8AA]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="billingPlanType"
                      checked={billingPlanType === 'multi_month'}
                      onChange={() => setBillingPlanType('multi_month')}
                      className="mt-1 accent-[#1B5E3F]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#181A1B]">
                          Custom Advance Range (Pay Multiple Months Upfront)
                        </span>
                        <span className="font-display font-bold text-base text-[#1B5E3F] tabular-nums">
                          {billingMonths} mo = R{monthlyPriceZar * billingMonths}
                        </span>
                      </div>
                      <p className="text-xs text-[#5E6266] mt-0.5">
                        Pay for your chosen number of months (for example 10 months in advance) all
                        at once in a single upfront transaction.
                      </p>
                    </div>
                  </div>

                  {billingPlanType === 'multi_month' && (
                    <div
                      className="ml-6 p-3 rounded-xl bg-white border border-[#C6DFCD] space-y-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#181A1B]">
                          Select months in advance ({billingMonths} months)
                        </span>
                        <select
                          aria-label="Months in advance"
                          value={billingMonths}
                          onChange={(e) => setBillingMonths(Number(e.target.value))}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs font-semibold"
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
                        value={billingMonths}
                        onChange={(e) => setBillingMonths(Number(e.target.value))}
                        className="w-full accent-[#1B5E3F]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#181A1B]">
                <CreditCard size={18} className="text-[#1B5E3F]" />
                <span>
                  Payment gateway:{' '}
                  {integrationStatus.payments.activeGateway === 'demo'
                    ? 'Sandbox Demo (add Paystack, PayFast, or Yoco keys to charge live cards/EFT)'
                    : integrationStatus.payments.activeGateway.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-[#5E6266]">
                Clicking Pay opens the full Terms &amp; Conditions (including strictly no refunds),
                which you must scroll through and accept before payment is processed.
              </p>
            </div>

            {/* Specific Diagnostics Box */}
            {diagnosticReport && (
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={18} className="text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="space-y-1.5 flex-1">
                    <p className="font-semibold text-sm">
                      Could not save your business profile — specific reasons found:
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm">
                      {diagnosticReport.reasons.map((reason, i) => (
                        <li key={i}>{reason}</li>
                      ))}
                    </ul>
                    {diagnosticReport.technicalDetails && (
                      <p className="text-[11px] font-mono bg-white/75 px-2.5 py-1.5 rounded-lg border border-[#FECACA] text-[#991B1B] break-all">
                        {diagnosticReport.technicalDetails}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {diagnosticReport.canRetry && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFinishAndPay(false)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Retry Save</span>
                    </button>
                  )}
                  <a
                    href={buildSupportMailtoHref(form.businessName, diagnosticReport)}
                    className="min-h-[38px] px-3.5 rounded-lg bg-white border border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LifeBuoy size={13} />
                    <span>Contact Customer Support</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const text = [
                        ...diagnosticReport.reasons,
                        diagnosticReport.technicalDetails || '',
                      ]
                        .filter(Boolean)
                        .join('\n');
                      navigator.clipboard?.writeText(text);
                      setCopiedDetails(true);
                      window.setTimeout(() => setCopiedDetails(false), 2500);
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E5E3DC] text-xs font-medium text-[#42464A] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy size={12} />
                    <span>{copiedDetails ? 'Copied' : 'Copy error details'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  if (!validateBeforeSaveOrPay()) return;
                  setShowTermsModal(true);
                }}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
              >
                {submitting
                  ? 'Connecting checkout...'
                  : integrationStatus.payments.activeGateway === 'demo'
                  ? `Review Terms & Pay R${computedTotalZar} (Sandbox Demo)`
                  : `Review Terms & Pay R${computedTotalZar} with ${integrationStatus.payments.activeGateway.toUpperCase()}`}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinishAndPay(false)}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] text-sm font-medium text-[#42464A] cursor-pointer"
              >
                Save draft &amp; pay later
              </button>
            </div>
          </div>
        )}

        {submitting && (
          <WaveLoader
            fullScreen
            progress={submittingProgress}
            label="Saving your 8420 PAGES listing..."
          />
        )}

        {stepError && (
          <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] p-3 rounded-xl border border-[#FECACA]">
            {stepError}
          </p>
        )}

        <div className="pt-4 border-t border-[#F0EEE8] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setStepError('');
              setStepWarningAckStep(null);
              setDiagnosticReport(null);
              setStep((s) => Math.max(1, s - 1) as WizardStep);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] disabled:opacity-40 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Previous</span>
          </button>

          {step < 5 && (
            <button
              type="button"
              disabled={checkingBan}
              onClick={async () => {
                setStepError('');
                if (step === 1) {
                  if (form.businessName.trim().length < 2) {
                    setHighlightedMissingKeys((prev) => Array.from(new Set([...prev, 'businessName'])));
                    setShakeTrigger((t) => t + 1);
                    setStepError(
                      'Please enter your business or personal name (at least 2 letters).'
                    );
                    return;
                  }
                  if (form.ownerName.trim().length < 1) {
                    setHighlightedMissingKeys((prev) => Array.from(new Set([...prev, 'ownerName'])));
                    setShakeTrigger((t) => t + 1);
                    setStepError('Please enter your full name.');
                    return;
                  }
                  const emailCheck = validateEmailAddress(form.email, {
                    required: true,
                    label: 'Email address',
                  });
                  if (!emailCheck.valid) {
                    setHighlightedMissingKeys((prev) => Array.from(new Set([...prev, 'email'])));
                    setShakeTrigger((t) => t + 1);
                    setStepError(emailCheck.error || 'Please enter a valid email address.');
                    return;
                  }
                  if (form.phone.trim()) {
                    const phoneCheck = validatePhoneNumber(form.phone, {
                      required: true,
                      label: 'Cellphone number',
                    });
                    if (!phoneCheck.valid) {
                      setHighlightedMissingKeys((prev) => Array.from(new Set([...prev, 'phone'])));
                      setShakeTrigger((t) => t + 1);
                      setStepError(phoneCheck.error || 'Please enter a valid cellphone number.');
                      return;
                    }
                  }
                  if (!hasValidSaId) {
                    setStepError(
                      saIdEval.error ||
                        'Please enter your valid 13-digit South African ID number to continue.'
                    );
                    return;
                  }
                  const dupReason = findDuplicateReason();
                  if (dupReason) {
                    setStepError(dupReason);
                    return;
                  }
                  const mod = checkProhibitedContent([
                    { label: 'businessName', text: form.businessName },
                    { label: 'ownerName', text: form.ownerName },
                    { label: 'category', text: resolvedCategory },
                    { label: 'description', text: form.description },
                  ]);
                  if (!mod.allowed) {
                    setStepError(mod.reason || 'Prohibited or vulgar content is not allowed.');
                    return;
                  }
                  if (onCheckBanForSignup) {
                    setCheckingBan(true);
                    try {
                      const foundBan = await onCheckBanForSignup({
                        phone: form.phone,
                        email: form.email,
                        idNumber: saIdInput.trim() || undefined,
                      });
                      if (foundBan) {
                        setSignupBanBlock(foundBan);
                        return;
                      }
                    } finally {
                      setCheckingBan(false);
                    }
                  }
                }
                if (step === 2) {
                  const mod2 = checkProhibitedContent([
                    { label: 'description', text: form.description },
                    { label: 'qualifications', text: form.qualifications },
                    {
                      label: 'specialOccasions',
                      text: (form.specialOccasions || [])
                        .map((o) => `${o.title} ${o.note || ''}`)
                        .join(' '),
                    },
                    {
                      label: 'publicHolidayPolicy',
                      text: form.publicHolidayPolicy?.note || '',
                    },
                  ]);
                  if (!mod2.allowed) {
                    setStepError(mod2.reason || 'Prohibited or vulgar content is not allowed.');
                    return;
                  }
                }
                if (step === 3) {
                  const mod3 = checkProhibitedContent([
                    { label: 'typedPriceList', text: form.typedPriceList || '' },
                    {
                      label: 'services',
                      text: form.services
                        .map((s) => `${s.name} ${s.subCategory || ''} ${s.description || ''}`)
                        .join(' '),
                    },
                  ]);
                  if (!mod3.allowed) {
                    setStepError(mod3.reason || 'Prohibited or vulgar content is not allowed.');
                    return;
                  }
                }

                // Soft warning once per step if any completeness items belonging to this step are still empty
                const missingOnThisStep = completeness.items
                  .filter((i) => !i.done && i.stepHint === step)
                  .map((i) => i.key);
                if (missingOnThisStep.length > 0 && stepWarningAckStep !== step) {
                  setHighlightedMissingKeys((prev) =>
                    Array.from(new Set([...prev, ...missingOnThisStep]))
                  );
                  setShakeTrigger((t) => t + 1);
                  setStepWarningAckStep(step);
                  setStepError(
                    'Some required items on this step are still incomplete (highlighted in red). Complete them now, or click Next step again to skip for now and finish later.'
                  );
                  return;
                }

                setStepWarningAckStep(null);
                setStep((s) => Math.min(5, s + 1) as WizardStep);
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next step</span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
      )}

      {/* Image Crop & Live Preview Modal */}
      {cropSession && (
        <ImageCropModal
          imageSrc={cropSession.imageSrc}
          mode={cropSession.mode}
          businessName={form.businessName || form.ownerName || 'Your Business'}
          initialShape={form.avatarShape || 'rounded'}
          initialCoverFitMode={form.coverFitMode || 'cover'}
          initialCoverPreset={form.coverAspectPreset || 'facebook'}
          onCancel={() => setCropSession(null)}
          onApply={handleApplyCroppedImage}
        />
      )}

      {/* Mandatory Scroll-to-Bottom Payment Terms Modal */}
      <PaymentTermsModal
        open={showTermsModal}
        businessName={form.businessName}
        planType={billingPlanType}
        months={planMonthsCount}
        billingDayOfMonth={billingDayOfMonth}
        monthlyPriceZar={monthlyPriceZar}
        totalAmountZar={computedTotalZar}
        onCancel={() => setShowTermsModal(false)}
        onAcceptAndPay={() => {
          setShowTermsModal(false);
          const acceptedAt = new Date().toISOString();
          const consentRecord: TermsConsentRecord = {
            accepted: true,
            acceptedAt,
            version: '2026-v1',
            signerName: form.ownerName.trim() || userName || 'Business Owner',
            businessName: form.businessName.trim() || 'Local Business',
            planType: billingPlanType,
            months: planMonthsCount,
            ...(billingPlanType === 'monthly_recurring' ? { billingDayOfMonth } : {}),
            totalAmountZar: computedTotalZar,
            summary: `Accepted 8420 Pages billing & no-refund terms (${billingPlanType}, ${planMonthsCount}mo, R${computedTotalZar})`,
          };
          const planWithTimestamp: SubscriptionBillingPlan = {
            ...selectedBillingPlan,
            acceptedTermsAt: acceptedAt,
          };
          handleFinishAndPay(true, 'auto', planWithTimestamp, consentRecord);
        }}
      />
    </div>
  );
};
