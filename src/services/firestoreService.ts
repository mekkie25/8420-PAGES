import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  INITIAL_CATEGORIES,
  INITIAL_MARKETPLACE_STATE,
  mergeCategoryLists,
} from '../data/seedData';
import { checkProhibitedContent } from '../utils/contentModeration';
import { extractProductSpecsSearchText, sanitizeProductSpecs } from '../utils/productSpecs';
import { computeBanLockId, normalizePhoneDigits, sha256Hex } from '../utils/saIdValidator';
import { normalizeColorSchemeId } from '../utils/themeSchemes';
import type {
  AdminUserSummary,
  AttachmentDoc,
  AvatarShape,
  BanAppeal,
  BanRecord,
  ChatMessage,
  ColorSchemeId,
  Conversation,
  ConversationContextType,
  CoverAspectPreset,
  CoverFitMode,
  CustomerAccount,
  DayKey,
  DeletedBusinessRecord,
  ExternalLinkItem,
  ListingFlag,
  ListingFlagReason,
  ListingFlagTargetType,
  ListingTier,
  MarketplaceProduct,
  OpenTownRequest,
  PaymentRecord,
  ProductCondition,
  ProductSpecs,
  ProductWatchAlert,
  ProfileSectionConfig,
  ProviderProfile,
  PublicHolidayPolicy,
  QualificationItem,
  RegistrationIdType,
  RequestStatus,
  Review,
  ReviewReport,
  SavedNumberEntry,
  SavedProfileEntry,
  SellerReview,
  ServiceItem,
  ServiceRequest,
  SpecialOccasionItem,
  SubscriptionBillingPlan,
  TermsConsentRecord,
  UserSavedLibrary,
  WorkingSchedule,
} from '../types';

function tsToDateStr(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString().slice(0, 10);
  }
  if (typeof val === 'string' && val.length > 0) {
    return val.slice(0, 10);
  }
  return fallback || new Date().toISOString().slice(0, 10);
}

function makeSlugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

const PROVIDER_SECTIONS_STORAGE_KEY = '8420_provider_sections_v1';
const PROVIDER_EXTENDED_STORAGE_KEY = '8420_provider_extended_v1';
const AUTO_APPROVE_STORAGE_KEY = '8420_auto_approve_listings_v1';
const COLOR_SCHEME_STORAGE_KEY = '8420_color_scheme_v1';
const EMERGENCY_VERIFIED_STORAGE_KEY = '8420_emergency_verified_v1';
const DELETED_SAMPLE_PRODUCTS_KEY = '8420_deleted_sample_products_v1';

function readLocalAutoApprove(): { enabled: boolean; updatedAt?: string } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { enabled: false };
    }
    const raw = window.localStorage.getItem(AUTO_APPROVE_STORAGE_KEY);
    if (!raw) return { enabled: false };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return { enabled: false };
  }
}

function writeLocalAutoApprove(enabled: boolean, updatedAt: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      AUTO_APPROVE_STORAGE_KEY,
      JSON.stringify({ enabled: Boolean(enabled), updatedAt })
    );
  } catch {
    // Ignore quota errors
  }
}

export function readLocalColorScheme(): ColorSchemeId {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'classic-green';
    }
    return normalizeColorSchemeId(window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY));
  } catch {
    return 'classic-green';
  }
}

export function writeLocalColorScheme(schemeId: ColorSchemeId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, normalizeColorSchemeId(schemeId));
  } catch {
    // Ignore quota errors
  }
}

export function readLocalEmergencyVerifiedAt(): string | undefined {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return undefined;
    }
    const val = window.localStorage.getItem(EMERGENCY_VERIFIED_STORAGE_KEY);
    return val && val.length > 0 ? val : undefined;
  } catch {
    return undefined;
  }
}

export function writeLocalEmergencyVerifiedAt(iso: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(EMERGENCY_VERIFIED_STORAGE_KEY, iso);
  } catch {
    // Ignore quota errors
  }
}

function readDeletedSampleProductIds(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(DELETED_SAMPLE_PRODUCTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function recordDeletedSampleProductId(productId: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const set = readDeletedSampleProductIds();
    set.add(productId);
    window.localStorage.setItem(DELETED_SAMPLE_PRODUCTS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore quota errors
  }
}

const LEGACY_PROVIDER_CORE_KEYS = new Set([
  'id',
  'ownerUid',
  'businessName',
  'ownerName',
  'category',
  'description',
  'services',
  'serviceArea',
  'workingHours',
  'phone',
  'phoneVerified',
  'email',
  'profilePhoto',
  'workPhotos',
  'yearsExperience',
  'qualifications',
  'approvalStatus',
  'rejectionReason',
  'subscriptionStatus',
  'subscriptionEndsAt',
  'profileViews',
  'requestsReceived',
  'joinedAt',
  'createdAt',
  'updatedAt',
]);

const STRUCTURED_V2_PROVIDER_KEYS = [
  'workingSchedule',
  'specialOccasions',
  'publicHolidayPolicy',
  'qualificationsList',
  'subscriptionPlan',
  'avatarShape',
  'coverFitMode',
  'coverAspectPreset',
  'typedPriceList',
  'priceListAttachments',
  'hasExtraPriceFiles',
  'termsConsent',
  'customLinks',
  'idNumberHash',
  'idNumberMasked',
  'registrationIdType',
  'listingTier',
  'cipcRegistered',
  'tradeCertified',
  'consentAcceptedAt',
  'publishedAt',
  'contactInstructions',
  'popularServiceIds',
  'showRecentWorkInQuickView',
] as const;

interface MirroredProviderExtras {
  profileSections?: ProfileSectionConfig[];
  avatarShape?: AvatarShape;
  coverPhoto?: string;
  coverFitMode?: CoverFitMode;
  coverAspectPreset?: CoverAspectPreset;
  typedPriceList?: string;
  priceListAttachments?: AttachmentDoc[];
  hasExtraPriceFiles?: boolean;
  termsConsent?: TermsConsentRecord;
  workingSchedule?: WorkingSchedule;
  specialOccasions?: SpecialOccasionItem[];
  publicHolidayPolicy?: PublicHolidayPolicy;
  qualificationsList?: QualificationItem[];
  subscriptionPlan?: SubscriptionBillingPlan;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  contactInstructions?: string;
  websiteUrl?: string;
  customLinks?: ExternalLinkItem[];
  idNumberHash?: string;
  idNumberMasked?: string;
  registrationIdType?: RegistrationIdType;
  listingTier?: ListingTier;
  cipcRegistered?: boolean;
  tradeCertified?: boolean;
  consentAcceptedAt?: string;
  publishedAt?: string;
  popularServiceIds?: string[];
  showRecentWorkInQuickView?: boolean;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return val;
}

function sanitizePopularServiceIds(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return Array.from(
    new Set(
      raw
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim().slice(0, 80))
    )
  ).slice(0, 4);
}

function sanitizeServicesList(raw?: ProviderProfile['services']): ServiceItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 40).map((s, idx) => {
    const item: ServiceItem = {
      id: String(s?.id || `srv-${idx + 1}`).slice(0, 80),
      name: String(s?.name || 'Service').trim().slice(0, 120) || 'Service',
      priceRange: String(s?.priceRange || 'Quote on request').trim().slice(0, 80) || 'Quote on request',
    };
    if (typeof s?.subCategory === 'string' && s.subCategory.trim()) {
      item.subCategory = s.subCategory.trim().slice(0, 60);
    }
    if (s?.pricingMode === 'fixed' || s?.pricingMode === 'per_unit') {
      item.pricingMode = s.pricingMode;
    }
    if (typeof s?.unitPriceZar === 'number' && Number.isFinite(s.unitPriceZar)) {
      item.unitPriceZar = Math.max(0, Math.round(s.unitPriceZar));
    }
    if (typeof s?.unitLabel === 'string' && s.unitLabel.trim()) {
      item.unitLabel = s.unitLabel.trim().slice(0, 40);
    }
    if (typeof s?.minQty === 'number' && Number.isFinite(s.minQty)) {
      item.minQty = Math.max(1, Math.round(s.minQty));
    }
    if (typeof s?.maxQty === 'number' && Number.isFinite(s.maxQty)) {
      item.maxQty = Math.max(1, Math.round(s.maxQty));
    }
    if (typeof s?.packSummary === 'string' && s.packSummary.trim()) {
      item.packSummary = s.packSummary.trim().slice(0, 80);
    }
    if (typeof s?.description === 'string' && s.description.trim()) {
      item.description = s.description.trim().slice(0, 400);
    }
    if (typeof s?.imageUrl === 'string' && s.imageUrl.trim()) {
      item.imageUrl = s.imageUrl.trim().slice(0, 45000);
    }
    if (typeof s?.servesLabel === 'string' && s.servesLabel.trim()) {
      item.servesLabel = s.servesLabel.trim().slice(0, 60);
    }
    if (typeof s?.allergens === 'string' && s.allergens.trim()) {
      item.allergens = s.allergens.trim().slice(0, 140);
    }
    if (typeof s?.dietaryNotes === 'string' && s.dietaryNotes.trim()) {
      item.dietaryNotes = s.dietaryNotes.trim().slice(0, 100);
    }
    return item;
  });
}

function sanitizeWorkPhotosList(raw?: ProviderProfile['workPhotos']): ProviderProfile['workPhotos'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p) => p && typeof p.url === 'string' && p.url.trim().length > 0)
    .slice(0, 24)
    .map((p, idx) => ({
      id: String(p.id || `photo-${idx + 1}`).slice(0, 80),
      url: String(p.url).slice(0, 145000),
      caption: String(p.caption || 'Work sample').trim().slice(0, 160),
      ...(typeof p.subCategory === 'string' && p.subCategory.trim()
        ? { subCategory: p.subCategory.trim().slice(0, 60) }
        : {}),
    }));
}

function sanitizeWorkingSchedule(raw?: WorkingSchedule): WorkingSchedule | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const days: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const cleaned = {} as WorkingSchedule;
  for (const day of days) {
    const entry = raw[day];
    cleaned[day] = {
      closed: Boolean(entry?.closed),
      openTime: String(entry?.openTime || '08:00').slice(0, 10),
      closeTime: String(entry?.closeTime || '17:00').slice(0, 10),
    };
  }
  return cleaned;
}

function sanitizeSpecialOccasions(raw?: SpecialOccasionItem[]): SpecialOccasionItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const validReasons = ['illness', 'important_function', 'holiday_leave', 'special_hours', 'other'];
  return raw.slice(0, 30).map((item, idx) => {
    const out: SpecialOccasionItem = {
      id: String(item?.id || `occ-${idx + 1}`).slice(0, 80),
      startDate: String(item?.startDate || '').slice(0, 16),
      reasonType: validReasons.includes(String(item?.reasonType))
        ? item.reasonType
        : 'other',
      title: String(item?.title || 'Special notice').trim().slice(0, 100) || 'Special notice',
      status: item?.status === 'custom_hours' ? 'custom_hours' : 'closed',
    };
    if (typeof item?.endDate === 'string' && item.endDate.trim()) {
      out.endDate = item.endDate.trim().slice(0, 16);
    }
    if (out.status === 'custom_hours') {
      out.openTime = String(item?.openTime || '08:00').slice(0, 10);
      out.closeTime = String(item?.closeTime || '13:00').slice(0, 10);
    }
    if (typeof item?.note === 'string' && item.note.trim()) {
      out.note = item.note.trim().slice(0, 240);
    }
    return out;
  });
}

function sanitizePublicHolidayPolicy(raw?: PublicHolidayPolicy): PublicHolidayPolicy | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const validModes = ['closed', 'open_standard', 'reduced_hours', 'by_appointment'];
  const out: PublicHolidayPolicy = {
    enabled: Boolean(raw.enabled),
    mode: validModes.includes(String(raw.mode)) ? raw.mode : 'closed',
  };
  if (typeof raw.openTime === 'string' && raw.openTime.trim()) {
    out.openTime = raw.openTime.trim().slice(0, 10);
  }
  if (typeof raw.closeTime === 'string' && raw.closeTime.trim()) {
    out.closeTime = raw.closeTime.trim().slice(0, 10);
  }
  if (typeof raw.note === 'string' && raw.note.trim()) {
    out.note = raw.note.trim().slice(0, 240);
  }
  return out;
}

const VALID_AVATAR_SHAPES: AvatarShape[] = [
  'square',
  'circle',
  'rounded',
  'pentagon',
  'hexagon',
  'octagon',
  'star',
  'shield',
];

function sanitizeAvatarShape(raw?: unknown): AvatarShape | undefined {
  return typeof raw === 'string' && VALID_AVATAR_SHAPES.includes(raw as AvatarShape)
    ? (raw as AvatarShape)
    : undefined;
}

function sanitizeCoverFitMode(raw?: unknown): CoverFitMode | undefined {
  return raw === 'cover' || raw === 'contain_border' ? raw : undefined;
}

function sanitizeCoverAspectPreset(raw?: unknown): CoverAspectPreset | undefined {
  return raw === 'facebook' || raw === 'instagram' || raw === 'wide' || raw === 'free'
    ? raw
    : undefined;
}

function sanitizeExternalLinks(raw?: unknown): ExternalLinkItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: ExternalLinkItem[] = [];
  for (let idx = 0; idx < Math.min(raw.length, 12); idx += 1) {
    const item = raw[idx];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const url = typeof r.url === 'string' ? r.url.trim().slice(0, 240) : '';
    if (!url) continue;
    const label =
      typeof r.label === 'string' && r.label.trim()
        ? r.label.trim().slice(0, 60)
        : 'Website Link';
    cleaned.push({
      id: sanitizeIdPart(String(r.id || `lnk-${idx + 1}`), 60),
      label,
      url,
    });
  }
  return cleaned;
}

function sanitizeAttachmentDoc(raw?: unknown): AttachmentDoc | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const dataUrl = typeof r.dataUrl === 'string' ? r.dataUrl.slice(0, 360000) : '';
  if (!dataUrl) return undefined;
  const out: AttachmentDoc = {
    id: sanitizeIdPart(String(r.id || `att-${Date.now()}`), 80),
    name: String(r.name || 'Document').trim().slice(0, 140) || 'Document',
    mimeType: String(r.mimeType || 'application/octet-stream').slice(0, 140),
    dataUrl,
  };
  if (typeof r.sizeBytes === 'number' && Number.isFinite(r.sizeBytes)) {
    out.sizeBytes = Math.max(0, Math.round(r.sizeBytes));
  }
  if (typeof r.uploadedAt === 'string' && r.uploadedAt.trim()) {
    out.uploadedAt = r.uploadedAt.trim().slice(0, 40);
  }
  return out;
}

function sanitizeAttachmentList(raw?: unknown, maxItems = 15): AttachmentDoc[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .slice(0, maxItems)
    .map((item) => sanitizeAttachmentDoc(item))
    .filter((item): item is AttachmentDoc => Boolean(item));
  return list;
}

function splitPriceAttachmentsForCloud(raw?: unknown): {
  inline: AttachmentDoc[];
  overflow: AttachmentDoc[];
  hasExtraPriceFiles: boolean;
} {
  if (!Array.isArray(raw)) {
    return { inline: [], overflow: [], hasExtraPriceFiles: false };
  }
  const all = raw
    .slice(0, 100)
    .map((item) => sanitizeAttachmentDoc(item))
    .filter((item): item is AttachmentDoc => Boolean(item));
  const inline: AttachmentDoc[] = [];
  const overflow: AttachmentDoc[] = [];
  let inlineBytes = 0;

  for (const docItem of all) {
    const itemBytes = (docItem.dataUrl?.length || 0) + (docItem.name?.length || 0) + 200;
    if (inline.length < 15 && inlineBytes + itemBytes <= 450000) {
      inline.push(docItem);
      inlineBytes += itemBytes;
    } else {
      overflow.push(docItem);
    }
  }
  return {
    inline,
    overflow,
    hasExtraPriceFiles: overflow.length > 0,
  };
}

async function syncProviderPriceFilesSubcollection(
  providerId: string,
  overflowDocs: AttachmentDoc[]
): Promise<void> {
  const colRef = collection(db, 'providers', providerId, 'priceListFiles');
  const existingIds = new Set<string>();
  try {
    const snap = await getDocs(colRef);
    snap.forEach((d) => existingIds.add(d.id));
  } catch {
    // Subcollection may not exist yet
  }

  const desiredIds = new Set(overflowDocs.map((d) => d.id));
  const ops: Array<
    | { type: 'delete'; id: string }
    | { type: 'set'; doc: AttachmentDoc; order: number }
  > = [];

  for (const oldId of existingIds) {
    if (!desiredIds.has(oldId)) {
      ops.push({ type: 'delete', id: oldId });
    }
  }
  overflowDocs.forEach((att, idx) => {
    ops.push({ type: 'set', doc: att, order: idx });
  });

  // Chunk batch commits at 15 operations so Firestore never rejects payload size
  for (let i = 0; i < ops.length; i += 15) {
    const chunk = ops.slice(i, i + 15);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'delete') {
        batch.delete(doc(db, 'providers', providerId, 'priceListFiles', op.id));
      } else {
        batch.set(doc(db, 'providers', providerId, 'priceListFiles', op.doc.id), {
          id: op.doc.id,
          name: op.doc.name,
          mimeType: op.doc.mimeType,
          dataUrl: op.doc.dataUrl,
          sizeBytes: op.doc.sizeBytes ?? 0,
          uploadedAt: op.doc.uploadedAt || new Date().toISOString().slice(0, 10),
          sortOrder: op.order,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  }
}

export async function loadProviderPriceListFilesInCloud(
  providerId: string
): Promise<AttachmentDoc[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'providers', providerId, 'priceListFiles'), limit(100))
    );
    const rows: Array<{ order: number; doc: AttachmentDoc }> = [];
    snap.forEach((d) => {
      const data = d.data();
      const parsed = sanitizeAttachmentDoc({ ...data, id: d.id });
      if (parsed) {
        rows.push({ order: Number(data.sortOrder) || 0, doc: parsed });
      }
    });
    rows.sort((a, b) => a.order - b.order);
    return rows.map((r) => r.doc);
  } catch {
    return [];
  }
}

function sanitizeTermsConsent(raw?: unknown): TermsConsentRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const planType =
    r.planType === 'monthly_recurring' || r.planType === 'multi_month'
      ? r.planType
      : 'one_off';
  const months =
    planType === 'multi_month'
      ? Math.max(2, Math.min(24, Math.round(Number(r.months) || 2)))
      : planType === 'monthly_recurring'
      ? Math.max(1, Math.min(24, Math.round(Number(r.months) || 1)))
      : 1;
  const out: TermsConsentRecord = {
    accepted: Boolean(r.accepted),
    acceptedAt: String(r.acceptedAt || new Date().toISOString()).slice(0, 40),
    version: String(r.version || '2026-v1').slice(0, 40),
    signerName: String(r.signerName || 'Business Owner').trim().slice(0, 100) || 'Business Owner',
    businessName: String(r.businessName || 'Local Business').trim().slice(0, 100) || 'Local Business',
    planType,
    months,
    totalAmountZar: Math.max(0, Math.min(100000, Math.round(Number(r.totalAmountZar) || 0))),
    summary: String(r.summary || 'Agreed to 8420 Pages listing & billing terms').trim().slice(0, 400),
  };
  if (planType === 'monthly_recurring' && typeof r.billingDayOfMonth === 'number') {
    out.billingDayOfMonth = Math.max(1, Math.min(31, Math.round(r.billingDayOfMonth)));
  }
  return out;
}

function sanitizeQualificationsList(raw?: QualificationItem[]): QualificationItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((q) => q && (String(q.name || '').trim() || String(q.institution || '').trim()))
    .slice(0, 20)
    .map((q, idx) => {
      const cleanAtt = sanitizeAttachmentDoc(q.attachment);
      const out: QualificationItem = {
        id: String(q.id || `qual-${idx + 1}`).slice(0, 80),
        name: String(q.name || '').trim().slice(0, 120),
        level: String(q.level || 'Certificate').trim().slice(0, 80),
        institution: String(q.institution || '').trim().slice(0, 120),
      };
      if (typeof q.year === 'string' && q.year.trim()) {
        out.year = q.year.trim().slice(0, 10);
      }
      if (cleanAtt) {
        out.attachment = cleanAtt;
      }
      return out;
    });
}

function sanitizeSubscriptionPlan(
  raw?: SubscriptionBillingPlan
): SubscriptionBillingPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const planType =
    raw.planType === 'monthly_recurring' || raw.planType === 'multi_month'
      ? raw.planType
      : 'one_off';
  const months =
    planType === 'multi_month'
      ? Math.max(2, Math.min(24, Math.round(Number(raw.months) || 3)))
      : planType === 'monthly_recurring'
      ? Math.max(1, Math.min(24, Math.round(Number(raw.months) || 1)))
      : 1;
  const out: SubscriptionBillingPlan = {
    planType,
    months,
  };
  if (planType === 'monthly_recurring' && typeof raw.billingDayOfMonth === 'number') {
    out.billingDayOfMonth = Math.max(1, Math.min(31, Math.round(raw.billingDayOfMonth)));
  }
  if (typeof raw.totalAmountZar === 'number' && Number.isFinite(raw.totalAmountZar)) {
    out.totalAmountZar = Math.max(0, Math.min(100000, Math.round(raw.totalAmountZar)));
  }
  if (typeof raw.acceptedTermsAt === 'string' && raw.acceptedTermsAt.trim()) {
    out.acceptedTermsAt = raw.acceptedTermsAt.trim().slice(0, 40);
  }
  return out;
}

function sanitizeProfileSections(
  rawSections?: ProfileSectionConfig[]
): ProfileSectionConfig[] | undefined {
  if (!Array.isArray(rawSections)) return undefined;
  return rawSections.slice(0, 20).map((sec, idx) => ({
    id: String(sec.id || `sec-${idx + 1}`).slice(0, 80),
    kind: sec.kind || 'custom',
    title: String(sec.title || 'Section').trim().slice(0, 60) || 'Section',
    enabled: Boolean(sec.enabled),
    content: typeof sec.content === 'string' ? sec.content.slice(0, 2000) : '',
    entries: Array.isArray(sec.entries)
      ? sec.entries.slice(0, 30).map((e, eIdx) => ({
          id: String(e.id || `entry-${eIdx + 1}`).slice(0, 80),
          heading: String(e.heading || '').slice(0, 140),
          detail: typeof e.detail === 'string' ? e.detail.slice(0, 500) : '',
          badge: typeof e.badge === 'string' ? e.badge.slice(0, 60) : '',
        }))
      : [],
  }));
}

function readMirroredSectionsMap(): Record<string, ProfileSectionConfig[]> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(PROVIDER_SECTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getMirroredProfileSections(providerId: string): ProfileSectionConfig[] | undefined {
  const map = readMirroredSectionsMap();
  return Array.isArray(map[providerId]) ? sanitizeProfileSections(map[providerId]) : undefined;
}

function setMirroredProfileSections(
  providerId: string,
  sections?: ProfileSectionConfig[]
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !Array.isArray(sections)) return;
    const map = readMirroredSectionsMap();
    const cleaned = sanitizeProfileSections(sections);
    if (cleaned) {
      map[providerId] = cleaned;
      window.localStorage.setItem(PROVIDER_SECTIONS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore localStorage quota issues
  }
}

function readMirroredExtrasMap(): Record<string, MirroredProviderExtras> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(PROVIDER_EXTENDED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getMirroredProviderExtras(providerId: string): MirroredProviderExtras {
  const map = readMirroredExtrasMap();
  const entry = map[providerId];
  return entry && typeof entry === 'object' ? entry : {};
}

function setMirroredProviderExtras(providerId: string, patch: MirroredProviderExtras): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const map = readMirroredExtrasMap();
    const existing = map[providerId] && typeof map[providerId] === 'object' ? map[providerId] : {};
    map[providerId] = stripUndefined({ ...existing, ...patch });
    window.localStorage.setItem(PROVIDER_EXTENDED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore localStorage quota issues
  }
}

function isFirestorePermissionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    code === 'permission-denied' ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  );
}

function buildTier2Payload(payload: Record<string, unknown>): Record<string, unknown> {
  const next = { ...payload };
  for (const key of STRUCTURED_V2_PROVIDER_KEYS) {
    delete next[key];
  }
  return next;
}

function buildTier3CorePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (LEGACY_PROVIDER_CORE_KEYS.has(k)) {
      next[k] = v;
    }
  }
  return next;
}

async function writeProviderDocWithFallback(
  mode: 'set' | 'update',
  providerRef: ReturnType<typeof doc>,
  payload: Record<string, unknown>
): Promise<void> {
  const execWrite = (data: Record<string, unknown>) =>
    mode === 'set' ? setDoc(providerRef, data) : updateDoc(providerRef, data);

  try {
    await execWrite(payload);
  } catch (err1) {
    if (!isFirestorePermissionError(err1)) {
      throw err1;
    }
    const tier2 = buildTier2Payload(payload);
    try {
      await execWrite(tier2);
    } catch (err2) {
      if (!isFirestorePermissionError(err2)) {
        throw err2;
      }
      const tier3 = buildTier3CorePayload(tier2);
      if (Object.keys(tier3).length === 0) {
        throw err2;
      }
      await execWrite(tier3);
    }
  }
}

function mapProviderDoc(raw: Record<string, unknown>, id: string): ProviderProfile {
  const extras = getMirroredProviderExtras(id);
  const cloudSections = Array.isArray(raw.profileSections)
    ? sanitizeProfileSections(raw.profileSections as ProfileSectionConfig[])
    : undefined;
  const mirroredSections = cloudSections ?? extras.profileSections ?? getMirroredProfileSections(id);

  const workingSchedule =
    sanitizeWorkingSchedule(raw.workingSchedule as WorkingSchedule | undefined) ??
    extras.workingSchedule;
  const specialOccasions =
    sanitizeSpecialOccasions(raw.specialOccasions as SpecialOccasionItem[] | undefined) ??
    extras.specialOccasions;
  const publicHolidayPolicy =
    sanitizePublicHolidayPolicy(raw.publicHolidayPolicy as PublicHolidayPolicy | undefined) ??
    extras.publicHolidayPolicy;
  const qualificationsList =
    sanitizeQualificationsList(raw.qualificationsList as QualificationItem[] | undefined) ??
    extras.qualificationsList;
  const subscriptionPlan =
    sanitizeSubscriptionPlan(raw.subscriptionPlan as SubscriptionBillingPlan | undefined) ??
    extras.subscriptionPlan;

  const avatarShape = sanitizeAvatarShape(raw.avatarShape) ?? sanitizeAvatarShape(extras.avatarShape);
  const coverFitMode = sanitizeCoverFitMode(raw.coverFitMode) ?? sanitizeCoverFitMode(extras.coverFitMode);
  const coverAspectPreset =
    sanitizeCoverAspectPreset(raw.coverAspectPreset) ??
    sanitizeCoverAspectPreset(extras.coverAspectPreset);
  const typedPriceList =
    typeof raw.typedPriceList === 'string' && raw.typedPriceList.length > 0
      ? raw.typedPriceList
      : extras.typedPriceList;
  const priceListAttachments =
    sanitizeAttachmentList(raw.priceListAttachments, 15) ??
    sanitizeAttachmentList(extras.priceListAttachments, 100);
  const hasExtraPriceFiles =
    raw.hasExtraPriceFiles !== undefined
      ? Boolean(raw.hasExtraPriceFiles)
      : Boolean(extras.hasExtraPriceFiles);
  const termsConsent = sanitizeTermsConsent(raw.termsConsent) ?? sanitizeTermsConsent(extras.termsConsent);

  const coverPhoto =
    typeof raw.coverPhoto === 'string' && raw.coverPhoto.length > 0
      ? raw.coverPhoto
      : extras.coverPhoto;
  const contactStartTime =
    typeof raw.contactStartTime === 'string' && raw.contactStartTime.length > 0
      ? raw.contactStartTime
      : extras.contactStartTime;
  const contactEndTime =
    typeof raw.contactEndTime === 'string' && raw.contactEndTime.length > 0
      ? raw.contactEndTime
      : extras.contactEndTime;
  const contactInstructions =
    typeof raw.contactInstructions === 'string'
      ? raw.contactInstructions.trim().slice(0, 500)
      : typeof extras.contactInstructions === 'string'
      ? extras.contactInstructions.trim().slice(0, 500)
      : undefined;
  const websiteUrl =
    typeof raw.websiteUrl === 'string' && raw.websiteUrl.length > 0
      ? raw.websiteUrl
      : extras.websiteUrl;
  const customLinks =
    sanitizeExternalLinks(raw.customLinks) ?? sanitizeExternalLinks(extras.customLinks);
  const idNumberHash =
    typeof raw.idNumberHash === 'string' && raw.idNumberHash.length >= 16
      ? raw.idNumberHash
      : extras.idNumberHash;
  const idNumberMasked =
    typeof raw.idNumberMasked === 'string' && raw.idNumberMasked.length > 0
      ? raw.idNumberMasked
      : extras.idNumberMasked;
  const publishedAt =
    typeof raw.publishedAt === 'string' && raw.publishedAt.length > 0
      ? raw.publishedAt
      : extras.publishedAt;

  const registrationIdType =
    raw.registrationIdType === 'cipc' || raw.registrationIdType === 'sa_id'
      ? (raw.registrationIdType as RegistrationIdType)
      : extras.registrationIdType;
  const rawTier =
    raw.listingTier === 'basic' || raw.listingTier === 'featured'
      ? (raw.listingTier as ListingTier)
      : extras.listingTier;
  const subStatus = (raw.subscriptionStatus as ProviderProfile['subscriptionStatus']) || 'expired';
  const listingTier: ListingTier =
    rawTier ?? (subStatus === 'active' ? 'featured' : 'basic');
  const cipcRegistered =
    raw.cipcRegistered !== undefined
      ? Boolean(raw.cipcRegistered)
      : extras.cipcRegistered !== undefined
      ? Boolean(extras.cipcRegistered)
      : registrationIdType === 'cipc';
  const tradeCertified =
    raw.tradeCertified !== undefined
      ? Boolean(raw.tradeCertified)
      : extras.tradeCertified !== undefined
      ? Boolean(extras.tradeCertified)
      : false;
  const consentAcceptedAt =
    typeof raw.consentAcceptedAt === 'string' && raw.consentAcceptedAt.length > 0
      ? raw.consentAcceptedAt
      : extras.consentAcceptedAt;
  const popularServiceIds =
    sanitizePopularServiceIds(raw.popularServiceIds) ?? sanitizePopularServiceIds(extras.popularServiceIds);
  const showRecentWorkInQuickView =
    raw.showRecentWorkInQuickView !== undefined
      ? Boolean(raw.showRecentWorkInQuickView)
      : extras.showRecentWorkInQuickView !== undefined
      ? Boolean(extras.showRecentWorkInQuickView)
      : true;

  return {
    id,
    ownerUid: String(raw.ownerUid || ''),
    businessName: String(raw.businessName || ''),
    ownerName: String(raw.ownerName || ''),
    category: String(raw.category || ''),
    description: String(raw.description || ''),
    services: Array.isArray(raw.services) ? (raw.services as ProviderProfile['services']) : [],
    serviceArea: String(raw.serviceArea || ''),
    workingHours: String(raw.workingHours || ''),
    ...(workingSchedule ? { workingSchedule } : {}),
    ...(specialOccasions ? { specialOccasions } : {}),
    ...(publicHolidayPolicy ? { publicHolidayPolicy } : {}),
    phone: String(raw.phone || ''),
    phoneVerified: Boolean(raw.phoneVerified),
    email: String(raw.email || ''),
    profilePhoto: String(raw.profilePhoto || ''),
    ...(avatarShape ? { avatarShape } : {}),
    ...(coverPhoto ? { coverPhoto } : {}),
    ...(coverFitMode ? { coverFitMode } : {}),
    ...(coverAspectPreset ? { coverAspectPreset } : {}),
    workPhotos: Array.isArray(raw.workPhotos)
      ? (raw.workPhotos as ProviderProfile['workPhotos'])
      : [],
    ...(typedPriceList ? { typedPriceList } : {}),
    ...(priceListAttachments && priceListAttachments.length > 0
      ? { priceListAttachments }
      : {}),
    ...(hasExtraPriceFiles ? { hasExtraPriceFiles } : {}),
    yearsExperience: Number(raw.yearsExperience) || 0,
    qualifications: String(raw.qualifications || ''),
    ...(qualificationsList ? { qualificationsList } : {}),
    ...(mirroredSections ? { profileSections: mirroredSections } : {}),
    approvalStatus: (raw.approvalStatus as ProviderProfile['approvalStatus']) || 'pending',
    ...(typeof raw.rejectionReason === 'string' ? { rejectionReason: raw.rejectionReason } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    subscriptionStatus: subStatus,
    subscriptionEndsAt: String(raw.subscriptionEndsAt || ''),
    ...(subscriptionPlan ? { subscriptionPlan } : {}),
    ...(termsConsent ? { termsConsent } : {}),
    profileViews: Number(raw.profileViews) || 0,
    requestsReceived: Number(raw.requestsReceived) || 0,
    joinedAt: String(raw.joinedAt || tsToDateStr(raw.createdAt)),
    ...(contactStartTime ? { contactStartTime } : {}),
    ...(contactEndTime ? { contactEndTime } : {}),
    allowInAppChat:
      raw.allowInAppChat !== undefined ? raw.allowInAppChat !== false : extras.allowInAppChat !== false,
    allowCall: raw.allowCall !== undefined ? raw.allowCall !== false : extras.allowCall !== false,
    allowWhatsApp:
      raw.allowWhatsApp !== undefined ? raw.allowWhatsApp !== false : extras.allowWhatsApp !== false,
    allowEmail:
      raw.allowEmail !== undefined ? raw.allowEmail !== false : extras.allowEmail !== false,
    ...(contactInstructions ? { contactInstructions } : {}),
    ...(websiteUrl ? { websiteUrl } : {}),
    ...(customLinks && customLinks.length > 0 ? { customLinks } : {}),
    ...(idNumberHash ? { idNumberHash } : {}),
    ...(idNumberMasked ? { idNumberMasked } : {}),
    ...(registrationIdType ? { registrationIdType } : {}),
    listingTier,
    ...(cipcRegistered ? { cipcRegistered } : {}),
    ...(tradeCertified ? { tradeCertified } : {}),
    ...(consentAcceptedAt ? { consentAcceptedAt } : {}),
    ...(popularServiceIds ? { popularServiceIds } : {}),
    showRecentWorkInQuickView,
  };
}

function buildProviderSeedPayload(p: ProviderProfile): Record<string, unknown> {
  const cleanSchedule = sanitizeWorkingSchedule(p.workingSchedule);
  const cleanOccasions = sanitizeSpecialOccasions(p.specialOccasions);
  const cleanHoliday = sanitizePublicHolidayPolicy(p.publicHolidayPolicy);
  const cleanQuals = sanitizeQualificationsList(p.qualificationsList);
  const cleanPlan = sanitizeSubscriptionPlan(p.subscriptionPlan);
  const cleanAvatarShape = sanitizeAvatarShape(p.avatarShape);
  const cleanCoverFitMode = sanitizeCoverFitMode(p.coverFitMode);
  const cleanCoverAspectPreset = sanitizeCoverAspectPreset(p.coverAspectPreset);
  const splitPrice = splitPriceAttachmentsForCloud(p.priceListAttachments);
  const cleanTermsConsent = sanitizeTermsConsent(p.termsConsent);
  const cleanCustomLinks = sanitizeExternalLinks(p.customLinks);

  const payload: Record<string, unknown> = {
    id: p.id,
    ownerUid: p.ownerUid,
    businessName: (p.businessName || 'Local Business').slice(0, 100),
    ownerName: (p.ownerName || 'Business Owner').slice(0, 80),
    category: (p.category || 'Other Services').slice(0, 60),
    description: (p.description || '').slice(0, 1000),
    services: sanitizeServicesList(p.services),
    serviceArea: (p.serviceArea || '').slice(0, 160),
    workingHours: (p.workingHours || '').slice(0, 160),
    ...(cleanSchedule ? { workingSchedule: cleanSchedule } : {}),
    ...(cleanOccasions ? { specialOccasions: cleanOccasions } : {}),
    ...(cleanHoliday ? { publicHolidayPolicy: cleanHoliday } : {}),
    phone: (p.phone || '').slice(0, 30),
    phoneVerified: Boolean(p.phoneVerified),
    email: (p.email || '').slice(0, 160),
    profilePhoto: (p.profilePhoto || 'avatar:84:#1B5E3F').slice(0, 145000),
    ...(cleanAvatarShape ? { avatarShape: cleanAvatarShape } : {}),
    ...(p.coverPhoto ? { coverPhoto: p.coverPhoto.slice(0, 145000) } : {}),
    ...(cleanCoverFitMode ? { coverFitMode: cleanCoverFitMode } : {}),
    ...(cleanCoverAspectPreset ? { coverAspectPreset: cleanCoverAspectPreset } : {}),
    workPhotos: sanitizeWorkPhotosList(p.workPhotos),
    ...(p.typedPriceList ? { typedPriceList: p.typedPriceList.slice(0, 4000) } : {}),
    ...(splitPrice.inline.length > 0 ? { priceListAttachments: splitPrice.inline } : {}),
    ...(splitPrice.hasExtraPriceFiles ? { hasExtraPriceFiles: true } : {}),
    yearsExperience: Math.max(0, Math.min(80, Math.round(Number(p.yearsExperience) || 0))),
    qualifications: (p.qualifications || '').slice(0, 240),
    ...(cleanQuals ? { qualificationsList: cleanQuals } : {}),
    ...(Array.isArray(p.profileSections)
      ? { profileSections: sanitizeProfileSections(p.profileSections) }
      : {}),
    approvalStatus: p.approvalStatus || 'approved',
    ...(p.publishedAt ? { publishedAt: p.publishedAt.slice(0, 32) } : {}),
    subscriptionStatus: p.subscriptionStatus || 'active',
    subscriptionEndsAt: (p.subscriptionEndsAt || '').slice(0, 32),
    ...(cleanPlan ? { subscriptionPlan: cleanPlan } : {}),
    ...(cleanTermsConsent ? { termsConsent: cleanTermsConsent } : {}),
    profileViews: Math.max(0, Math.round(Number(p.profileViews) || 0)),
    requestsReceived: Math.max(0, Math.round(Number(p.requestsReceived) || 0)),
    joinedAt: (p.joinedAt || new Date().toISOString().slice(0, 10)).slice(0, 32),
    ...(p.contactStartTime ? { contactStartTime: p.contactStartTime.slice(0, 10) } : {}),
    ...(p.contactEndTime ? { contactEndTime: p.contactEndTime.slice(0, 10) } : {}),
    ...(p.allowInAppChat !== undefined ? { allowInAppChat: Boolean(p.allowInAppChat) } : {}),
    ...(p.allowCall !== undefined ? { allowCall: Boolean(p.allowCall) } : {}),
    ...(p.allowWhatsApp !== undefined ? { allowWhatsApp: Boolean(p.allowWhatsApp) } : {}),
    ...(p.allowEmail !== undefined ? { allowEmail: Boolean(p.allowEmail) } : {}),
    ...(p.contactInstructions ? { contactInstructions: p.contactInstructions.trim().slice(0, 500) } : {}),
    ...(p.websiteUrl ? { websiteUrl: p.websiteUrl.trim().slice(0, 240) } : {}),
    ...(cleanCustomLinks && cleanCustomLinks.length > 0 ? { customLinks: cleanCustomLinks } : {}),
    ...(p.idNumberHash ? { idNumberHash: p.idNumberHash.slice(0, 64) } : {}),
    ...(p.idNumberMasked ? { idNumberMasked: p.idNumberMasked.slice(0, 24) } : {}),
    ...(p.registrationIdType ? { registrationIdType: p.registrationIdType } : {}),
    listingTier: p.listingTier ?? (p.subscriptionStatus === 'active' ? 'featured' : 'basic'),
    ...(p.cipcRegistered !== undefined ? { cipcRegistered: Boolean(p.cipcRegistered) } : {}),
    ...(p.tradeCertified !== undefined ? { tradeCertified: Boolean(p.tradeCertified) } : {}),
    ...(p.consentAcceptedAt ? { consentAcceptedAt: p.consentAcceptedAt.slice(0, 40) } : {}),
    ...(sanitizePopularServiceIds(p.popularServiceIds)
      ? { popularServiceIds: sanitizePopularServiceIds(p.popularServiceIds) }
      : {}),
    ...(p.showRecentWorkInQuickView !== undefined
      ? { showRecentWorkInQuickView: Boolean(p.showRecentWorkInQuickView) }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (p.rejectionReason) {
    payload.rejectionReason = p.rejectionReason.slice(0, 300);
  }
  return payload;
}

function buildMissingProviderFieldDefaults(
  providerId: string,
  existingData: Record<string, unknown>,
  cleanUpdates: Record<string, unknown>
): void {
  const sample = INITIAL_MARKETPLACE_STATE.providers.find((p) => p.id === providerId);
  const fallback = sample ? buildProviderSeedPayload(sample) : null;
  const requiredDefaults: Record<string, unknown> = {
    businessName: fallback?.businessName ?? 'Local Business',
    ownerName: fallback?.ownerName ?? 'Business Owner',
    category: fallback?.category ?? 'Other Services',
    description: fallback?.description ?? '',
    services: fallback?.services ?? [],
    serviceArea: fallback?.serviceArea ?? 'Postmasburg',
    workingHours: fallback?.workingHours ?? 'Mon-Fri 08:00-17:00',
    phone: fallback?.phone ?? '',
    phoneVerified: fallback?.phoneVerified ?? false,
    email: fallback?.email ?? '',
    profilePhoto: fallback?.profilePhoto ?? 'avatar:84:#1B5E3F',
    workPhotos: fallback?.workPhotos ?? [],
    yearsExperience: fallback?.yearsExperience ?? 0,
    qualifications: fallback?.qualifications ?? '',
    approvalStatus: fallback?.approvalStatus ?? 'pending',
    subscriptionStatus: fallback?.subscriptionStatus ?? 'expired',
    subscriptionEndsAt: fallback?.subscriptionEndsAt ?? new Date().toISOString().slice(0, 10),
    profileViews: fallback?.profileViews ?? 0,
    requestsReceived: fallback?.requestsReceived ?? 0,
    joinedAt: fallback?.joinedAt ?? new Date().toISOString().slice(0, 10),
  };

  for (const [key, defaultVal] of Object.entries(requiredDefaults)) {
    if (existingData[key] === undefined && cleanUpdates[key] === undefined) {
      cleanUpdates[key] = defaultVal;
    }
  }
  if (Array.isArray(existingData.services) && existingData.services.length > 40 && cleanUpdates.services === undefined) {
    cleanUpdates.services = sanitizeServicesList(existingData.services as ProviderProfile['services']);
  }
  if (Array.isArray(existingData.workPhotos) && existingData.workPhotos.length > 24 && cleanUpdates.workPhotos === undefined) {
    cleanUpdates.workPhotos = sanitizeWorkPhotosList(existingData.workPhotos as ProviderProfile['workPhotos']);
  }
}

function mapRequestDoc(raw: Record<string, unknown>, id: string): ServiceRequest {
  return {
    id,
    customerId: String(raw.customerUid || ''),
    customerUid: String(raw.customerUid || ''),
    customerName: String(raw.customerName || ''),
    customerPhone: String(raw.customerPhone || ''),
    customerArea: String(raw.customerArea || ''),
    providerId: String(raw.providerId || ''),
    providerOwnerUid: String(raw.providerOwnerUid || ''),
    providerName: String(raw.providerName || ''),
    serviceNeeded: String(raw.serviceNeeded || ''),
    details: String(raw.details || ''),
    preferredTime: String(raw.preferredTime || ''),
    status: (raw.status as RequestStatus) || 'sent',
    createdAt: tsToDateStr(raw.createdAt),
    updatedAt: tsToDateStr(raw.updatedAt),
    ...(typeof raw.reviewId === 'string' ? { reviewId: raw.reviewId } : {}),
  };
}

function mapReviewDoc(raw: Record<string, unknown>, id: string): Review {
  return {
    id,
    requestId: String(raw.requestId || ''),
    providerId: String(raw.providerId || ''),
    providerOwnerUid: String(raw.providerOwnerUid || ''),
    customerId: String(raw.customerUid || ''),
    customerUid: String(raw.customerUid || ''),
    customerName: String(raw.customerName || ''),
    rating: Number(raw.rating) || 5,
    comment: String(raw.comment || ''),
    serviceName: String(raw.serviceName || ''),
    createdAt: tsToDateStr(raw.createdAt),
    hiddenByAdmin: Boolean(raw.hiddenByAdmin),
    ...(typeof raw.providerReply === 'string' ? { providerReply: raw.providerReply } : {}),
    ...(typeof raw.providerRepliedAt === 'string'
      ? { providerRepliedAt: raw.providerRepliedAt }
      : {}),
  };
}

function mapReportDoc(raw: Record<string, unknown>, id: string): ReviewReport {
  return {
    id,
    reviewId: String(raw.reviewId || ''),
    providerId: String(raw.providerId || ''),
    providerName: String(raw.providerName || ''),
    reviewAuthor: String(raw.reviewAuthor || ''),
    reviewComment: String(raw.reviewComment || ''),
    reporterUid: String(raw.reporterUid || ''),
    reporterRole: (raw.reporterRole as ReviewReport['reporterRole']) || 'customer',
    reporterName: String(raw.reporterName || ''),
    reason: String(raw.reason || ''),
    status: (raw.status as ReviewReport['status']) || 'open',
    createdAt: tsToDateStr(raw.createdAt),
  };
}

function mapOpenTownRequestDoc(raw: Record<string, unknown>, id: string): OpenTownRequest {
  return {
    id,
    customerId: String(raw.customerUid || ''),
    customerUid: String(raw.customerUid || ''),
    customerName: String(raw.customerName || ''),
    customerArea: String(raw.customerArea || ''),
    searchQuery: String(raw.searchQuery || ''),
    categoryHint: String(raw.categoryHint || ''),
    details: String(raw.details || ''),
    notifiedProviderIds: Array.isArray(raw.notifiedProviderIds)
      ? (raw.notifiedProviderIds as string[])
      : [],
    notifiedProviderOwnerUids: Array.isArray(raw.notifiedProviderOwnerUids)
      ? (raw.notifiedProviderOwnerUids as string[])
      : [],
    createdAt: tsToDateStr(raw.createdAt),
  };
}

function mapProductDoc(raw: Record<string, unknown>, id: string): MarketplaceProduct {
  const rawCond = typeof raw.condition === 'string' ? raw.condition.trim().slice(0, 40) : '';
  const cond: ProductCondition = rawCond.length > 0 ? rawCond : 'Good Used';
  const priceZar = Math.max(0, Math.round(Number(raw.priceZar) || 0));
  const rawPrev =
    typeof raw.previousPriceZar === 'number' && Number.isFinite(raw.previousPriceZar)
      ? Math.max(0, Math.round(raw.previousPriceZar))
      : 0;
  const rawCat = String(raw.category || 'Other');
  const cleanSpecs = sanitizeProductSpecs(raw.specs, rawCat);
  return {
    id,
    sellerUid: String(raw.sellerUid || ''),
    sellerName: String(raw.sellerName || 'Postmasburg Resident'),
    sellerPhone: String(raw.sellerPhone || ''),
    ...(typeof raw.sellerWhatsApp === 'string' && raw.sellerWhatsApp.trim().length > 0
      ? { sellerWhatsApp: raw.sellerWhatsApp.trim() }
      : {}),
    ...(typeof raw.sellerEmail === 'string' && raw.sellerEmail.length > 0
      ? { sellerEmail: raw.sellerEmail }
      : {}),
    title: String(raw.title || ''),
    priceZar,
    ...(rawPrev > 0 && rawPrev !== priceZar ? { previousPriceZar: rawPrev } : {}),
    category: rawCat,
    condition: cond,
    area: String(raw.area || 'Postmasburg'),
    description: String(raw.description || ''),
    photos: Array.isArray(raw.photos) ? (raw.photos as string[]) : [],
    ...(cleanSpecs ? { specs: cleanSpecs } : {}),
    status: raw.status === 'sold' ? 'sold' : 'available',
    ...(raw.hiddenFromPublic === true ? { hiddenFromPublic: true } : {}),
    createdAt: tsToDateStr(raw.createdAt),
    ...(typeof raw.contactStartTime === 'string' && raw.contactStartTime.length > 0
      ? { contactStartTime: raw.contactStartTime }
      : {}),
    ...(typeof raw.contactEndTime === 'string' && raw.contactEndTime.length > 0
      ? { contactEndTime: raw.contactEndTime }
      : {}),
    allowInAppChat: raw.allowInAppChat !== false,
    allowCall: raw.allowCall !== false,
    allowWhatsApp: raw.allowWhatsApp !== false,
    allowEmail: raw.allowEmail !== false,
    ...(typeof raw.contactInstructions === 'string' && raw.contactInstructions.trim().length > 0
      ? { contactInstructions: raw.contactInstructions.trim().slice(0, 500) }
      : {}),
  };
}

function mapListingFlagDoc(raw: Record<string, unknown>, id: string): ListingFlag {
  const validReasons: ListingFlagReason[] = [
    'suspected_scam',
    'counterfeit_or_illegal',
    'fake_contact',
    'impersonation',
    'harassment_or_spam',
    'other',
  ];
  const reasonCat = validReasons.includes(raw.reasonCategory as ListingFlagReason)
    ? (raw.reasonCategory as ListingFlagReason)
    : 'other';
  return {
    id,
    targetType: raw.targetType === 'product' ? 'product' : 'provider',
    targetId: String(raw.targetId || ''),
    targetName: String(raw.targetName || 'Listing'),
    targetOwnerUid: String(raw.targetOwnerUid || ''),
    reporterUid: String(raw.reporterUid || ''),
    reporterName: String(raw.reporterName || 'Postmasburg Resident'),
    reasonCategory: reasonCat,
    details: String(raw.details || ''),
    status:
      raw.status === 'dismissed' || raw.status === 'action_taken' ? raw.status : 'open',
    ...(typeof raw.resolutionNote === 'string' && raw.resolutionNote.length > 0
      ? { resolutionNote: raw.resolutionNote }
      : {}),
    createdAt: tsToDateStr(raw.createdAt),
  };
}

function mapPaymentDoc(raw: Record<string, unknown>, id: string): PaymentRecord {
  const gw =
    raw.gateway === 'paystack' ||
    raw.gateway === 'payfast' ||
    raw.gateway === 'yoco' ||
    raw.gateway === 'manual'
      ? raw.gateway
      : 'demo';
  const st =
    raw.status === 'pending' || raw.status === 'failed' ? raw.status : 'completed';
  const ms = raw.createdAt instanceof Timestamp ? raw.createdAt.toMillis() : Date.now();
  const cleanConsent = sanitizeTermsConsent(raw.termsConsent);
  return {
    id,
    providerId: String(raw.providerId || ''),
    businessName: String(raw.businessName || 'Local Business'),
    providerOwnerUid: String(raw.providerOwnerUid || ''),
    gateway: gw,
    amountZar: Math.max(0, Math.round(Number(raw.amountZar) || 0)),
    status: st,
    ...(typeof raw.checkoutId === 'string' && raw.checkoutId.length > 0
      ? { checkoutId: raw.checkoutId }
      : {}),
    ...(cleanConsent ? { termsConsent: cleanConsent } : {}),
    createdAt: tsToDateStr(raw.createdAt),
    createdAtMs: ms,
  };
}

function mapUserSummaryDoc(raw: Record<string, unknown>, id: string): AdminUserSummary {
  return {
    uid: String(raw.uid || id),
    displayName: String(raw.displayName || 'Postmasburg Resident'),
    area: String(raw.area || 'Postmasburg'),
    createdAt: tsToDateStr(raw.createdAt),
    updatedAt: tsToDateStr(raw.updatedAt),
  };
}

function mapSellerReviewDoc(raw: Record<string, unknown>, id: string): SellerReview {
  return {
    id,
    sellerUid: String(raw.sellerUid || ''),
    sellerName: String(raw.sellerName || 'Postmasburg Seller'),
    ...(typeof raw.productId === 'string' && raw.productId.length > 0
      ? { productId: raw.productId }
      : {}),
    ...(typeof raw.productTitle === 'string' && raw.productTitle.length > 0
      ? { productTitle: raw.productTitle }
      : {}),
    reviewerUid: String(raw.reviewerUid || ''),
    reviewerName: String(raw.reviewerName || 'Postmasburg Resident'),
    rating: Math.max(1, Math.min(5, Math.round(Number(raw.rating) || 5))),
    comment: String(raw.comment || ''),
    ...(typeof raw.sellerReply === 'string' && raw.sellerReply.length > 0
      ? { sellerReply: raw.sellerReply }
      : {}),
    ...(typeof raw.sellerRepliedAt === 'string' && raw.sellerRepliedAt.length > 0
      ? { sellerRepliedAt: raw.sellerRepliedAt }
      : {}),
    hiddenByAdmin: Boolean(raw.hiddenByAdmin),
    createdAt: tsToDateStr(raw.createdAt),
  };
}

function mapDeletedBusinessDoc(raw: Record<string, unknown>, id: string): DeletedBusinessRecord {
  return {
    id,
    providerId: String(raw.providerId || id),
    businessName: String(raw.businessName || 'Removed Business'),
    ownerUid: String(raw.ownerUid || ''),
    ownerName: String(raw.ownerName || ''),
    category: String(raw.category || ''),
    reason: String(raw.reason || ''),
    deletedByUid: String(raw.deletedByUid || ''),
    deletedByRole: raw.deletedByRole === 'admin' ? 'admin' : 'owner',
    deletedAt: tsToDateStr(raw.createdAt),
  };
}

function mapBanDoc(raw: Record<string, unknown>, id: string): BanRecord {
  return {
    id,
    targetUid: String(raw.targetUid || ''),
    ...(typeof raw.targetEmail === 'string' && raw.targetEmail ? { targetEmail: raw.targetEmail } : {}),
    ...(typeof raw.targetPhone === 'string' && raw.targetPhone ? { targetPhone: raw.targetPhone } : {}),
    ...(typeof raw.targetIdNumberHash === 'string' && raw.targetIdNumberHash
      ? { targetIdNumberHash: raw.targetIdNumberHash }
      : {}),
    ...(typeof raw.targetBusinessName === 'string' && raw.targetBusinessName
      ? { targetBusinessName: raw.targetBusinessName }
      : {}),
    reason: String(raw.reason || 'Suspended for policy violation'),
    status: raw.status === 'lifted' ? 'lifted' : 'active',
    bannedByUid: String(raw.bannedByUid || ''),
    createdAt: tsToDateStr(raw.createdAt),
  };
}

function mapBanAppealDoc(raw: Record<string, unknown>, id: string): BanAppeal {
  return {
    id,
    banId: String(raw.banId || ''),
    uid: String(raw.uid || ''),
    appellantName: String(raw.appellantName || 'Resident'),
    ...(typeof raw.email === 'string' && raw.email ? { email: raw.email } : {}),
    ...(typeof raw.phone === 'string' && raw.phone ? { phone: raw.phone } : {}),
    message: String(raw.message || ''),
    status:
      raw.status === 'reinstated' || raw.status === 'rejected' ? raw.status : 'open',
    ...(typeof raw.adminNote === 'string' && raw.adminNote ? { adminNote: raw.adminNote } : {}),
    createdAt: tsToDateStr(raw.createdAt),
  };
}

export async function ensureUserDocs(
  uid: string,
  displayName: string,
  email: string
): Promise<CustomerAccount> {
  const userRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');
  let area = 'Postmasburg Town Centre';
  let phone = '';

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: (displayName.trim() || 'Postmasburg Resident').slice(0, 80),
        area,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = userSnap.data();
      area = String(data.area || area);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists()) {
      await setDoc(privRef, {
        uid,
        phone: '',
        email: (email || '').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      const pdata = privSnap.data();
      phone = String(pdata.phone || '');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
  }

  return {
    id: uid,
    uid,
    name: displayName || 'Postmasburg Resident',
    phone,
    email,
    area,
  };
}

export async function saveUserProfileDetails(
  uid: string,
  displayName: string,
  area: string,
  phone: string,
  email: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: (displayName.trim() || 'Postmasburg Resident').slice(0, 80),
      area: (area.trim() || 'Postmasburg Town Centre').slice(0, 80),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'users', uid, 'private', 'info'), {
      uid,
      phone: phone.slice(0, 30),
      email: email.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function checkIsCloudSeeded(): Promise<{
  seeded: boolean;
  monthlyPriceZar: number;
  autoApproveListings: boolean;
  autoApproveUpdatedAt?: string;
  colorSchemeId: ColorSchemeId;
  emergencyNumbersVerifiedAt?: string;
}> {
  const localAuto = readLocalAutoApprove();
  const localScheme = readLocalColorScheme();
  const localVerifiedAt = readLocalEmergencyVerifiedAt();
  try {
    const snap = await getDoc(doc(db, 'settings', 'marketplace'));
    if (!snap.exists()) {
      return {
        seeded: false,
        monthlyPriceZar: 149,
        autoApproveListings: localAuto.enabled,
        ...(localAuto.updatedAt ? { autoApproveUpdatedAt: localAuto.updatedAt } : {}),
        colorSchemeId: localScheme,
        ...(localVerifiedAt ? { emergencyNumbersVerifiedAt: localVerifiedAt } : {}),
      };
    }
    const data = snap.data();
    const autoApprove =
      typeof data.autoApproveListings === 'boolean' ? data.autoApproveListings : localAuto.enabled;
    const autoApproveUpdatedAt =
      typeof data.autoApproveUpdatedAt === 'string' && data.autoApproveUpdatedAt.length > 0
        ? data.autoApproveUpdatedAt
        : localAuto.updatedAt;
    const colorSchemeId =
      typeof data.colorSchemeId === 'string' && data.colorSchemeId.length > 0
        ? normalizeColorSchemeId(data.colorSchemeId)
        : localScheme;
    const emergencyNumbersVerifiedAt =
      typeof data.emergencyNumbersVerifiedAt === 'string' && data.emergencyNumbersVerifiedAt.length > 0
        ? data.emergencyNumbersVerifiedAt
        : localVerifiedAt;
    writeLocalColorScheme(colorSchemeId);
    if (emergencyNumbersVerifiedAt) {
      writeLocalEmergencyVerifiedAt(emergencyNumbersVerifiedAt);
    }
    return {
      seeded: Boolean(data.seeded),
      monthlyPriceZar: Number(data.subscriptionMonthlyPriceZar) || 149,
      autoApproveListings: autoApprove,
      ...(autoApproveUpdatedAt ? { autoApproveUpdatedAt } : {}),
      colorSchemeId,
      ...(emergencyNumbersVerifiedAt ? { emergencyNumbersVerifiedAt } : {}),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    const code = (err as { code?: string })?.code || '';
    if (
      msg.includes('the client is offline') ||
      code === 'unavailable' ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      console.warn('Firestore unavailable during startup check; using local directory data.');
      return {
        seeded: false,
        monthlyPriceZar: 149,
        autoApproveListings: localAuto.enabled,
        ...(localAuto.updatedAt ? { autoApproveUpdatedAt: localAuto.updatedAt } : {}),
        colorSchemeId: localScheme,
        ...(localVerifiedAt ? { emergencyNumbersVerifiedAt: localVerifiedAt } : {}),
      };
    }
    handleFirestoreError(err, OperationType.GET, 'settings/marketplace');
  }
}

export async function seedSampleDirectoryToCloud(forceReset = false): Promise<void> {
  try {
    if (!forceReset) {
      const existing = await getDoc(doc(db, 'settings', 'marketplace'));
      if (existing.exists() && existing.data().seeded === true) {
        return;
      }
    }

    const batch1 = writeBatch(db);

    for (const catName of INITIAL_MARKETPLACE_STATE.categories) {
      const catId = catName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      batch1.set(doc(db, 'categories', catId), {
        id: catId,
        name: catName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const p of INITIAL_MARKETPLACE_STATE.providers) {
      batch1.set(doc(db, 'providers', p.id), buildProviderSeedPayload(p));
    }

    for (const rev of INITIAL_MARKETPLACE_STATE.reviews) {
      const payload: Record<string, unknown> = {
        id: rev.id,
        requestId: rev.requestId,
        providerId: rev.providerId,
        providerOwnerUid: rev.providerOwnerUid,
        customerUid: rev.customerUid,
        customerName: rev.customerName,
        rating: rev.rating,
        comment: rev.comment,
        serviceName: rev.serviceName,
        hiddenByAdmin: rev.hiddenByAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (rev.providerReply) {
        payload.providerReply = rev.providerReply;
        payload.providerRepliedAt = rev.providerRepliedAt || rev.createdAt;
      }
      batch1.set(doc(db, 'reviews', rev.id), payload);
    }

    for (const tr of INITIAL_MARKETPLACE_STATE.openTownRequests) {
      batch1.set(doc(db, 'openTownRequests', tr.id), {
        id: tr.id,
        customerUid: tr.customerUid,
        customerName: tr.customerName,
        customerArea: tr.customerArea,
        searchQuery: tr.searchQuery,
        categoryHint: tr.categoryHint,
        details: tr.details,
        notifiedProviderIds: tr.notifiedProviderIds,
        notifiedProviderOwnerUids: tr.notifiedProviderOwnerUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();

    const batch2 = writeBatch(db);

    for (const r of INITIAL_MARKETPLACE_STATE.requests) {
      const payload: Record<string, unknown> = {
        id: r.id,
        customerUid: r.customerUid,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        customerArea: r.customerArea,
        providerId: r.providerId,
        providerOwnerUid: r.providerOwnerUid,
        providerName: r.providerName,
        serviceNeeded: r.serviceNeeded,
        details: r.details,
        preferredTime: r.preferredTime,
        status: r.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (r.reviewId) {
        payload.reviewId = r.reviewId;
      }
      batch2.set(doc(db, 'requests', r.id), payload);
    }

    for (const rep of INITIAL_MARKETPLACE_STATE.reports) {
      batch2.set(doc(db, 'reports', rep.id), {
        id: rep.id,
        reviewId: rep.reviewId,
        providerId: rep.providerId,
        providerName: rep.providerName,
        reviewAuthor: rep.reviewAuthor,
        reviewComment: rep.reviewComment,
        reporterUid: rep.reporterUid,
        reporterRole: rep.reporterRole,
        reporterName: rep.reporterName,
        reason: rep.reason,
        status: rep.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const prod of INITIAL_MARKETPLACE_STATE.products) {
      batch2.set(doc(db, 'products', prod.id), {
        id: prod.id,
        sellerUid: prod.sellerUid,
        sellerName: prod.sellerName,
        sellerPhone: prod.sellerPhone,
        title: prod.title,
        priceZar: Math.max(0, Math.round(Number(prod.priceZar) || 0)),
        category: prod.category,
        condition: prod.condition,
        area: prod.area,
        description: prod.description,
        photos: prod.photos.slice(0, 30),
        status: prod.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const srev of INITIAL_MARKETPLACE_STATE.sellerReviews) {
      const payload: Record<string, unknown> = {
        id: srev.id,
        sellerUid: srev.sellerUid,
        sellerName: srev.sellerName.slice(0, 80),
        ...(srev.productId ? { productId: srev.productId } : {}),
        ...(srev.productTitle ? { productTitle: srev.productTitle.slice(0, 120) } : {}),
        reviewerUid: srev.reviewerUid,
        reviewerName: srev.reviewerName.slice(0, 80),
        rating: srev.rating,
        comment: srev.comment.slice(0, 1000),
        hiddenByAdmin: srev.hiddenByAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (srev.sellerReply) {
        payload.sellerReply = srev.sellerReply.slice(0, 600);
        payload.sellerRepliedAt = srev.sellerRepliedAt || srev.createdAt;
      }
      batch2.set(doc(db, 'sellerReviews', srev.id), payload);
    }

    const localAuto = readLocalAutoApprove();
    const localScheme = readLocalColorScheme();
    const localVerifiedAt = readLocalEmergencyVerifiedAt();
    batch2.set(doc(db, 'settings', 'marketplace'), {
      id: 'marketplace',
      seeded: true,
      subscriptionMonthlyPriceZar: INITIAL_MARKETPLACE_STATE.subscriptionMonthlyPriceZar,
      autoApproveListings: localAuto.enabled,
      ...(localAuto.updatedAt ? { autoApproveUpdatedAt: localAuto.updatedAt } : {}),
      colorSchemeId: localScheme,
      ...(localVerifiedAt ? { emergencyNumbersVerifiedAt: localVerifiedAt } : {}),
      updatedAt: serverTimestamp(),
    });

    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedSampleDirectoryToCloud');
  }
}

export async function loadMarketplaceFromCloud(options: {
  uid?: string;
  isAdmin: boolean;
}): Promise<{
  seeded: boolean;
  categories: string[];
  categoryDocs: Array<{ id: string; name: string }>;
  providers: ProviderProfile[];
  reviews: Review[];
  requests: ServiceRequest[];
  reports: ReviewReport[];
  openTownRequests: OpenTownRequest[];
  products: MarketplaceProduct[];
  listingFlags: ListingFlag[];
  payments: PaymentRecord[];
  users: AdminUserSummary[];
  sellerReviews: SellerReview[];
  deletedBusinesses: DeletedBusinessRecord[];
  bans: BanRecord[];
  banAppeals: BanAppeal[];
  monthlyPriceZar: number;
  autoApproveListings: boolean;
  autoApproveUpdatedAt?: string;
  colorSchemeId: ColorSchemeId;
  emergencyNumbersVerifiedAt?: string;
}> {
  const { uid, isAdmin } = options;
  const settingInfo = await checkIsCloudSeeded();

  if (!settingInfo.seeded) {
    // Still query live Firestore providers so pending/new user businesses never vanish in pre-seed mode
    const preSeedProviderMap = new Map<string, ProviderProfile>();
    try {
      if (uid && isAdmin) {
        const snap = await getDocs(query(collection(db, 'providers'), limit(250)));
        snap.forEach((d) => preSeedProviderMap.set(d.id, mapProviderDoc(d.data(), d.id)));
      } else {
        const featuredSnap = await getDocs(
          query(
            collection(db, 'providers'),
            where('approvalStatus', '==', 'approved'),
            where('subscriptionStatus', '==', 'active'),
            limit(80)
          )
        );
        featuredSnap.forEach((d) => preSeedProviderMap.set(d.id, mapProviderDoc(d.data(), d.id)));
        if (uid) {
          const ownSnap = await getDocs(
            query(collection(db, 'providers'), where('ownerUid', '==', uid), limit(30))
          );
          ownSnap.forEach((d) => preSeedProviderMap.set(d.id, mapProviderDoc(d.data(), d.id)));
        }
      }
    } catch {
      // Fallback to initial providers if Firestore rules/network unavailable
    }

    const fallbackSampleProviders = INITIAL_MARKETPLACE_STATE.providers
      .filter((p) => !preSeedProviderMap.has(p.id))
      .map((p) => {
        const mirrored = getMirroredProfileSections(p.id);
        const extras = getMirroredProviderExtras(p.id);
        return stripUndefined({
          ...p,
          ...extras,
          ...(mirrored || extras.profileSections
            ? { profileSections: extras.profileSections ?? mirrored }
            : {}),
        });
      });
    const mergedPreSeedProviders = [
      ...Array.from(preSeedProviderMap.values()),
      ...fallbackSampleProviders,
    ];

    const preSeedProducts: MarketplaceProduct[] = [];
    try {
      const prodSnap = await getDocs(query(collection(db, 'products'), limit(80)));
      prodSnap.forEach((d) => preSeedProducts.push(mapProductDoc(d.data(), d.id)));
    } catch {
      // Fallback to initial products if rules are not published yet
    }
    const mergedProducts =
      preSeedProducts.length > 0
        ? [
            ...preSeedProducts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
            ...INITIAL_MARKETPLACE_STATE.products.filter(
              (ip) => !preSeedProducts.some((cp) => cp.id === ip.id)
            ),
          ]
        : INITIAL_MARKETPLACE_STATE.products;

    const preSeedSellerReviews: SellerReview[] = [];
    try {
      const srevSnap = await getDocs(
        query(collection(db, 'sellerReviews'), where('hiddenByAdmin', '==', false), limit(120))
      );
      srevSnap.forEach((d) => preSeedSellerReviews.push(mapSellerReviewDoc(d.data(), d.id)));
    } catch {
      // Fallback to initial seller reviews if rules/collection not yet published
    }
    const mergedSellerReviews =
      preSeedSellerReviews.length > 0
        ? [
            ...preSeedSellerReviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
            ...INITIAL_MARKETPLACE_STATE.sellerReviews.filter(
              (ir) => !preSeedSellerReviews.some((cr) => cr.id === ir.id)
            ),
          ]
        : INITIAL_MARKETPLACE_STATE.sellerReviews;

    const preSeedUsers: AdminUserSummary[] = [];
    const preSeedFlags: ListingFlag[] = [];
    const preSeedPayments: PaymentRecord[] = [];
    const preSeedDeleted: DeletedBusinessRecord[] = [];
    const preSeedBans: BanRecord[] = [];
    const preSeedAppeals: BanAppeal[] = [];

    if (uid && isAdmin) {
      try {
        const [uSnap, fSnap, pSnap, dSnap, bSnap, aSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(250))),
          getDocs(query(collection(db, 'listingFlags'), limit(120))),
          getDocs(query(collection(db, 'payments'), limit(150))),
          getDocs(query(collection(db, 'deletedBusinesses'), limit(150))),
          getDocs(query(collection(db, 'bans'), limit(150))),
          getDocs(query(collection(db, 'banAppeals'), limit(150))),
        ]);
        uSnap.forEach((d) => preSeedUsers.push(mapUserSummaryDoc(d.data(), d.id)));
        fSnap.forEach((d) => preSeedFlags.push(mapListingFlagDoc(d.data(), d.id)));
        pSnap.forEach((d) => preSeedPayments.push(mapPaymentDoc(d.data(), d.id)));
        dSnap.forEach((d) => preSeedDeleted.push(mapDeletedBusinessDoc(d.data(), d.id)));
        bSnap.forEach((d) => preSeedBans.push(mapBanDoc(d.data(), d.id)));
        aSnap.forEach((d) => preSeedAppeals.push(mapBanAppealDoc(d.data(), d.id)));
      } catch {
        // Non-fatal in pre-seed mode
      }
    } else if (uid) {
      try {
        const [myBans, myAppeals] = await Promise.all([
          getDocs(query(collection(db, 'bans'), where('targetUid', '==', uid), limit(20))),
          getDocs(query(collection(db, 'banAppeals'), where('uid', '==', uid), limit(20))),
        ]);
        myBans.forEach((d) => preSeedBans.push(mapBanDoc(d.data(), d.id)));
        myAppeals.forEach((d) => preSeedAppeals.push(mapBanAppealDoc(d.data(), d.id)));
      } catch {
        // Non-fatal if rules not yet published
      }
    }

    return {
      seeded: false,
      categories: mergeCategoryLists(INITIAL_MARKETPLACE_STATE.categories),
      categoryDocs: [],
      providers: mergedPreSeedProviders,
      reviews: INITIAL_MARKETPLACE_STATE.reviews,
      requests: INITIAL_MARKETPLACE_STATE.requests,
      reports: INITIAL_MARKETPLACE_STATE.reports,
      openTownRequests: INITIAL_MARKETPLACE_STATE.openTownRequests,
      products: mergedProducts,
      listingFlags: preSeedFlags,
      payments: preSeedPayments.sort((a, b) => b.createdAtMs - a.createdAtMs),
      users: preSeedUsers.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      sellerReviews: mergedSellerReviews,
      deletedBusinesses: preSeedDeleted.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
      bans: preSeedBans,
      banAppeals: preSeedAppeals,
      monthlyPriceZar: 149,
      autoApproveListings: settingInfo.autoApproveListings,
      ...(settingInfo.autoApproveUpdatedAt
        ? { autoApproveUpdatedAt: settingInfo.autoApproveUpdatedAt }
        : {}),
      colorSchemeId: settingInfo.colorSchemeId,
      ...(settingInfo.emergencyNumbersVerifiedAt
        ? { emergencyNumbersVerifiedAt: settingInfo.emergencyNumbersVerifiedAt }
        : {}),
    };
  }

  // Categories
  const categoryDocs: Array<{ id: string; name: string }> = [];
  try {
    const catSnap = await getDocs(query(collection(db, 'categories'), limit(200)));
    catSnap.forEach((d) => {
      categoryDocs.push({ id: d.id, name: String(d.data().name || d.id) });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'categories');
  }

  // Providers
  const providerMap = new Map<string, ProviderProfile>();
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'providers'), limit(100)));
      snap.forEach((d) => providerMap.set(d.id, mapProviderDoc(d.data(), d.id)));
    } else {
      const featuredSnap = await getDocs(
        query(
          collection(db, 'providers'),
          where('approvalStatus', '==', 'approved'),
          where('subscriptionStatus', '==', 'active'),
          limit(60)
        )
      );
      featuredSnap.forEach((d) => providerMap.set(d.id, mapProviderDoc(d.data(), d.id)));

      if (uid) {
        const ownSnap = await getDocs(
          query(collection(db, 'providers'), where('ownerUid', '==', uid), limit(20))
        );
        ownSnap.forEach((d) => providerMap.set(d.id, mapProviderDoc(d.data(), d.id)));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'providers');
  }

  // Reviews
  const reviews: Review[] = [];
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'reviews'), limit(120)));
      snap.forEach((d) => reviews.push(mapReviewDoc(d.data(), d.id)));
    } else {
      const snap = await getDocs(
        query(collection(db, 'reviews'), where('hiddenByAdmin', '==', false), limit(120))
      );
      snap.forEach((d) => reviews.push(mapReviewDoc(d.data(), d.id)));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }

  // Requests (scoped strictly by uid or admin)
  const requestMap = new Map<string, ServiceRequest>();
  if (uid) {
    try {
      if (isAdmin) {
        const snap = await getDocs(query(collection(db, 'requests'), limit(100)));
        snap.forEach((d) => requestMap.set(d.id, mapRequestDoc(d.data(), d.id)));
      } else {
        const custSnap = await getDocs(
          query(collection(db, 'requests'), where('customerUid', '==', uid), limit(50))
        );
        custSnap.forEach((d) => requestMap.set(d.id, mapRequestDoc(d.data(), d.id)));

        const provSnap = await getDocs(
          query(collection(db, 'requests'), where('providerOwnerUid', '==', uid), limit(50))
        );
        provSnap.forEach((d) => requestMap.set(d.id, mapRequestDoc(d.data(), d.id)));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'requests');
    }
  }

  // Reports
  const reports: ReviewReport[] = [];
  if (uid) {
    try {
      if (isAdmin) {
        const snap = await getDocs(query(collection(db, 'reports'), limit(80)));
        snap.forEach((d) => reports.push(mapReportDoc(d.data(), d.id)));
      } else {
        const snap = await getDocs(
          query(collection(db, 'reports'), where('reporterUid', '==', uid), limit(30))
        );
        snap.forEach((d) => reports.push(mapReportDoc(d.data(), d.id)));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'reports');
    }
  }

  // Open Town Requests
  const townReqMap = new Map<string, OpenTownRequest>();
  if (uid) {
    try {
      if (isAdmin) {
        const snap = await getDocs(query(collection(db, 'openTownRequests'), limit(50)));
        snap.forEach((d) => townReqMap.set(d.id, mapOpenTownRequestDoc(d.data(), d.id)));
      } else {
        const mySnap = await getDocs(
          query(collection(db, 'openTownRequests'), where('customerUid', '==', uid), limit(30))
        );
        mySnap.forEach((d) => townReqMap.set(d.id, mapOpenTownRequestDoc(d.data(), d.id)));

        const leadSnap = await getDocs(
          query(
            collection(db, 'openTownRequests'),
            where('notifiedProviderOwnerUids', 'array-contains', uid),
            limit(30)
          )
        );
        leadSnap.forEach((d) => townReqMap.set(d.id, mapOpenTownRequestDoc(d.data(), d.id)));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'openTownRequests');
    }
  }

  // Products (Buy & Sell Marketplace)
  const products: MarketplaceProduct[] = [];
  try {
    const prodSnap = await getDocs(query(collection(db, 'products'), limit(80)));
    prodSnap.forEach((d) => products.push(mapProductDoc(d.data(), d.id)));
  } catch (err) {
    // Graceful fallback if products rules haven't been published yet on external project
    console.warn('Could not fetch products collection, showing sample items:', err);
  }

  // Listing Flags (community reports on businesses & products)
  const listingFlags: ListingFlag[] = [];
  if (uid) {
    try {
      const flagQ = isAdmin
        ? query(collection(db, 'listingFlags'), limit(120))
        : query(collection(db, 'listingFlags'), where('reporterUid', '==', uid), limit(30));
      const flagSnap = await getDocs(flagQ);
      flagSnap.forEach((d) => listingFlags.push(mapListingFlagDoc(d.data(), d.id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'listingFlags');
    }
  }

  // Payments Ledger
  const payments: PaymentRecord[] = [];
  if (uid) {
    try {
      const payQ = isAdmin
        ? query(collection(db, 'payments'), limit(150))
        : query(collection(db, 'payments'), where('providerOwnerUid', '==', uid), limit(30));
      const paySnap = await getDocs(payQ);
      paySnap.forEach((d) => payments.push(mapPaymentDoc(d.data(), d.id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'payments');
    }
  }

  // Users Directory (Admin only)
  const users: AdminUserSummary[] = [];
  if (uid && isAdmin) {
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), limit(250)));
      usersSnap.forEach((d) => users.push(mapUserSummaryDoc(d.data(), d.id)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }

  // Seller Reviews (Buy & Sell sellers)
  const sellerReviews: SellerReview[] = [];
  try {
    const srevQ = isAdmin
      ? query(collection(db, 'sellerReviews'), limit(150))
      : query(collection(db, 'sellerReviews'), where('hiddenByAdmin', '==', false), limit(150));
    const srevSnap = await getDocs(srevQ);
    srevSnap.forEach((d) => sellerReviews.push(mapSellerReviewDoc(d.data(), d.id)));
  } catch (err) {
    console.warn('Could not fetch sellerReviews collection, using sample reviews:', err);
  }

  // Deleted Businesses, Bans & Ban Appeals
  const deletedBusinesses: DeletedBusinessRecord[] = [];
  const bans: BanRecord[] = [];
  const banAppeals: BanAppeal[] = [];
  if (uid) {
    try {
      if (isAdmin) {
        const [delSnap, banSnap, appSnap] = await Promise.all([
          getDocs(query(collection(db, 'deletedBusinesses'), limit(150))),
          getDocs(query(collection(db, 'bans'), limit(150))),
          getDocs(query(collection(db, 'banAppeals'), limit(150))),
        ]);
        delSnap.forEach((d) => deletedBusinesses.push(mapDeletedBusinessDoc(d.data(), d.id)));
        banSnap.forEach((d) => bans.push(mapBanDoc(d.data(), d.id)));
        appSnap.forEach((d) => banAppeals.push(mapBanAppealDoc(d.data(), d.id)));
      } else {
        const [myBansSnap, myAppealsSnap] = await Promise.all([
          getDocs(query(collection(db, 'bans'), where('targetUid', '==', uid), limit(20))),
          getDocs(query(collection(db, 'banAppeals'), where('uid', '==', uid), limit(20))),
        ]);
        myBansSnap.forEach((d) => bans.push(mapBanDoc(d.data(), d.id)));
        myAppealsSnap.forEach((d) => banAppeals.push(mapBanAppealDoc(d.data(), d.id)));
      }
    } catch {
      // Non-fatal if rules for these collections are not deployed yet
    }
  }

  const providersList = Array.from(providerMap.values());
  const mergedCategories = mergeCategoryLists(
    categoryDocs.map((c) => c.name),
    INITIAL_CATEGORIES
  );

  const deletedSampleIds = readDeletedSampleProductIds();
  const missingSampleProducts = INITIAL_MARKETPLACE_STATE.products.filter(
    (ip) => !deletedSampleIds.has(ip.id) && !products.some((cp) => cp.id === ip.id)
  );
  const resolvedProducts = [
    ...products.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    ...missingSampleProducts,
  ];

  return {
    seeded: true,
    categories: mergedCategories,
    categoryDocs,
    providers: providersList,
    reviews,
    requests: Array.from(requestMap.values()),
    reports,
    openTownRequests: Array.from(townReqMap.values()),
    products:
      resolvedProducts.length > 0 ? resolvedProducts : INITIAL_MARKETPLACE_STATE.products,
    listingFlags: listingFlags.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    payments: payments.sort((a, b) => b.createdAtMs - a.createdAtMs),
    users: users.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    sellerReviews:
      sellerReviews.length > 0
        ? sellerReviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : INITIAL_MARKETPLACE_STATE.sellerReviews,
    deletedBusinesses: deletedBusinesses.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
    bans,
    banAppeals,
    monthlyPriceZar: settingInfo.monthlyPriceZar,
    autoApproveListings: settingInfo.autoApproveListings,
    ...(settingInfo.autoApproveUpdatedAt
      ? { autoApproveUpdatedAt: settingInfo.autoApproveUpdatedAt }
      : {}),
    colorSchemeId: settingInfo.colorSchemeId,
    ...(settingInfo.emergencyNumbersVerifiedAt
      ? { emergencyNumbersVerifiedAt: settingInfo.emergencyNumbersVerifiedAt }
      : {}),
  };
}

export async function createProviderInCloud(
  ownerUid: string,
  data: Partial<ProviderProfile>,
  options?: { autoApproveListings?: boolean }
): Promise<ProviderProfile> {
  const qualsText = (data.qualificationsList || [])
    .map((q) => `${q.name || ''} ${q.level || ''} ${q.institution || ''}`)
    .join(' ');
  const occasionsText = (data.specialOccasions || [])
    .map((o) => `${o.title || ''} ${o.note || ''}`)
    .join(' ');
  const holidayText = data.publicHolidayPolicy?.note || '';
  const photosText = (data.workPhotos || []).map((p) => `${p.caption || ''} ${p.subCategory || ''}`).join(' ');
  const sectionText = (data.profileSections || [])
    .map(
      (s) =>
        `${s.title || ''} ${s.content || ''} ${(s.entries || [])
          .map((e) => `${e.heading} ${e.detail || ''} ${e.badge || ''}`)
          .join(' ')}`
    )
    .join(' ');

  const mod = checkProhibitedContent([
    { label: 'businessName', text: data.businessName || '' },
    { label: 'ownerName', text: data.ownerName || '' },
    { label: 'category', text: data.category || '' },
    { label: 'description', text: data.description || '' },
    { label: 'serviceArea', text: data.serviceArea || '' },
    { label: 'typedPriceList', text: data.typedPriceList || '' },
    { label: 'qualifications', text: `${data.qualifications || ''} ${qualsText}` },
    { label: 'specialOccasions', text: `${occasionsText} ${holidayText}` },
    { label: 'workPhotos', text: photosText },
    { label: 'profileSections', text: sectionText },
    { label: 'contactInstructions', text: data.contactInstructions || '' },
    {
      label: 'websiteUrl',
      text: `${data.websiteUrl || ''} ${(data.customLinks || [])
        .map((l) => `${l.label} ${l.url}`)
        .join(' ')}`,
    },
    {
      label: 'services',
      text: (data.services || [])
        .map(
          (s) =>
            `${s.name || ''} ${s.subCategory || ''} ${s.description || ''} ${s.servesLabel || ''} ${s.allergens || ''} ${s.dietaryNotes || ''}`
        )
        .join(' '),
    },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This business profile contains prohibited content.');
  }

  let shouldAutoApprove = Boolean(options?.autoApproveListings);
  if (!shouldAutoApprove) {
    try {
      const settingSnap = await getDoc(doc(db, 'settings', 'marketplace'));
      if (settingSnap.exists() && settingSnap.data().autoApproveListings === true) {
        shouldAutoApprove = true;
      }
    } catch {
      // Ignore if rules/network prevent reading settings; fallback to caller flag
    }
  }

  const id = makeSlugId('prov');
  const today = new Date().toISOString().slice(0, 10);
  const subEnd =
    data.subscriptionStatus === 'active'
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : today;

  const cleanBusinessName = ((data.businessName || '').trim() || 'Local Business').slice(0, 100);
  const cleanOwnerName = ((data.ownerName || '').trim() || 'Business Owner').slice(0, 80);
  const cleanCategory = ((data.category || '').trim() || 'Plumbing').slice(0, 60);
  const cleanSections = sanitizeProfileSections(data.profileSections);
  const cleanSchedule = sanitizeWorkingSchedule(data.workingSchedule);
  const cleanOccasions = sanitizeSpecialOccasions(data.specialOccasions);
  const cleanHoliday = sanitizePublicHolidayPolicy(data.publicHolidayPolicy);
  const cleanQuals = sanitizeQualificationsList(data.qualificationsList);
  const cleanPlan = sanitizeSubscriptionPlan(data.subscriptionPlan);
  const cleanAvatarShape = sanitizeAvatarShape(data.avatarShape);
  const cleanCoverFitMode = sanitizeCoverFitMode(data.coverFitMode);
  const cleanCoverAspectPreset = sanitizeCoverAspectPreset(data.coverAspectPreset);
  const cleanTypedPriceList =
    typeof data.typedPriceList === 'string' && data.typedPriceList.trim()
      ? data.typedPriceList.trim().slice(0, 4000)
      : undefined;
  const splitPrice = splitPriceAttachmentsForCloud(data.priceListAttachments);
  const allSanitizedPriceFiles = [...splitPrice.inline, ...splitPrice.overflow];
  const cleanTermsConsent = sanitizeTermsConsent(data.termsConsent);
  const cleanCover = data.coverPhoto ? data.coverPhoto.slice(0, 145000) : undefined;
  const cleanContactStart = data.contactStartTime ? data.contactStartTime.slice(0, 10) : undefined;
  const cleanContactEnd = data.contactEndTime ? data.contactEndTime.slice(0, 10) : undefined;
  const cleanContactInstructions =
    typeof data.contactInstructions === 'string' && data.contactInstructions.trim().length > 0
      ? data.contactInstructions.trim().slice(0, 500)
      : undefined;
  const cleanCustomLinks = sanitizeExternalLinks(data.customLinks);
  const cleanWebsite =
    cleanCustomLinks && cleanCustomLinks[0]?.url
      ? cleanCustomLinks[0].url
      : data.websiteUrl
      ? data.websiteUrl.trim().slice(0, 240)
      : undefined;
  const cleanIdHash =
    typeof data.idNumberHash === 'string' && /^[a-f0-9]{16,64}$/i.test(data.idNumberHash)
      ? data.idNumberHash.toLowerCase()
      : undefined;
  const cleanIdMasked =
    typeof data.idNumberMasked === 'string' && data.idNumberMasked.trim()
      ? data.idNumberMasked.trim().slice(0, 24)
      : undefined;
  const cleanPhone = (data.phone || '').trim().slice(0, 30);
  const phoneDigits = normalizePhoneDigits(cleanPhone);
  const phoneLockId =
    phoneDigits.length >= 7 ? `idlock_p_${(await sha256Hex(`phone:${phoneDigits}`)).slice(0, 48)}` : null;
  const idLockId = cleanIdHash
    ? `idlock_i_${(await sha256Hex(`idhash:${cleanIdHash}`)).slice(0, 48)}`
    : null;

  // Enforce duplicate prevention across phone and SHA-256 ID/CIPC hash for distinct accounts
  let writePhoneLock = Boolean(phoneLockId);
  let writeIdLock = Boolean(idLockId);
  try {
    if (phoneLockId) {
      const pLock = await getDoc(doc(db, 'identityLocks', phoneLockId));
      if (pLock.exists()) {
        if (String(pLock.data().ownerUid || '') !== ownerUid) {
          throw new Error(
            'An account with this cellphone number is already registered on 8420 PAGES. Please sign in with that account or contact mypostcodepages@gmail.com.'
          );
        }
        writePhoneLock = false;
      }
    }
    if (idLockId) {
      const iLock = await getDoc(doc(db, 'identityLocks', idLockId));
      if (iLock.exists()) {
        if (String(iLock.data().ownerUid || '') !== ownerUid) {
          throw new Error(
            'A business listing with this South African ID or CIPC registration number already exists on another 8420 PAGES account. Duplicate accounts are blocked.'
          );
        }
        writeIdLock = false;
      }
    }
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already registered') || err.message.includes('already exists'))
    ) {
      throw err;
    }
    // Non-fatal if identityLocks rules are not yet deployed
  }

  const registrationIdType: RegistrationIdType | undefined =
    data.registrationIdType === 'cipc' || data.registrationIdType === 'sa_id'
      ? data.registrationIdType
      : undefined;
  const listingTier: ListingTier =
    data.listingTier === 'basic' || data.subscriptionStatus !== 'active' ? 'basic' : 'featured';
  const cipcRegistered = Boolean(data.cipcRegistered || registrationIdType === 'cipc');
  const tradeCertified = Boolean(data.tradeCertified);
  const consentAcceptedAt =
    typeof data.consentAcceptedAt === 'string' && data.consentAcceptedAt.trim()
      ? data.consentAcceptedAt.trim().slice(0, 40)
      : data.termsConsent?.acceptedAt
      ? String(data.termsConsent.acceptedAt).slice(0, 40)
      : undefined;
  const publishedAt = shouldAutoApprove ? today : undefined;

  const docData: Record<string, unknown> = stripUndefined({
    id,
    ownerUid,
    businessName: cleanBusinessName.length >= 2 ? cleanBusinessName : `${cleanBusinessName} `.padEnd(2, '.'),
    ownerName: cleanOwnerName,
    category: cleanCategory.length >= 2 ? cleanCategory : 'General Services',
    description: (data.description || '').trim().slice(0, 1000),
    services: sanitizeServicesList(data.services),
    serviceArea: (data.serviceArea || '').trim().slice(0, 160),
    workingHours: (data.workingHours || '').trim().slice(0, 160),
    ...(cleanSchedule ? { workingSchedule: cleanSchedule } : {}),
    ...(cleanOccasions ? { specialOccasions: cleanOccasions } : {}),
    ...(cleanHoliday ? { publicHolidayPolicy: cleanHoliday } : {}),
    phone: cleanPhone,
    phoneVerified: Boolean(data.phoneVerified),
    email: (data.email || '').trim().slice(0, 160),
    profilePhoto: (data.profilePhoto || 'avatar:84:#1B5E3F').slice(0, 145000),
    ...(cleanAvatarShape ? { avatarShape: cleanAvatarShape } : {}),
    ...(cleanCover ? { coverPhoto: cleanCover } : {}),
    ...(cleanCoverFitMode ? { coverFitMode: cleanCoverFitMode } : {}),
    ...(cleanCoverAspectPreset ? { coverAspectPreset: cleanCoverAspectPreset } : {}),
    workPhotos: sanitizeWorkPhotosList(data.workPhotos),
    ...(cleanTypedPriceList ? { typedPriceList: cleanTypedPriceList } : {}),
    ...(splitPrice.inline.length > 0 ? { priceListAttachments: splitPrice.inline } : {}),
    ...(splitPrice.hasExtraPriceFiles ? { hasExtraPriceFiles: true } : {}),
    yearsExperience: Math.max(0, Math.min(80, Math.round(Number(data.yearsExperience) || 0))),
    qualifications: (data.qualifications || '').trim().slice(0, 240),
    ...(cleanQuals ? { qualificationsList: cleanQuals } : {}),
    ...(cleanSections ? { profileSections: cleanSections } : {}),
    approvalStatus: (shouldAutoApprove ? 'approved' : 'pending') as 'approved' | 'pending',
    ...(publishedAt ? { publishedAt } : {}),
    subscriptionStatus: (data.subscriptionStatus === 'active' ? 'active' : 'expired') as
      | 'active'
      | 'expired',
    subscriptionEndsAt: subEnd,
    ...(cleanPlan ? { subscriptionPlan: cleanPlan } : {}),
    ...(cleanTermsConsent ? { termsConsent: cleanTermsConsent } : {}),
    profileViews: 0,
    requestsReceived: 0,
    joinedAt: today,
    ...(cleanContactStart ? { contactStartTime: cleanContactStart } : {}),
    ...(cleanContactEnd ? { contactEndTime: cleanContactEnd } : {}),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
    ...(cleanContactInstructions ? { contactInstructions: cleanContactInstructions } : {}),
    ...(cleanWebsite ? { websiteUrl: cleanWebsite } : {}),
    ...(cleanCustomLinks && cleanCustomLinks.length > 0 ? { customLinks: cleanCustomLinks } : {}),
    ...(cleanIdHash ? { idNumberHash: cleanIdHash } : {}),
    ...(cleanIdMasked ? { idNumberMasked: cleanIdMasked } : {}),
    ...(registrationIdType ? { registrationIdType } : {}),
    listingTier,
    cipcRegistered,
    tradeCertified,
    ...(consentAcceptedAt ? { consentAcceptedAt } : {}),
    ...(sanitizePopularServiceIds(data.popularServiceIds)
      ? { popularServiceIds: sanitizePopularServiceIds(data.popularServiceIds) }
      : {}),
    showRecentWorkInQuickView: data.showRecentWorkInQuickView !== false,
  });
  docData.createdAt = serverTimestamp();
  docData.updatedAt = serverTimestamp();

  if (cleanSections) {
    setMirroredProfileSections(id, cleanSections);
  }
  setMirroredProviderExtras(id, {
    ...(cleanSections ? { profileSections: cleanSections } : {}),
    ...(cleanAvatarShape ? { avatarShape: cleanAvatarShape } : {}),
    ...(cleanCover ? { coverPhoto: cleanCover } : {}),
    ...(cleanCoverFitMode ? { coverFitMode: cleanCoverFitMode } : {}),
    ...(cleanCoverAspectPreset ? { coverAspectPreset: cleanCoverAspectPreset } : {}),
    ...(cleanTypedPriceList ? { typedPriceList: cleanTypedPriceList } : {}),
    ...(allSanitizedPriceFiles.length > 0 ? { priceListAttachments: allSanitizedPriceFiles } : {}),
    ...(splitPrice.hasExtraPriceFiles ? { hasExtraPriceFiles: true } : {}),
    ...(cleanSchedule ? { workingSchedule: cleanSchedule } : {}),
    ...(cleanOccasions ? { specialOccasions: cleanOccasions } : {}),
    ...(cleanHoliday ? { publicHolidayPolicy: cleanHoliday } : {}),
    ...(cleanQuals ? { qualificationsList: cleanQuals } : {}),
    ...(cleanPlan ? { subscriptionPlan: cleanPlan } : {}),
    ...(cleanTermsConsent ? { termsConsent: cleanTermsConsent } : {}),
    ...(cleanContactStart ? { contactStartTime: cleanContactStart } : {}),
    ...(cleanContactEnd ? { contactEndTime: cleanContactEnd } : {}),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
    ...(cleanContactInstructions ? { contactInstructions: cleanContactInstructions } : {}),
    ...(cleanWebsite ? { websiteUrl: cleanWebsite } : {}),
    ...(cleanCustomLinks && cleanCustomLinks.length > 0 ? { customLinks: cleanCustomLinks } : {}),
    ...(cleanIdHash ? { idNumberHash: cleanIdHash } : {}),
    ...(cleanIdMasked ? { idNumberMasked: cleanIdMasked } : {}),
    ...(registrationIdType ? { registrationIdType } : {}),
    listingTier,
    cipcRegistered,
    tradeCertified,
    ...(consentAcceptedAt ? { consentAcceptedAt } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(sanitizePopularServiceIds(data.popularServiceIds)
      ? { popularServiceIds: sanitizePopularServiceIds(data.popularServiceIds) }
      : {}),
    showRecentWorkInQuickView: data.showRecentWorkInQuickView !== false,
  });

  try {
    await writeProviderDocWithFallback('set', doc(db, 'providers', id), docData);
    const locksToCreate = [
      writePhoneLock ? phoneLockId : null,
      writeIdLock ? idLockId : null,
    ].filter((x): x is string => Boolean(x));
    for (const lid of locksToCreate) {
      await setDoc(doc(db, 'identityLocks', lid), {
        id: lid,
        providerId: id,
        ownerUid,
        createdAt: serverTimestamp(),
      }).catch(() => {
        // Non-fatal if identityLocks rules are pending deployment
      });
    }
    if (splitPrice.overflow.length > 0) {
      await syncProviderPriceFilesSubcollection(id, splitPrice.overflow).catch(() => {
        // Non-fatal if subcollection rules not yet deployed
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `providers/${id}`);
  }

  return {
    ...mapProviderDoc(docData, id),
    ...(allSanitizedPriceFiles.length > 0 ? { priceListAttachments: allSanitizedPriceFiles } : {}),
  };
}

export async function updateProviderInCloud(
  providerId: string,
  updates: Partial<ProviderProfile>
): Promise<void> {
  const qualsText = (updates.qualificationsList || [])
    .map((q) => `${q.name || ''} ${q.level || ''} ${q.institution || ''}`)
    .join(' ');
  const occasionsText = (updates.specialOccasions || [])
    .map((o) => `${o.title || ''} ${o.note || ''}`)
    .join(' ');
  const holidayText = updates.publicHolidayPolicy?.note || '';
  const photosText = (updates.workPhotos || []).map((p) => `${p.caption || ''} ${p.subCategory || ''}`).join(' ');
  const sectionText = (updates.profileSections || [])
    .map(
      (s) =>
        `${s.title || ''} ${s.content || ''} ${(s.entries || [])
          .map((e) => `${e.heading} ${e.detail || ''} ${e.badge || ''}`)
          .join(' ')}`
    )
    .join(' ');

  const mod = checkProhibitedContent([
    { label: 'businessName', text: updates.businessName || '' },
    { label: 'ownerName', text: updates.ownerName || '' },
    { label: 'category', text: updates.category || '' },
    { label: 'description', text: updates.description || '' },
    { label: 'serviceArea', text: updates.serviceArea || '' },
    { label: 'typedPriceList', text: updates.typedPriceList || '' },
    { label: 'qualifications', text: `${updates.qualifications || ''} ${qualsText}` },
    { label: 'specialOccasions', text: `${occasionsText} ${holidayText}` },
    { label: 'workPhotos', text: photosText },
    { label: 'profileSections', text: sectionText },
    { label: 'contactInstructions', text: updates.contactInstructions || '' },
    {
      label: 'websiteUrl',
      text: `${updates.websiteUrl || ''} ${(updates.customLinks || [])
        .map((l) => `${l.label} ${l.url}`)
        .join(' ')}`,
    },
    {
      label: 'services',
      text: (updates.services || [])
        .map(
          (s) =>
            `${s.name || ''} ${s.subCategory || ''} ${s.description || ''} ${s.servesLabel || ''} ${s.allergens || ''} ${s.dietaryNotes || ''}`
        )
        .join(' '),
    },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This profile update contains prohibited content.');
  }

  const rawClean: Record<string, unknown> = {};
  if (updates.businessName !== undefined) rawClean.businessName = updates.businessName.trim().slice(0, 100);
  if (updates.ownerName !== undefined) rawClean.ownerName = updates.ownerName.trim().slice(0, 80);
  if (updates.category !== undefined) rawClean.category = updates.category.trim().slice(0, 60);
  if (updates.description !== undefined) rawClean.description = updates.description.trim().slice(0, 1000);
  if (updates.services !== undefined) rawClean.services = sanitizeServicesList(updates.services);
  if (updates.serviceArea !== undefined) rawClean.serviceArea = updates.serviceArea.trim().slice(0, 160);
  if (updates.workingHours !== undefined) rawClean.workingHours = updates.workingHours.trim().slice(0, 160);
  const cleanSchedule = sanitizeWorkingSchedule(updates.workingSchedule);
  if (cleanSchedule !== undefined) rawClean.workingSchedule = cleanSchedule;
  const cleanOccasions = sanitizeSpecialOccasions(updates.specialOccasions);
  if (cleanOccasions !== undefined) rawClean.specialOccasions = cleanOccasions;
  const cleanHoliday = sanitizePublicHolidayPolicy(updates.publicHolidayPolicy);
  if (cleanHoliday !== undefined) rawClean.publicHolidayPolicy = cleanHoliday;

  if (updates.phone !== undefined) rawClean.phone = updates.phone.trim().slice(0, 30);
  if (updates.phoneVerified !== undefined) rawClean.phoneVerified = Boolean(updates.phoneVerified);
  if (updates.email !== undefined) rawClean.email = updates.email.trim().slice(0, 160);
  if (updates.profilePhoto !== undefined) rawClean.profilePhoto = updates.profilePhoto.slice(0, 145000);
  const cleanAvatarShape = sanitizeAvatarShape(updates.avatarShape);
  if (cleanAvatarShape !== undefined) rawClean.avatarShape = cleanAvatarShape;
  if (updates.coverPhoto !== undefined) rawClean.coverPhoto = updates.coverPhoto.slice(0, 145000);
  const cleanCoverFitMode = sanitizeCoverFitMode(updates.coverFitMode);
  if (cleanCoverFitMode !== undefined) rawClean.coverFitMode = cleanCoverFitMode;
  const cleanCoverAspectPreset = sanitizeCoverAspectPreset(updates.coverAspectPreset);
  if (cleanCoverAspectPreset !== undefined) rawClean.coverAspectPreset = cleanCoverAspectPreset;
  if (updates.workPhotos !== undefined) rawClean.workPhotos = sanitizeWorkPhotosList(updates.workPhotos);
  if (updates.typedPriceList !== undefined) {
    rawClean.typedPriceList = updates.typedPriceList.trim().slice(0, 4000);
  }
  const splitPrice =
    updates.priceListAttachments !== undefined
      ? splitPriceAttachmentsForCloud(updates.priceListAttachments)
      : null;
  if (splitPrice !== null) {
    rawClean.priceListAttachments = splitPrice.inline;
    rawClean.hasExtraPriceFiles = splitPrice.hasExtraPriceFiles;
  }
  if (updates.yearsExperience !== undefined) {
    rawClean.yearsExperience = Math.max(0, Math.min(80, Math.round(Number(updates.yearsExperience) || 0)));
  }
  if (updates.qualifications !== undefined) rawClean.qualifications = updates.qualifications.trim().slice(0, 240);
  const cleanQuals = sanitizeQualificationsList(updates.qualificationsList);
  if (cleanQuals !== undefined) rawClean.qualificationsList = cleanQuals;

  const cleanSections = sanitizeProfileSections(updates.profileSections);
  if (cleanSections !== undefined) {
    rawClean.profileSections = cleanSections;
    setMirroredProfileSections(providerId, cleanSections);
  }
  if (updates.subscriptionStatus !== undefined) rawClean.subscriptionStatus = updates.subscriptionStatus;
  if (updates.subscriptionEndsAt !== undefined) rawClean.subscriptionEndsAt = updates.subscriptionEndsAt.slice(0, 32);
  const cleanPlan = sanitizeSubscriptionPlan(updates.subscriptionPlan);
  if (cleanPlan !== undefined) rawClean.subscriptionPlan = cleanPlan;
  const cleanTermsConsent = sanitizeTermsConsent(updates.termsConsent);
  if (cleanTermsConsent !== undefined) rawClean.termsConsent = cleanTermsConsent;

  if (updates.contactStartTime !== undefined) rawClean.contactStartTime = updates.contactStartTime.slice(0, 10);
  if (updates.contactEndTime !== undefined) rawClean.contactEndTime = updates.contactEndTime.slice(0, 10);
  if (updates.allowInAppChat !== undefined) rawClean.allowInAppChat = Boolean(updates.allowInAppChat);
  if (updates.allowCall !== undefined) rawClean.allowCall = Boolean(updates.allowCall);
  if (updates.allowWhatsApp !== undefined) rawClean.allowWhatsApp = Boolean(updates.allowWhatsApp);
  if (updates.allowEmail !== undefined) rawClean.allowEmail = Boolean(updates.allowEmail);
  if (updates.contactInstructions !== undefined) {
    rawClean.contactInstructions = updates.contactInstructions.trim().slice(0, 500);
  }
  const cleanCustomLinks = sanitizeExternalLinks(updates.customLinks);
  if (cleanCustomLinks !== undefined) {
    rawClean.customLinks = cleanCustomLinks;
    rawClean.websiteUrl = cleanCustomLinks[0]?.url || (updates.websiteUrl || '').trim().slice(0, 240);
  } else if (updates.websiteUrl !== undefined) {
    rawClean.websiteUrl = updates.websiteUrl.trim().slice(0, 240);
  }

  if (updates.listingTier !== undefined) rawClean.listingTier = updates.listingTier;
  if (updates.cipcRegistered !== undefined) rawClean.cipcRegistered = Boolean(updates.cipcRegistered);
  if (updates.tradeCertified !== undefined) rawClean.tradeCertified = Boolean(updates.tradeCertified);
  if (updates.consentAcceptedAt !== undefined) rawClean.consentAcceptedAt = updates.consentAcceptedAt.slice(0, 40);
  if (updates.popularServiceIds !== undefined) {
    rawClean.popularServiceIds = sanitizePopularServiceIds(updates.popularServiceIds) || [];
  }
  if (updates.showRecentWorkInQuickView !== undefined) {
    rawClean.showRecentWorkInQuickView = Boolean(updates.showRecentWorkInQuickView);
  }
  if (updates.subscriptionStatus === 'expired' && updates.listingTier === undefined) {
    rawClean.listingTier = 'basic';
  }
  if (updates.subscriptionStatus === 'active' && updates.listingTier === undefined) {
    rawClean.listingTier = 'featured';
  }

  setMirroredProviderExtras(providerId, {
    ...(cleanSections !== undefined ? { profileSections: cleanSections } : {}),
    ...(cleanAvatarShape !== undefined ? { avatarShape: cleanAvatarShape } : {}),
    ...(updates.coverPhoto !== undefined ? { coverPhoto: updates.coverPhoto.slice(0, 145000) } : {}),
    ...(cleanCoverFitMode !== undefined ? { coverFitMode: cleanCoverFitMode } : {}),
    ...(cleanCoverAspectPreset !== undefined ? { coverAspectPreset: cleanCoverAspectPreset } : {}),
    ...(updates.typedPriceList !== undefined
      ? { typedPriceList: updates.typedPriceList.trim().slice(0, 4000) }
      : {}),
    ...(splitPrice !== null
      ? {
          priceListAttachments: [...splitPrice.inline, ...splitPrice.overflow],
          hasExtraPriceFiles: splitPrice.hasExtraPriceFiles,
        }
      : {}),
    ...(cleanSchedule !== undefined ? { workingSchedule: cleanSchedule } : {}),
    ...(cleanOccasions !== undefined ? { specialOccasions: cleanOccasions } : {}),
    ...(cleanHoliday !== undefined ? { publicHolidayPolicy: cleanHoliday } : {}),
    ...(cleanQuals !== undefined ? { qualificationsList: cleanQuals } : {}),
    ...(cleanPlan !== undefined ? { subscriptionPlan: cleanPlan } : {}),
    ...(cleanTermsConsent !== undefined ? { termsConsent: cleanTermsConsent } : {}),
    ...(updates.contactStartTime !== undefined ? { contactStartTime: updates.contactStartTime.slice(0, 10) } : {}),
    ...(updates.contactEndTime !== undefined ? { contactEndTime: updates.contactEndTime.slice(0, 10) } : {}),
    ...(updates.allowInAppChat !== undefined ? { allowInAppChat: Boolean(updates.allowInAppChat) } : {}),
    ...(updates.allowCall !== undefined ? { allowCall: Boolean(updates.allowCall) } : {}),
    ...(updates.allowWhatsApp !== undefined ? { allowWhatsApp: Boolean(updates.allowWhatsApp) } : {}),
    ...(updates.allowEmail !== undefined ? { allowEmail: Boolean(updates.allowEmail) } : {}),
    ...(updates.contactInstructions !== undefined
      ? { contactInstructions: updates.contactInstructions.trim().slice(0, 500) }
      : {}),
    ...(rawClean.websiteUrl !== undefined ? { websiteUrl: String(rawClean.websiteUrl) } : {}),
    ...(cleanCustomLinks !== undefined ? { customLinks: cleanCustomLinks } : {}),
    ...(rawClean.listingTier !== undefined ? { listingTier: rawClean.listingTier as ListingTier } : {}),
    ...(rawClean.cipcRegistered !== undefined ? { cipcRegistered: Boolean(rawClean.cipcRegistered) } : {}),
    ...(rawClean.tradeCertified !== undefined ? { tradeCertified: Boolean(rawClean.tradeCertified) } : {}),
    ...(rawClean.consentAcceptedAt !== undefined ? { consentAcceptedAt: String(rawClean.consentAcceptedAt) } : {}),
    ...(rawClean.popularServiceIds !== undefined
      ? { popularServiceIds: rawClean.popularServiceIds as string[] }
      : {}),
    ...(rawClean.showRecentWorkInQuickView !== undefined
      ? { showRecentWorkInQuickView: Boolean(rawClean.showRecentWorkInQuickView) }
      : {}),
  });

  const clean: Record<string, unknown> = stripUndefined(rawClean);
  clean.updatedAt = serverTimestamp();

  const providerRef = doc(db, 'providers', providerId);
  try {
    const existingSnap = await getDoc(providerRef);
    if (!existingSnap.exists()) {
      const sample = INITIAL_MARKETPLACE_STATE.providers.find((p) => p.id === providerId);
      if (!sample) {
        throw new Error('Business listing does not exist in Cloud Firestore yet.');
      }
      const setPayload: Record<string, unknown> = stripUndefined({
        ...buildProviderSeedPayload(sample),
        ...rawClean,
      });
      setPayload.createdAt = serverTimestamp();
      setPayload.updatedAt = serverTimestamp();
      await writeProviderDocWithFallback('set', providerRef, setPayload);
    } else {
      buildMissingProviderFieldDefaults(providerId, existingSnap.data(), clean);
      await writeProviderDocWithFallback('update', providerRef, clean);
    }
    if (splitPrice !== null) {
      await syncProviderPriceFilesSubcollection(providerId, splitPrice.overflow).catch(() => {
        // Non-fatal if subcollection rules not yet deployed
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `providers/${providerId}`);
  }
}

export async function incrementProviderViewInCloud(providerId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'providers', providerId), {
      profileViews: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if visitor is not signed in
  }
}

export async function createServiceRequestInCloud(payload: {
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerArea: string;
  provider: ProviderProfile;
  serviceNeeded: string;
  details: string;
  preferredTime: string;
}): Promise<ServiceRequest> {
  const mod = checkProhibitedContent([
    { label: 'serviceNeeded', text: payload.serviceNeeded },
    { label: 'details', text: payload.details },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This service request contains prohibited content.');
  }

  const id = makeSlugId('req');
  const reqData = {
    id,
    customerUid: payload.customerUid,
    customerName: (payload.customerName.trim() || 'Postmasburg Resident').slice(0, 80),
    customerPhone: (payload.customerPhone.trim() || 'Not provided').slice(0, 30),
    customerArea: (payload.customerArea.trim() || 'Postmasburg').slice(0, 80),
    providerId: payload.provider.id,
    providerOwnerUid: payload.provider.ownerUid,
    providerName: (payload.provider.businessName.trim() || 'Local Provider').slice(0, 100),
    serviceNeeded: (payload.serviceNeeded.trim() || 'General enquiry').slice(0, 160),
    details: payload.details.trim().slice(0, 1000),
    preferredTime: (payload.preferredTime.trim() || 'Flexible').slice(0, 120),
    status: 'sent' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'requests', id), reqData);
    batch.update(doc(db, 'providers', payload.provider.id), {
      requestsReceived: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
  }

  return mapRequestDoc(reqData, id);
}

export async function updateRequestStatusInCloud(
  requestId: string,
  status: RequestStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function submitVerifiedReviewAtomicInCloud(payload: {
  request: ServiceRequest;
  customerUid: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  // Enforce one review per verified user per business listing
  try {
    const existingSnap = await getDocs(
      query(
        collection(db, 'reviews'),
        where('providerId', '==', payload.request.providerId),
        where('customerUid', '==', payload.customerUid),
        limit(1)
      )
    );
    if (!existingSnap.empty) {
      throw new Error('You have already submitted a verified review for this business.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already submitted')) {
      throw err;
    }
  }

  const reviewId = makeSlugId('rev');
  const reviewData = {
    id: reviewId,
    requestId: payload.request.id,
    providerId: payload.request.providerId,
    providerOwnerUid: payload.request.providerOwnerUid,
    customerUid: payload.customerUid,
    customerName: payload.request.customerName.slice(0, 80),
    rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
    comment: payload.comment.trim().slice(0, 1000),
    serviceName: payload.request.serviceNeeded.slice(0, 160),
    hiddenByAdmin: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reviews', reviewId), reviewData);
    batch.update(doc(db, 'requests', payload.request.id), {
      reviewId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${reviewId}`);
  }

  return mapReviewDoc(reviewData, reviewId);
}

export async function replyToReviewInCloud(reviewId: string, reply: string): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      providerReply: reply.trim().slice(0, 600),
      providerRepliedAt: today,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function reportReviewInCloud(payload: {
  review: Review;
  providerName: string;
  reporterUid: string;
  reporterRole: 'customer' | 'provider' | 'admin';
  reporterName: string;
  reason: string;
}): Promise<void> {
  const id = makeSlugId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reviewId: payload.review.id,
      providerId: payload.review.providerId,
      providerName: payload.providerName.slice(0, 100),
      reviewAuthor: payload.review.customerName.slice(0, 80),
      reviewComment: payload.review.comment.slice(0, 1000),
      reporterUid: payload.reporterUid,
      reporterRole: payload.reporterRole,
      reporterName: payload.reporterName.slice(0, 80),
      reason: payload.reason.trim().slice(0, 400),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function createOpenTownRequestInCloud(payload: {
  customerUid: string;
  customerName: string;
  customerArea: string;
  searchQuery: string;
  categoryHint: string;
  details: string;
  matchingProviders: ProviderProfile[];
}): Promise<void> {
  const mod = checkProhibitedContent([
    { label: 'searchQuery', text: payload.searchQuery },
    { label: 'categoryHint', text: payload.categoryHint },
    { label: 'details', text: payload.details },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This town request contains prohibited content.');
  }

  const id = makeSlugId('town-req');
  const notifiedIds = payload.matchingProviders.map((p) => p.id).slice(0, 30);
  const notifiedOwners = Array.from(
    new Set(payload.matchingProviders.map((p) => p.ownerUid).filter(Boolean))
  ).slice(0, 30);

  try {
    await setDoc(doc(db, 'openTownRequests', id), {
      id,
      customerUid: payload.customerUid,
      customerName: (payload.customerName.trim() || 'Postmasburg Resident').slice(0, 80),
      customerArea: (payload.customerArea.trim() || 'Postmasburg').slice(0, 80),
      searchQuery: (payload.searchQuery.trim().length >= 2 ? payload.searchQuery.trim() : 'Local help').slice(0, 200),
      categoryHint: (payload.categoryHint.trim().length >= 2 ? payload.categoryHint.trim() : 'General').slice(0, 60),
      details: (payload.details.trim().length >= 3 ? payload.details.trim() : 'Looking for a local provider').slice(0, 600),
      notifiedProviderIds: notifiedIds,
      notifiedProviderOwnerUids: notifiedOwners,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `openTownRequests/${id}`);
  }
}

export async function adminSetProviderApprovalInCloud(
  providerId: string,
  approvalStatus: 'approved' | 'rejected' | 'pending',
  rejectionReason?: string
): Promise<void> {
  const providerRef = doc(db, 'providers', providerId);
  const today = new Date().toISOString().slice(0, 10);
  try {
    const payload: Record<string, unknown> = {
      approvalStatus,
      updatedAt: serverTimestamp(),
    };
    if (approvalStatus === 'rejected' && rejectionReason) {
      payload.rejectionReason = rejectionReason.slice(0, 300);
    }
    const existingSnap = await getDoc(providerRef);
    if (!existingSnap.exists()) {
      const sample = INITIAL_MARKETPLACE_STATE.providers.find((p) => p.id === providerId);
      if (!sample) {
        throw new Error('Business listing does not exist in Cloud Firestore yet.');
      }
      if (approvalStatus === 'approved') {
        payload.publishedAt = sample.publishedAt || today;
      }
      await writeProviderDocWithFallback('set', providerRef, {
        ...buildProviderSeedPayload(sample),
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    if (approvalStatus === 'approved') {
      const existingData = existingSnap.data();
      payload.publishedAt =
        typeof existingData.publishedAt === 'string' && existingData.publishedAt
          ? existingData.publishedAt
          : today;
    }
    buildMissingProviderFieldDefaults(providerId, existingSnap.data(), payload);
    await writeProviderDocWithFallback('update', providerRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `providers/${providerId}`);
  }
}

export async function adminAddCategoryInCloud(name: string): Promise<void> {
  const catId = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  try {
    await setDoc(doc(db, 'categories', catId || makeSlugId('cat')), {
      id: catId || makeSlugId('cat'),
      name: name.trim().slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `categories/${catId}`);
  }
}

export async function adminRenameCategoryInCloud(
  categoryId: string,
  oldName: string,
  newName: string,
  providersInCat: ProviderProfile[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'categories', categoryId), {
      name: newName.trim().slice(0, 60),
      updatedAt: serverTimestamp(),
    });
    for (const p of providersInCat) {
      if (p.category === oldName) {
        batch.update(doc(db, 'providers', p.id), {
          category: newName.trim().slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminDeleteCategoryInCloud(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function adminSyncDefaultCategoriesInCloud(
  existingNames: string[]
): Promise<number> {
  const existingSet = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const missing = INITIAL_CATEGORIES.filter((name) => !existingSet.has(name.toLowerCase()));
  if (missing.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const catName of missing) {
      const catId = catName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60);
      batch.set(doc(db, 'categories', catId || makeSlugId('cat')), {
        id: catId || makeSlugId('cat'),
        name: catName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return missing.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories/sync-defaults');
  }
}

export async function adminHandleReportInCloud(
  reportId: string,
  reviewId: string,
  action: 'dismiss' | 'hide_review'
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', reportId), {
      status: action === 'hide_review' ? 'action_taken' : 'dismissed',
      updatedAt: serverTimestamp(),
    });
    if (action === 'hide_review') {
      batch.update(doc(db, 'reviews', reviewId), {
        hiddenByAdmin: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function createProductInCloud(
  sellerUid: string,
  data: {
    sellerName: string;
    sellerPhone: string;
    sellerWhatsApp?: string;
    sellerEmail?: string;
    title: string;
    priceZar: number;
    previousPriceZar?: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
    specs?: ProductSpecs;
    contactStartTime?: string;
    contactEndTime?: string;
    allowInAppChat?: boolean;
    allowCall?: boolean;
    allowWhatsApp?: boolean;
    allowEmail?: boolean;
    contactInstructions?: string;
  }
): Promise<MarketplaceProduct> {
  const cleanCondition = (String(data.condition || '').trim() || 'Good Used').slice(0, 40);
  const cleanCategory = (data.category.trim() || 'Other').slice(0, 60);
  const cleanSpecs = sanitizeProductSpecs(data.specs, cleanCategory);
  const specsText = [extractProductSpecsSearchText(cleanSpecs), cleanSpecs?.externalUrl || '']
    .filter(Boolean)
    .join(' ');
  const mod = checkProhibitedContent([
    { label: 'title', text: data.title },
    { label: 'category', text: cleanCategory },
    { label: 'condition', text: cleanCondition },
    { label: 'area', text: data.area },
    { label: 'description', text: data.description },
    { label: 'sellerName', text: data.sellerName },
    { label: 'contactInstructions', text: data.contactInstructions || '' },
    ...(specsText ? [{ label: 'specs', text: specsText }] : []),
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This item cannot be listed under Restriction Mode.');
  }

  const id = makeSlugId('prod');
  const cleanPhotos = data.photos
    .filter((p) => typeof p === 'string' && p.length > 0)
    .slice(0, 30)
    .map((p) => p.slice(0, 145000));
  const cleanInstructions = (data.contactInstructions || '').trim().slice(0, 500);
  const cleanWa = (data.sellerWhatsApp || '').trim().slice(0, 30);
  const cleanPrice = Math.max(0, Math.min(10000000, Math.round(Number(data.priceZar) || 0)));
  const cleanPrevPrice =
    typeof data.previousPriceZar === 'number' && Number.isFinite(data.previousPriceZar)
      ? Math.max(0, Math.min(10000000, Math.round(data.previousPriceZar)))
      : 0;

  const docData = {
    id,
    sellerUid,
    sellerName: (data.sellerName.trim() || 'Postmasburg Resident').slice(0, 80),
    sellerPhone: data.sellerPhone.trim().slice(0, 30),
    ...(cleanWa ? { sellerWhatsApp: cleanWa } : {}),
    ...(data.sellerEmail ? { sellerEmail: data.sellerEmail.trim().slice(0, 160) } : {}),
    title: data.title.trim().slice(0, 120),
    priceZar: cleanPrice,
    ...(cleanPrevPrice > 0 && cleanPrevPrice !== cleanPrice
      ? { previousPriceZar: cleanPrevPrice }
      : {}),
    category: cleanCategory,
    condition: cleanCondition,
    area: (data.area.trim() || 'Postmasburg').slice(0, 80),
    description: data.description.trim().slice(0, 1000),
    photos: cleanPhotos,
    ...(cleanSpecs ? { specs: cleanSpecs } : {}),
    status: 'available' as const,
    hiddenFromPublic: false,
    ...(data.contactStartTime ? { contactStartTime: data.contactStartTime.slice(0, 10) } : {}),
    ...(data.contactEndTime ? { contactEndTime: data.contactEndTime.slice(0, 10) } : {}),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
    ...(cleanInstructions ? { contactInstructions: cleanInstructions } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
  }

  return mapProductDoc(docData, id);
}

export async function updateProductInCloud(
  productId: string,
  data: {
    sellerName: string;
    sellerPhone: string;
    sellerWhatsApp?: string;
    sellerEmail?: string;
    title: string;
    priceZar: number;
    previousPriceZar?: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
    specs?: ProductSpecs;
    contactStartTime?: string;
    contactEndTime?: string;
    allowInAppChat?: boolean;
    allowCall?: boolean;
    allowWhatsApp?: boolean;
    allowEmail?: boolean;
    contactInstructions?: string;
  }
): Promise<Partial<MarketplaceProduct>> {
  const cleanCondition = (String(data.condition || '').trim() || 'Good Used').slice(0, 40);
  const cleanCategory = (data.category.trim() || 'Other').slice(0, 60);
  const cleanSpecs = sanitizeProductSpecs(data.specs, cleanCategory);
  const specsText = [extractProductSpecsSearchText(cleanSpecs), cleanSpecs?.externalUrl || '']
    .filter(Boolean)
    .join(' ');
  const mod = checkProhibitedContent([
    { label: 'title', text: data.title },
    { label: 'category', text: cleanCategory },
    { label: 'condition', text: cleanCondition },
    { label: 'area', text: data.area },
    { label: 'description', text: data.description },
    { label: 'sellerName', text: data.sellerName },
    { label: 'contactInstructions', text: data.contactInstructions || '' },
    ...(specsText ? [{ label: 'specs', text: specsText }] : []),
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This item cannot be saved under Restriction Mode.');
  }

  const cleanPhotos = data.photos
    .filter((p) => typeof p === 'string' && p.length > 0)
    .slice(0, 30)
    .map((p) => p.slice(0, 145000));
  const cleanInstructions = (data.contactInstructions || '').trim().slice(0, 500);
  const cleanWa = (data.sellerWhatsApp || '').trim().slice(0, 30);
  const cleanPrice = Math.max(0, Math.min(10000000, Math.round(Number(data.priceZar) || 0)));
  const cleanPrevPrice =
    typeof data.previousPriceZar === 'number' &&
    Number.isFinite(data.previousPriceZar) &&
    Math.round(data.previousPriceZar) > 0 &&
    Math.round(data.previousPriceZar) !== cleanPrice
      ? Math.max(0, Math.min(10000000, Math.round(data.previousPriceZar)))
      : 0;

  const patch: Record<string, unknown> = {
    sellerName: (data.sellerName.trim() || 'Postmasburg Resident').slice(0, 80),
    sellerPhone: data.sellerPhone.trim().slice(0, 30),
    sellerWhatsApp: cleanWa,
    sellerEmail: (data.sellerEmail || '').trim().slice(0, 160),
    title: data.title.trim().slice(0, 120),
    priceZar: cleanPrice,
    previousPriceZar: cleanPrevPrice,
    category: cleanCategory,
    condition: cleanCondition,
    area: (data.area.trim() || 'Postmasburg').slice(0, 80),
    description: data.description.trim().slice(0, 1000),
    photos: cleanPhotos,
    specs: cleanSpecs ? cleanSpecs : deleteField(),
    contactStartTime: (data.contactStartTime || '').slice(0, 10),
    contactEndTime: (data.contactEndTime || '').slice(0, 10),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
    contactInstructions: cleanInstructions,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'products', productId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }

  return {
    sellerName: String(patch.sellerName),
    sellerPhone: String(patch.sellerPhone),
    sellerWhatsApp: cleanWa || undefined,
    sellerEmail: String(patch.sellerEmail || ''),
    title: String(patch.title),
    priceZar: cleanPrice,
    previousPriceZar: cleanPrevPrice > 0 ? cleanPrevPrice : undefined,
    category: cleanCategory,
    condition: cleanCondition,
    area: String(patch.area),
    description: String(patch.description),
    photos: cleanPhotos,
    specs: cleanSpecs,
    contactStartTime: String(patch.contactStartTime || ''),
    contactEndTime: String(patch.contactEndTime || ''),
    allowInAppChat: Boolean(patch.allowInAppChat),
    allowCall: Boolean(patch.allowCall),
    allowWhatsApp: Boolean(patch.allowWhatsApp),
    allowEmail: Boolean(patch.allowEmail),
    contactInstructions: cleanInstructions,
  };
}

export async function updateProductStatusInCloud(
  productId: string,
  status: 'available' | 'sold',
  hiddenFromPublic?: boolean
): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof hiddenFromPublic === 'boolean') {
      patch.hiddenFromPublic = hiddenFromPublic;
    } else if (status === 'available') {
      patch.hiddenFromPublic = false;
    }
    await updateDoc(doc(db, 'products', productId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function updateProductVisibilityInCloud(
  productId: string,
  hiddenFromPublic: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      hiddenFromPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductInCloud(productId: string): Promise<void> {
  if (/^prod-\d+$/.test(productId)) {
    recordDeletedSampleProductId(productId);
  }
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    if (/^prod-\d+$/.test(productId)) {
      return;
    }
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

// =========================================================================
// IN-APP MESSENGER (CONVERSATIONS & REAL-TIME MESSAGES)
// =========================================================================

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return Date.now();
}

function formatMessageTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('en-ZA', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function sanitizeIdPart(raw: string, maxLen: number): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '');
  return (cleaned || 'id').slice(0, maxLen);
}

export function buildConversationId(
  buyerUid: string,
  sellerUid: string,
  contextType: ConversationContextType,
  contextId: string
): string {
  const b = sanitizeIdPart(buyerUid, 32);
  const s = sanitizeIdPart(sellerUid, 32);
  const t = sanitizeIdPart(contextType, 12);
  const c = sanitizeIdPart(contextId, 36);
  return `conv-${b}-${s}-${t}-${c}`.slice(0, 124);
}

function mapConversationDoc(raw: Record<string, unknown>, id: string): Conversation {
  const lastMs = tsToMs(raw.lastMessageAt);
  const ctxType =
    raw.contextType === 'service' || raw.contextType === 'product'
      ? raw.contextType
      : 'general';
  return {
    id,
    participantUids: Array.isArray(raw.participantUids)
      ? (raw.participantUids as string[])
      : [],
    buyerUid: String(raw.buyerUid || ''),
    buyerName: String(raw.buyerName || 'Customer'),
    sellerUid: String(raw.sellerUid || ''),
    sellerName: String(raw.sellerName || 'Local Seller'),
    contextType: ctxType,
    contextId: String(raw.contextId || id),
    contextTitle: String(raw.contextTitle || 'Enquiry'),
    lastMessageText: String(raw.lastMessageText || ''),
    lastSenderUid: String(raw.lastSenderUid || ''),
    lastMessageAtMs: lastMs,
    buyerLastReadAtMs: tsToMs(raw.buyerLastReadAt),
    sellerLastReadAtMs: tsToMs(raw.sellerLastReadAt),
    lastMessageTimeLabel: formatMessageTime(lastMs),
  };
}

function mapChatMessageDoc(raw: Record<string, unknown>, id: string): ChatMessage {
  const ms = tsToMs(raw.createdAt);
  return {
    id,
    senderUid: String(raw.senderUid || ''),
    senderName: String(raw.senderName || 'Resident'),
    text: String(raw.text || ''),
    createdAtMs: ms,
    timeLabel: formatMessageTime(ms),
  };
}

export async function ensureConversationInCloud(payload: {
  buyerUid: string;
  buyerName: string;
  sellerUid: string;
  sellerName: string;
  contextType: ConversationContextType;
  contextId: string;
  contextTitle: string;
}): Promise<Conversation> {
  const convId = buildConversationId(
    payload.buyerUid,
    payload.sellerUid,
    payload.contextType,
    payload.contextId
  );
  const convRef = doc(db, 'conversations', convId);

  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) {
      return mapConversationDoc(snap.data(), snap.id);
    }

    const safeSellerUid = sanitizeIdPart(payload.sellerUid, 128);
    const safeContextId = sanitizeIdPart(payload.contextId, 128);
    const newDoc = {
      id: convId,
      participantUids: [payload.buyerUid, safeSellerUid],
      buyerUid: payload.buyerUid,
      buyerName: (payload.buyerName.trim() || 'Postmasburg Resident').slice(0, 80),
      sellerUid: safeSellerUid,
      sellerName: (payload.sellerName.trim() || 'Local Seller').slice(0, 100),
      contextType: payload.contextType,
      contextId: safeContextId,
      contextTitle: (payload.contextTitle.trim() || 'Direct enquiry').slice(0, 140),
      lastMessageText: '',
      lastSenderUid: '',
      lastMessageAt: serverTimestamp(),
      buyerLastReadAt: serverTimestamp(),
      sellerLastReadAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(convRef, newDoc);
    return mapConversationDoc(newDoc, convId);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendChatMessageInCloud(payload: {
  conversation: Conversation;
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const trimmed = payload.text.trim();
  if (!trimmed) return;

  const msgId = makeSlugId('msg');
  const convRef = doc(db, 'conversations', payload.conversation.id);
  const msgRef = doc(db, 'conversations', payload.conversation.id, 'messages', msgId);
  const isBuyer = payload.senderUid === payload.conversation.buyerUid;

  const convUpdate: Record<string, unknown> = {
    lastMessageText: trimmed.slice(0, 200),
    lastSenderUid: payload.senderUid,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(isBuyer ? { buyerLastReadAt: serverTimestamp() } : { sellerLastReadAt: serverTimestamp() }),
  };

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      id: msgId,
      senderUid: payload.senderUid,
      senderName: (payload.senderName.trim() || 'Postmasburg Resident').slice(0, 80),
      text: trimmed.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    batch.update(convRef, convUpdate);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `conversations/${payload.conversation.id}/messages/${msgId}`
    );
  }
}

export async function markConversationReadInCloud(
  conversation: Conversation,
  readerUid: string
): Promise<void> {
  const isBuyer = readerUid === conversation.buyerUid;
  const isSeller = readerUid === conversation.sellerUid;
  if (!isBuyer && !isSeller) return;

  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      ...(isBuyer ? { buyerLastReadAt: serverTimestamp() } : { sellerLastReadAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

export function subscribeToUserConversations(
  uid: string,
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('participantUids', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Conversation[] = [];
      snapshot.forEach((d) => list.push(mapConversationDoc(d.data(), d.id)));
      list.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'conversations');
      }
    }
  );
}

export function subscribeToConversationMessages(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ChatMessage[] = [];
      snapshot.forEach((d) => list.push(mapChatMessageDoc(d.data(), d.id)));
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createListingFlagInCloud(payload: {
  targetType: ListingFlagTargetType;
  targetId: string;
  targetName: string;
  targetOwnerUid: string;
  reporterUid: string;
  reporterName: string;
  reasonCategory: ListingFlagReason;
  details: string;
}): Promise<ListingFlag> {
  const id = makeSlugId('flag');
  const cleanTargetId = sanitizeIdPart(payload.targetId, 128);
  const cleanOwnerUid = sanitizeIdPart(payload.targetOwnerUid || 'unknown', 128);
  const cleanDetails = (
    payload.details.trim().length >= 3
      ? payload.details.trim()
      : 'Flagged by community member for owner review.'
  ).slice(0, 600);

  const docData = {
    id,
    targetType: payload.targetType,
    targetId: cleanTargetId,
    targetName: (payload.targetName.trim() || 'Listing').slice(0, 120),
    targetOwnerUid: cleanOwnerUid,
    reporterUid: payload.reporterUid,
    reporterName: (payload.reporterName.trim() || 'Postmasburg Resident').slice(0, 80),
    reasonCategory: payload.reasonCategory,
    details: cleanDetails,
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'listingFlags', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `listingFlags/${id}`);
  }

  return mapListingFlagDoc(docData, id);
}

export async function adminResolveListingFlagInCloud(
  flag: ListingFlag,
  action: 'dismiss' | 'suspend_provider' | 'remove_product',
  resolutionNote?: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const nextStatus = action === 'dismiss' ? 'dismissed' : 'action_taken';
    const note = (
      resolutionNote?.trim() ||
      (action === 'dismiss'
        ? 'Reviewed and dismissed by owner'
        : action === 'suspend_provider'
        ? 'Business suspended following flag investigation'
        : 'Product listing removed following flag investigation')
    ).slice(0, 300);

    batch.update(doc(db, 'listingFlags', flag.id), {
      status: nextStatus,
      resolutionNote: note,
      updatedAt: serverTimestamp(),
    });

    if (action === 'suspend_provider' && flag.targetType === 'provider') {
      const targetRef = doc(db, 'providers', flag.targetId);
      const targetSnap = await getDoc(targetRef);
      if (!targetSnap.exists()) {
        const sample = INITIAL_MARKETPLACE_STATE.providers.find((p) => p.id === flag.targetId);
        if (sample) {
          batch.set(targetRef, {
            ...buildProviderSeedPayload(sample),
            approvalStatus: 'rejected',
            subscriptionStatus: 'expired',
            rejectionReason: note,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const patch: Record<string, unknown> = {
          approvalStatus: 'rejected',
          subscriptionStatus: 'expired',
          rejectionReason: note,
          updatedAt: serverTimestamp(),
        };
        buildMissingProviderFieldDefaults(flag.targetId, targetSnap.data(), patch);
        batch.update(targetRef, patch);
      }
    } else if (action === 'remove_product' && flag.targetType === 'product') {
      batch.delete(doc(db, 'products', flag.targetId));
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listingFlags/${flag.id}`);
  }
}

export async function createPaymentRecordInCloud(payload: {
  providerId: string;
  businessName: string;
  providerOwnerUid: string;
  gateway: 'paystack' | 'payfast' | 'yoco' | 'demo' | 'manual';
  amountZar: number;
  status: 'completed' | 'pending' | 'failed';
  checkoutId?: string;
  termsConsent?: TermsConsentRecord;
}): Promise<PaymentRecord> {
  const id = makeSlugId('pay');
  const cleanConsent = sanitizeTermsConsent(payload.termsConsent);
  const docData: Record<string, unknown> = {
    id,
    providerId: sanitizeIdPart(payload.providerId, 128),
    businessName: (payload.businessName.trim() || 'Local Business').slice(0, 100),
    providerOwnerUid: sanitizeIdPart(payload.providerOwnerUid, 128),
    gateway: payload.gateway,
    amountZar: Math.max(0, Math.min(100000, Math.round(payload.amountZar))),
    status: payload.status,
    ...(payload.checkoutId ? { checkoutId: payload.checkoutId.slice(0, 128) } : {}),
    ...(cleanConsent ? { termsConsent: cleanConsent } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'payments', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${id}`);
  }

  return mapPaymentDoc(docData, id);
}

export async function adminUpdateSubscriptionPriceInCloud(newPriceZar: number): Promise<void> {
  const safePrice = Math.max(0, Math.min(10000, Math.round(newPriceZar)));
  try {
    await setDoc(
      doc(db, 'settings', 'marketplace'),
      {
        id: 'marketplace',
        subscriptionMonthlyPriceZar: safePrice,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/marketplace');
  }
}

export async function adminUpdateAutoApproveInCloud(enabled: boolean): Promise<string> {
  const nowIso = new Date().toISOString();
  writeLocalAutoApprove(enabled, nowIso);
  try {
    await setDoc(
      doc(db, 'settings', 'marketplace'),
      {
        id: 'marketplace',
        autoApproveListings: Boolean(enabled),
        autoApproveUpdatedAt: nowIso,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'settings/marketplace');
  }
  return nowIso;
}

export async function adminUpdateColorSchemeInCloud(schemeId: ColorSchemeId): Promise<ColorSchemeId> {
  const safeId = normalizeColorSchemeId(schemeId);
  writeLocalColorScheme(safeId);
  try {
    await setDoc(
      doc(db, 'settings', 'marketplace'),
      {
        id: 'marketplace',
        colorSchemeId: safeId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not persist colorSchemeId to Firestore yet (using local persistence):', err);
  }
  return safeId;
}

export async function adminMarkEmergencyNumbersVerifiedInCloud(): Promise<string> {
  const nowIso = new Date().toISOString();
  writeLocalEmergencyVerifiedAt(nowIso);
  try {
    await setDoc(
      doc(db, 'settings', 'marketplace'),
      {
        id: 'marketplace',
        emergencyNumbersVerifiedAt: nowIso,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn(
      'Could not persist emergencyNumbersVerifiedAt to Firestore yet (using local persistence):',
      err
    );
  }
  return nowIso;
}

export async function createSellerReviewInCloud(payload: {
  sellerUid: string;
  sellerName: string;
  productId?: string;
  productTitle?: string;
  reviewerUid: string;
  reviewerName: string;
  rating: number;
  comment: string;
}): Promise<SellerReview> {
  const mod = checkProhibitedContent([
    { label: 'comment', text: payload.comment },
    { label: 'reviewerName', text: payload.reviewerName },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This review contains prohibited language.');
  }

  const cleanComment = payload.comment.trim();
  if (cleanComment.length < 5) {
    throw new Error('Please write at least 5 characters for your seller review.');
  }

  const id = makeSlugId('srev');
  const cleanSellerUid = sanitizeIdPart(payload.sellerUid, 128);
  const cleanProductId = payload.productId ? sanitizeIdPart(payload.productId, 128) : undefined;
  const docData: Record<string, unknown> = {
    id,
    sellerUid: cleanSellerUid,
    sellerName: (payload.sellerName.trim() || 'Postmasburg Seller').slice(0, 80),
    ...(cleanProductId ? { productId: cleanProductId } : {}),
    ...(payload.productTitle ? { productTitle: payload.productTitle.trim().slice(0, 120) } : {}),
    reviewerUid: payload.reviewerUid,
    reviewerName: (payload.reviewerName.trim() || 'Postmasburg Resident').slice(0, 80),
    rating: Math.max(1, Math.min(5, Math.round(Number(payload.rating) || 5))),
    comment: cleanComment.slice(0, 1000),
    hiddenByAdmin: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sellerReviews', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `sellerReviews/${id}`);
  }

  return mapSellerReviewDoc(docData, id);
}

export async function replyToSellerReviewInCloud(reviewId: string, reply: string): Promise<void> {
  const trimmed = reply.trim();
  if (trimmed.length < 2) {
    throw new Error('Reply must be at least 2 characters.');
  }
  const today = new Date().toISOString().slice(0, 10);
  try {
    await updateDoc(doc(db, 'sellerReviews', reviewId), {
      sellerReply: trimmed.slice(0, 600),
      sellerRepliedAt: today,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sellerReviews/${reviewId}`);
  }
}

// =========================================================================
// SAFE BUSINESS DELETION LOG, ACCOUNT BAN LOCKS & APPEALS
// =========================================================================

export async function deleteProviderWithReasonInCloud(
  provider: ProviderProfile,
  reason: string,
  deletedByUid: string,
  deletedByRole: 'owner' | 'admin'
): Promise<DeletedBusinessRecord> {
  const cleanReason = reason.trim().slice(0, 400) || 'Closed by owner';
  const recordId = makeSlugId('delbiz');
  const logPayload = {
    id: recordId,
    providerId: sanitizeIdPart(provider.id, 128),
    businessName: (provider.businessName.trim() || 'Business').slice(0, 100),
    ownerUid: sanitizeIdPart(provider.ownerUid || deletedByUid, 128),
    ownerName: (provider.ownerName.trim() || 'Business Owner').slice(0, 80),
    category: (provider.category.trim() || 'Other Services').slice(0, 60),
    reason: cleanReason,
    deletedByUid: sanitizeIdPart(deletedByUid, 128),
    deletedByRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    // Delete any subcollection priceListFiles first
    try {
      const filesSnap = await getDocs(collection(db, 'providers', provider.id, 'priceListFiles'));
      const fileIds: string[] = [];
      filesSnap.forEach((d) => fileIds.push(d.id));
      for (let i = 0; i < fileIds.length; i += 15) {
        const batch = writeBatch(db);
        for (const fid of fileIds.slice(i, i + 15)) {
          batch.delete(doc(db, 'providers', provider.id, 'priceListFiles', fid));
        }
        await batch.commit();
      }
    } catch {
      // Subcollection may not exist
    }

    await deleteDoc(doc(db, 'providers', provider.id)).catch(() => {
      // Sample-only local providers may not have a Firestore doc yet
    });
    await setDoc(doc(db, 'deletedBusinesses', recordId), logPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `providers/${provider.id}`);
  }

  return mapDeletedBusinessDoc(logPayload, recordId);
}

export async function checkBanLocksInCloud(params: {
  uid?: string | null;
  email?: string;
  phone?: string;
  idNumber?: string;
  idNumberHash?: string;
}): Promise<BanRecord | null> {
  const candidateLockIds: string[] = [];
  const addLock = (id: string | null) => {
    if (id) candidateLockIds.push(id);
  };
  if (params.uid && params.uid !== 'guest') {
    addLock(await computeBanLockId('uid', params.uid));
  }
  if (params.email && params.email.trim()) {
    addLock(await computeBanLockId('email', params.email));
  }
  if (params.phone && params.phone.trim().length >= 7) {
    addLock(await computeBanLockId('phone', params.phone));
  }
  if (params.idNumber && params.idNumber.trim().length === 13) {
    const idHash = await sha256Hex(params.idNumber.trim());
    addLock(await computeBanLockId('idhash', idHash));
  } else if (params.idNumberHash && params.idNumberHash.length >= 16) {
    addLock(await computeBanLockId('idhash', params.idNumberHash));
  }

  for (const lockId of Array.from(new Set(candidateLockIds))) {
    try {
      const lockSnap = await getDoc(doc(db, 'banLocks', lockId));
      if (!lockSnap.exists()) continue;
      const lockData = lockSnap.data();
      const banId = String(lockData.banId || '');
      if (banId) {
        try {
          const banSnap = await getDoc(doc(db, 'bans', banId));
          if (banSnap.exists()) {
            const mapped = mapBanDoc(banSnap.data(), banSnap.id);
            if (mapped.status === 'active') return mapped;
            continue;
          }
        } catch {
          // If cross-UID ban doc isn't readable, construct active block notice from lock metadata (no PII)
        }
      }
      return {
        id: banId || lockId,
        targetUid: String(lockData.uid || params.uid || ''),
        reason: String(lockData.reason || 'Suspended by Website Owner'),
        status: 'active',
        bannedByUid: 'admin',
        createdAt: tsToDateStr(lockData.createdAt),
      };
    } catch {
      // Ignore permission or offline errors cleanly
    }
  }

  if (params.uid && params.uid !== 'guest') {
    try {
      const q = query(
        collection(db, 'bans'),
        where('targetUid', '==', params.uid),
        where('status', '==', 'active'),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        return mapBanDoc(d.data(), d.id);
      }
    } catch {
      // Ignore
    }
  }
  return null;
}

export async function adminBanAccountInCloud(payload: {
  targetUid: string;
  targetEmail?: string;
  targetPhone?: string;
  targetIdNumberHash?: string;
  targetBusinessName?: string;
  reason: string;
  bannedByUid: string;
  suspendProviderIds?: string[];
}): Promise<BanRecord> {
  const banId = makeSlugId('ban');
  const cleanTargetUid = sanitizeIdPart(payload.targetUid, 128);
  const cleanReason =
    payload.reason.trim().slice(0, 400) || 'Account suspended by Website Owner.';

  const lockIds: string[] = [];
  const pushBanLock = (id: string | null) => {
    if (id) lockIds.push(id);
  };
  pushBanLock(await computeBanLockId('uid', cleanTargetUid));
  if (payload.targetEmail?.trim()) {
    pushBanLock(await computeBanLockId('email', payload.targetEmail));
  }
  if (payload.targetPhone?.trim() && payload.targetPhone.replace(/\D/g, '').length >= 7) {
    pushBanLock(await computeBanLockId('phone', payload.targetPhone));
  }
  if (payload.targetIdNumberHash && payload.targetIdNumberHash.length >= 16) {
    pushBanLock(await computeBanLockId('idhash', payload.targetIdNumberHash));
  }
  const uniqueLockIds = Array.from(new Set(lockIds));

  const banDoc: Record<string, unknown> = {
    id: banId,
    targetUid: cleanTargetUid,
    ...(payload.targetEmail?.trim()
      ? { targetEmail: payload.targetEmail.trim().slice(0, 160) }
      : {}),
    ...(payload.targetPhone?.trim()
      ? { targetPhone: payload.targetPhone.trim().slice(0, 30) }
      : {}),
    ...(payload.targetIdNumberHash
      ? { targetIdNumberHash: payload.targetIdNumberHash.slice(0, 64) }
      : {}),
    ...(payload.targetBusinessName?.trim()
      ? { targetBusinessName: payload.targetBusinessName.trim().slice(0, 100) }
      : {}),
    reason: cleanReason,
    status: 'active' as const,
    lockIds: uniqueLockIds,
    bannedByUid: sanitizeIdPart(payload.bannedByUid, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'bans', banId), banDoc);
    for (const lid of uniqueLockIds) {
      batch.set(doc(db, 'banLocks', lid), {
        id: lid,
        banId,
        uid: cleanTargetUid,
        reason: cleanReason.slice(0, 300),
        createdAt: serverTimestamp(),
      });
    }
    for (const pid of payload.suspendProviderIds || []) {
      const targetRef = doc(db, 'providers', pid);
      const snap = await getDoc(targetRef);
      if (snap.exists()) {
        const patch: Record<string, unknown> = {
          approvalStatus: 'rejected',
          subscriptionStatus: 'expired',
          rejectionReason: cleanReason.slice(0, 300),
          updatedAt: serverTimestamp(),
        };
        buildMissingProviderFieldDefaults(pid, snap.data(), patch);
        batch.update(targetRef, patch);
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bans/${banId}`);
  }

  return mapBanDoc(banDoc, banId);
}

export async function submitBanAppealInCloud(payload: {
  ban: BanRecord;
  uid: string;
  appellantName: string;
  email?: string;
  phone?: string;
  message: string;
}): Promise<BanAppeal> {
  const appealId = makeSlugId('appeal');
  const cleanMsg = payload.message.trim().slice(0, 1000);
  if (cleanMsg.length < 10) {
    throw new Error('Please write at least 10 characters explaining your appeal.');
  }

  const docData: Record<string, unknown> = {
    id: appealId,
    banId: sanitizeIdPart(payload.ban.id, 128),
    uid: sanitizeIdPart(payload.uid, 128),
    appellantName: (payload.appellantName.trim() || 'Resident').slice(0, 80),
    ...(payload.email?.trim() ? { email: payload.email.trim().slice(0, 160) } : {}),
    ...(payload.phone?.trim() ? { phone: payload.phone.trim().slice(0, 30) } : {}),
    message: cleanMsg,
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'banAppeals', appealId), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `banAppeals/${appealId}`);
  }

  return mapBanAppealDoc(docData, appealId);
}

export async function adminResolveBanAppealInCloud(
  appeal: BanAppeal,
  decision: 'reinstated' | 'rejected',
  adminNote?: string
): Promise<void> {
  const note = (
    adminNote?.trim() ||
    (decision === 'reinstated'
      ? 'Account reinstated by Website Owner.'
      : 'Appeal declined; suspension remains active.')
  ).slice(0, 400);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'banAppeals', appeal.id), {
      status: decision,
      adminNote: note,
      updatedAt: serverTimestamp(),
    });

    if (decision === 'reinstated' && appeal.banId) {
      const banRef = doc(db, 'bans', appeal.banId);
      const banSnap = await getDoc(banRef);
      if (banSnap.exists()) {
        batch.update(banRef, {
          status: 'lifted',
          updatedAt: serverTimestamp(),
        });
        const lockIds = banSnap.data().lockIds;
        if (Array.isArray(lockIds)) {
          for (const lid of lockIds) {
            if (typeof lid === 'string' && lid) {
              batch.delete(doc(db, 'banLocks', lid));
            }
          }
        }
      }
      const uidLockId = await computeBanLockId('uid', appeal.uid);
      if (uidLockId) {
        batch.delete(doc(db, 'banLocks', uidLockId));
      }
      if (appeal.email) {
        const emailLockId = await computeBanLockId('email', appeal.email);
        if (emailLockId) {
          batch.delete(doc(db, 'banLocks', emailLockId));
        }
      }
      if (appeal.phone) {
        const phoneLockId = await computeBanLockId('phone', appeal.phone);
        if (phoneLockId) {
          batch.delete(doc(db, 'banLocks', phoneLockId));
        }
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banAppeals/${appeal.id}`);
  }
}

// =========================================================================
// SAVED PROFILES & SAVED CONTACT NUMBERS (Cloud + localStorage sync)
// =========================================================================

const SAVED_LIBRARY_STORAGE_PREFIX = '8420_saved_library_v1_';

function sanitizeSavedProfiles(list: unknown): SavedProfileEntry[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is SavedProfileEntry => Boolean(item && typeof item === 'object'))
    .slice(0, 100)
    .map((item): SavedProfileEntry => ({
      targetType: item.targetType === 'product' ? 'product' : 'provider',
      targetId: String(item.targetId || '').slice(0, 128),
      title: String(item.title || 'Saved Listing').slice(0, 120),
      subtitle: String(item.subtitle || '').slice(0, 120),
      ...(typeof item.phone === 'string' && item.phone.trim()
        ? { phone: item.phone.trim().slice(0, 30) }
        : {}),
      savedAt: String(item.savedAt || new Date().toISOString()),
    }))
    .filter((item) => item.targetId.length > 0);
}

function sanitizeSavedNumbers(list: unknown): SavedNumberEntry[] {
  if (!Array.isArray(list)) return [];
  const seenIds = new Set<string>();
  return list
    .filter((item): item is SavedNumberEntry => Boolean(item && typeof item === 'object'))
    .slice(0, 100)
    .map((item, idx) => {
      let candidateId = String(item.id || makeSlugId(`num-${idx}`)).slice(0, 128);
      if (seenIds.has(candidateId)) {
        candidateId = `${candidateId.slice(0, 110)}-${idx}`;
      }
      seenIds.add(candidateId);
      return {
        id: candidateId,
        label: String(item.label || 'Saved Number').slice(0, 100),
        phone: String(item.phone || '').slice(0, 30),
        ...(typeof item.category === 'string' && item.category.trim()
          ? { category: item.category.trim().slice(0, 60) }
          : {}),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, 160) }
          : {}),
        ...(typeof item.providerId === 'string' && item.providerId.trim()
          ? { providerId: item.providerId.trim().slice(0, 128) }
          : {}),
        savedAt: String(item.savedAt || new Date().toISOString()),
      };
    })
    .filter((item) => item.phone.trim().length > 0);
}

function sanitizeProductAlerts(list: unknown): ProductWatchAlert[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is ProductWatchAlert => Boolean(item && typeof item === 'object'))
    .slice(0, 50)
    .map((item) => {
      const resolvedTitle = String(item.title || item.sourceTitle || 'Similar item').slice(0, 120);
      const sanitizedKeywords: string | string[] = Array.isArray(item.keywords)
        ? item.keywords
            .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
            .slice(0, 12)
            .map((k) => k.trim().slice(0, 40))
        : typeof item.keywords === 'string' && item.keywords.trim()
        ? item.keywords.trim().slice(0, 120)
        : [];
      return {
        id: String(item.id || makeSlugId('alert')).slice(0, 128),
        sourceProductId: String(item.sourceProductId || '').slice(0, 128),
        title: resolvedTitle,
        ...(typeof item.sourceTitle === 'string' && item.sourceTitle.trim()
          ? { sourceTitle: item.sourceTitle.trim().slice(0, 120) }
          : {}),
        category: String(item.category || 'Other').slice(0, 60),
        keywords: sanitizedKeywords,
        ...(typeof item.maxPriceZar === 'number' && Number.isFinite(item.maxPriceZar) && item.maxPriceZar >= 0
          ? { maxPriceZar: Math.round(item.maxPriceZar) }
          : {}),
        createdAt: String(item.createdAt || new Date().toISOString()),
      };
    })
    .filter((item) => (item.title || item.sourceTitle || '').trim().length > 0);
}

function sanitizeNotificationKeys(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return Array.from(
    new Set(
      list
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim().slice(0, 140))
    )
  ).slice(0, 200);
}

export function readLocalSavedLibrary(uid?: string | null): UserSavedLibrary {
  const key = `${SAVED_LIBRARY_STORAGE_PREFIX}${uid || 'guest'}`;
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        savedProfiles: [],
        savedNumbers: [],
        productAlerts: [],
        readNotificationKeys: [],
        dismissedNotificationKeys: [],
        updatedAt: '',
      };
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return {
        savedProfiles: [],
        savedNumbers: [],
        productAlerts: [],
        readNotificationKeys: [],
        dismissedNotificationKeys: [],
        updatedAt: '',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      savedProfiles: sanitizeSavedProfiles(parsed?.savedProfiles),
      savedNumbers: sanitizeSavedNumbers(parsed?.savedNumbers),
      productAlerts: sanitizeProductAlerts(parsed?.productAlerts),
      readNotificationKeys: sanitizeNotificationKeys(parsed?.readNotificationKeys),
      dismissedNotificationKeys: sanitizeNotificationKeys(parsed?.dismissedNotificationKeys),
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return {
      savedProfiles: [],
      savedNumbers: [],
      productAlerts: [],
      readNotificationKeys: [],
      dismissedNotificationKeys: [],
      updatedAt: '',
    };
  }
}

export function writeLocalSavedLibrary(uid: string | null | undefined, library: UserSavedLibrary): void {
  const key = `${SAVED_LIBRARY_STORAGE_PREFIX}${uid || 'guest'}`;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(library));
  } catch {
    // Ignore quota issues
  }
}

export async function loadUserSavedLibraryInCloud(uid?: string | null): Promise<UserSavedLibrary> {
  const local = readLocalSavedLibrary(uid);
  if (!uid) return local;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'saved', 'library'));
    if (!snap.exists()) {
      return local;
    }
    const data = snap.data();
    const cloudLib: UserSavedLibrary = {
      savedProfiles: sanitizeSavedProfiles(data.savedProfiles),
      savedNumbers: sanitizeSavedNumbers(data.savedNumbers),
      productAlerts: sanitizeProductAlerts(data.productAlerts),
      readNotificationKeys: sanitizeNotificationKeys(data.readNotificationKeys),
      dismissedNotificationKeys: sanitizeNotificationKeys(data.dismissedNotificationKeys),
      updatedAt: tsToDateStr(data.updatedAt, local.updatedAt || new Date().toISOString()),
    };
    writeLocalSavedLibrary(uid, cloudLib);
    return cloudLib;
  } catch {
    return local;
  }
}

export async function saveUserSavedLibraryInCloud(
  uid: string | null | undefined,
  library: UserSavedLibrary
): Promise<void> {
  const clean: UserSavedLibrary = {
    savedProfiles: sanitizeSavedProfiles(library.savedProfiles),
    savedNumbers: sanitizeSavedNumbers(library.savedNumbers),
    productAlerts: sanitizeProductAlerts(library.productAlerts),
    readNotificationKeys: sanitizeNotificationKeys(library.readNotificationKeys),
    dismissedNotificationKeys: sanitizeNotificationKeys(library.dismissedNotificationKeys),
    updatedAt: library.updatedAt || new Date().toISOString(),
  };
  writeLocalSavedLibrary(uid, clean);
  if (!uid) return;
  try {
    await setDoc(doc(db, 'users', uid, 'saved', 'library'), {
      uid: sanitizeIdPart(uid, 128),
      savedProfiles: clean.savedProfiles,
      savedNumbers: clean.savedNumbers,
      productAlerts: clean.productAlerts || [],
      readNotificationKeys: clean.readNotificationKeys || [],
      dismissedNotificationKeys: clean.dismissedNotificationKeys || [],
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Local cache preserves saved items if offline or rules pending
  }
}
