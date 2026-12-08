import {
  collection,
  deleteDoc,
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
import type {
  AdminUserSummary,
  ChatMessage,
  Conversation,
  ConversationContextType,
  CustomerAccount,
  ListingFlag,
  ListingFlagReason,
  ListingFlagTargetType,
  MarketplaceProduct,
  OpenTownRequest,
  PaymentRecord,
  ProductCondition,
  ProviderProfile,
  RequestStatus,
  Review,
  ReviewReport,
  ServiceRequest,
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

function mapProviderDoc(raw: Record<string, unknown>, id: string): ProviderProfile {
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
    phone: String(raw.phone || ''),
    phoneVerified: Boolean(raw.phoneVerified),
    email: String(raw.email || ''),
    profilePhoto: String(raw.profilePhoto || ''),
    ...(typeof raw.coverPhoto === 'string' && raw.coverPhoto.length > 0
      ? { coverPhoto: raw.coverPhoto }
      : {}),
    workPhotos: Array.isArray(raw.workPhotos)
      ? (raw.workPhotos as ProviderProfile['workPhotos'])
      : [],
    yearsExperience: Number(raw.yearsExperience) || 0,
    qualifications: String(raw.qualifications || ''),
    approvalStatus: (raw.approvalStatus as ProviderProfile['approvalStatus']) || 'pending',
    ...(typeof raw.rejectionReason === 'string' ? { rejectionReason: raw.rejectionReason } : {}),
    subscriptionStatus:
      (raw.subscriptionStatus as ProviderProfile['subscriptionStatus']) || 'expired',
    subscriptionEndsAt: String(raw.subscriptionEndsAt || ''),
    profileViews: Number(raw.profileViews) || 0,
    requestsReceived: Number(raw.requestsReceived) || 0,
    joinedAt: String(raw.joinedAt || tsToDateStr(raw.createdAt)),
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
    ...(typeof raw.websiteUrl === 'string' && raw.websiteUrl.length > 0
      ? { websiteUrl: raw.websiteUrl }
      : {}),
  };
}

function buildProviderSeedPayload(p: ProviderProfile): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: p.id,
    ownerUid: p.ownerUid,
    businessName: (p.businessName || 'Local Business').slice(0, 100),
    ownerName: (p.ownerName || 'Business Owner').slice(0, 80),
    category: (p.category || 'Other Services').slice(0, 60),
    description: (p.description || '').slice(0, 1000),
    services: (p.services || []).slice(0, 40),
    serviceArea: (p.serviceArea || '').slice(0, 160),
    workingHours: (p.workingHours || '').slice(0, 160),
    phone: (p.phone || '').slice(0, 30),
    phoneVerified: Boolean(p.phoneVerified),
    email: (p.email || '').slice(0, 160),
    profilePhoto: (p.profilePhoto || 'avatar:84:#1B5E3F').slice(0, 145000),
    ...(p.coverPhoto ? { coverPhoto: p.coverPhoto.slice(0, 145000) } : {}),
    workPhotos: (p.workPhotos || []).slice(0, 24),
    yearsExperience: Math.max(0, Math.min(80, Math.round(Number(p.yearsExperience) || 0))),
    qualifications: (p.qualifications || '').slice(0, 240),
    approvalStatus: p.approvalStatus || 'approved',
    subscriptionStatus: p.subscriptionStatus || 'active',
    subscriptionEndsAt: (p.subscriptionEndsAt || '').slice(0, 32),
    profileViews: Math.max(0, Math.round(Number(p.profileViews) || 0)),
    requestsReceived: Math.max(0, Math.round(Number(p.requestsReceived) || 0)),
    joinedAt: (p.joinedAt || new Date().toISOString().slice(0, 10)).slice(0, 32),
    ...(p.contactStartTime ? { contactStartTime: p.contactStartTime.slice(0, 10) } : {}),
    ...(p.contactEndTime ? { contactEndTime: p.contactEndTime.slice(0, 10) } : {}),
    ...(p.allowInAppChat !== undefined ? { allowInAppChat: Boolean(p.allowInAppChat) } : {}),
    ...(p.allowCall !== undefined ? { allowCall: Boolean(p.allowCall) } : {}),
    ...(p.allowWhatsApp !== undefined ? { allowWhatsApp: Boolean(p.allowWhatsApp) } : {}),
    ...(p.allowEmail !== undefined ? { allowEmail: Boolean(p.allowEmail) } : {}),
    ...(p.websiteUrl ? { websiteUrl: p.websiteUrl.trim().slice(0, 240) } : {}),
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
    cleanUpdates.services = existingData.services.slice(0, 40);
  }
  if (Array.isArray(existingData.workPhotos) && existingData.workPhotos.length > 24 && cleanUpdates.workPhotos === undefined) {
    cleanUpdates.workPhotos = existingData.workPhotos.slice(0, 24);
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
  const validConditions: ProductCondition[] = ['New', 'Like New', 'Good Used', 'Fair'];
  const cond = validConditions.includes(raw.condition as ProductCondition)
    ? (raw.condition as ProductCondition)
    : 'Good Used';
  return {
    id,
    sellerUid: String(raw.sellerUid || ''),
    sellerName: String(raw.sellerName || 'Postmasburg Resident'),
    sellerPhone: String(raw.sellerPhone || ''),
    ...(typeof raw.sellerEmail === 'string' && raw.sellerEmail.length > 0
      ? { sellerEmail: raw.sellerEmail }
      : {}),
    title: String(raw.title || ''),
    priceZar: Math.max(0, Math.round(Number(raw.priceZar) || 0)),
    category: String(raw.category || 'Other'),
    condition: cond,
    area: String(raw.area || 'Postmasburg'),
    description: String(raw.description || ''),
    photos: Array.isArray(raw.photos) ? (raw.photos as string[]) : [],
    status: raw.status === 'sold' ? 'sold' : 'available',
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
    raw.gateway === 'payfast' ||
    raw.gateway === 'yoco' ||
    raw.gateway === 'manual'
      ? raw.gateway
      : 'demo';
  const st =
    raw.status === 'pending' || raw.status === 'failed' ? raw.status : 'completed';
  const ms = raw.createdAt instanceof Timestamp ? raw.createdAt.toMillis() : Date.now();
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
}> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'marketplace'));
    if (!snap.exists()) {
      return { seeded: false, monthlyPriceZar: 149 };
    }
    const data = snap.data();
    return {
      seeded: Boolean(data.seeded),
      monthlyPriceZar: Number(data.subscriptionMonthlyPriceZar) || 149,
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
      return { seeded: false, monthlyPriceZar: 149 };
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
        photos: prod.photos.slice(0, 4),
        status: prod.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch2.set(doc(db, 'settings', 'marketplace'), {
      id: 'marketplace',
      seeded: true,
      subscriptionMonthlyPriceZar: INITIAL_MARKETPLACE_STATE.subscriptionMonthlyPriceZar,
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
  monthlyPriceZar: number;
}> {
  const { uid, isAdmin } = options;
  const settingInfo = await checkIsCloudSeeded();

  if (!settingInfo.seeded) {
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

    const preSeedUsers: AdminUserSummary[] = [];
    const preSeedFlags: ListingFlag[] = [];
    const preSeedPayments: PaymentRecord[] = [];
    if (uid && isAdmin) {
      try {
        const [uSnap, fSnap, pSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(250))),
          getDocs(query(collection(db, 'listingFlags'), limit(120))),
          getDocs(query(collection(db, 'payments'), limit(150))),
        ]);
        uSnap.forEach((d) => preSeedUsers.push(mapUserSummaryDoc(d.data(), d.id)));
        fSnap.forEach((d) => preSeedFlags.push(mapListingFlagDoc(d.data(), d.id)));
        pSnap.forEach((d) => preSeedPayments.push(mapPaymentDoc(d.data(), d.id)));
      } catch {
        // Non-fatal in pre-seed mode
      }
    }

    return {
      seeded: false,
      categories: INITIAL_MARKETPLACE_STATE.categories,
      categoryDocs: [],
      providers: INITIAL_MARKETPLACE_STATE.providers,
      reviews: INITIAL_MARKETPLACE_STATE.reviews,
      requests: INITIAL_MARKETPLACE_STATE.requests,
      reports: INITIAL_MARKETPLACE_STATE.reports,
      openTownRequests: INITIAL_MARKETPLACE_STATE.openTownRequests,
      products: mergedProducts,
      listingFlags: preSeedFlags,
      payments: preSeedPayments.sort((a, b) => b.createdAtMs - a.createdAtMs),
      users: preSeedUsers.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      monthlyPriceZar: 149,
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
      const liveSnap = await getDocs(
        query(
          collection(db, 'providers'),
          where('approvalStatus', '==', 'approved'),
          where('subscriptionStatus', '==', 'active'),
          limit(60)
        )
      );
      liveSnap.forEach((d) => providerMap.set(d.id, mapProviderDoc(d.data(), d.id)));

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

  const providersList = Array.from(providerMap.values());
  const mergedCategories = mergeCategoryLists(
    categoryDocs.map((c) => c.name),
    INITIAL_CATEGORIES,
    providersList.map((p) => p.category)
  );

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
      products.length > 0
        ? products.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : INITIAL_MARKETPLACE_STATE.products,
    listingFlags: listingFlags.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    payments: payments.sort((a, b) => b.createdAtMs - a.createdAtMs),
    users: users.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    monthlyPriceZar: settingInfo.monthlyPriceZar,
  };
}

export async function createProviderInCloud(
  ownerUid: string,
  data: Partial<ProviderProfile>
): Promise<ProviderProfile> {
  const mod = checkProhibitedContent([
    { label: 'businessName', text: data.businessName || '' },
    { label: 'ownerName', text: data.ownerName || '' },
    { label: 'category', text: data.category || '' },
    { label: 'description', text: data.description || '' },
    { label: 'qualifications', text: data.qualifications || '' },
    {
      label: 'services',
      text: (data.services || [])
        .map((s) => `${s.name || ''} ${s.subCategory || ''}`)
        .join(' '),
    },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This business profile contains prohibited content.');
  }

  const id = makeSlugId('prov');
  const today = new Date().toISOString().slice(0, 10);
  const subEnd =
    data.subscriptionStatus === 'active'
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : today;

  const docData = {
    id,
    ownerUid,
    businessName: (data.businessName || '').trim().slice(0, 100),
    ownerName: ((data.ownerName || '').trim() || 'Business Owner').slice(0, 80),
    category: ((data.category || '').trim() || 'Plumbing').slice(0, 60),
    description: (data.description || '').trim().slice(0, 1000),
    services: (data.services || []).slice(0, 40),
    serviceArea: (data.serviceArea || '').trim().slice(0, 160),
    workingHours: (data.workingHours || '').trim().slice(0, 160),
    phone: (data.phone || '').trim().slice(0, 30),
    phoneVerified: Boolean(data.phoneVerified),
    email: (data.email || '').trim().slice(0, 160),
    profilePhoto: (data.profilePhoto || 'avatar:84:#1B5E3F').slice(0, 145000),
    ...(data.coverPhoto ? { coverPhoto: data.coverPhoto.slice(0, 145000) } : {}),
    workPhotos: (data.workPhotos || []).slice(0, 24),
    yearsExperience: Math.max(0, Math.min(80, Math.round(Number(data.yearsExperience) || 0))),
    qualifications: (data.qualifications || '').trim().slice(0, 240),
    approvalStatus: 'pending' as const,
    subscriptionStatus: (data.subscriptionStatus === 'active' ? 'active' : 'expired') as
      | 'active'
      | 'expired',
    subscriptionEndsAt: subEnd,
    profileViews: 0,
    requestsReceived: 0,
    joinedAt: today,
    ...(data.contactStartTime ? { contactStartTime: data.contactStartTime.slice(0, 10) } : {}),
    ...(data.contactEndTime ? { contactEndTime: data.contactEndTime.slice(0, 10) } : {}),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
    ...(data.websiteUrl ? { websiteUrl: data.websiteUrl.trim().slice(0, 240) } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'providers', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `providers/${id}`);
  }

  return mapProviderDoc(docData, id);
}

export async function updateProviderInCloud(
  providerId: string,
  updates: Partial<ProviderProfile>
): Promise<void> {
  const mod = checkProhibitedContent([
    { label: 'businessName', text: updates.businessName || '' },
    { label: 'ownerName', text: updates.ownerName || '' },
    { label: 'category', text: updates.category || '' },
    { label: 'description', text: updates.description || '' },
    { label: 'qualifications', text: updates.qualifications || '' },
    {
      label: 'services',
      text: (updates.services || [])
        .map((s) => `${s.name || ''} ${s.subCategory || ''}`)
        .join(' '),
    },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This profile update contains prohibited content.');
  }

  const clean: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.businessName !== undefined) clean.businessName = updates.businessName.slice(0, 100);
  if (updates.ownerName !== undefined) clean.ownerName = updates.ownerName.slice(0, 80);
  if (updates.category !== undefined) clean.category = updates.category.slice(0, 60);
  if (updates.description !== undefined) clean.description = updates.description.slice(0, 1000);
  if (updates.services !== undefined) clean.services = updates.services.slice(0, 40);
  if (updates.serviceArea !== undefined) clean.serviceArea = updates.serviceArea.slice(0, 160);
  if (updates.workingHours !== undefined) clean.workingHours = updates.workingHours.slice(0, 160);
  if (updates.phone !== undefined) clean.phone = updates.phone.slice(0, 30);
  if (updates.phoneVerified !== undefined) clean.phoneVerified = Boolean(updates.phoneVerified);
  if (updates.email !== undefined) clean.email = updates.email.slice(0, 160);
  if (updates.profilePhoto !== undefined) clean.profilePhoto = updates.profilePhoto.slice(0, 145000);
  if (updates.coverPhoto !== undefined) clean.coverPhoto = updates.coverPhoto.slice(0, 145000);
  if (updates.workPhotos !== undefined) clean.workPhotos = updates.workPhotos.slice(0, 24);
  if (updates.yearsExperience !== undefined) {
    clean.yearsExperience = Math.max(0, Math.min(80, Math.round(updates.yearsExperience)));
  }
  if (updates.qualifications !== undefined) clean.qualifications = updates.qualifications.slice(0, 240);
  if (updates.subscriptionStatus !== undefined) clean.subscriptionStatus = updates.subscriptionStatus;
  if (updates.subscriptionEndsAt !== undefined) clean.subscriptionEndsAt = updates.subscriptionEndsAt;
  if (updates.contactStartTime !== undefined) clean.contactStartTime = updates.contactStartTime.slice(0, 10);
  if (updates.contactEndTime !== undefined) clean.contactEndTime = updates.contactEndTime.slice(0, 10);
  if (updates.allowInAppChat !== undefined) clean.allowInAppChat = Boolean(updates.allowInAppChat);
  if (updates.allowCall !== undefined) clean.allowCall = Boolean(updates.allowCall);
  if (updates.allowWhatsApp !== undefined) clean.allowWhatsApp = Boolean(updates.allowWhatsApp);
  if (updates.allowEmail !== undefined) clean.allowEmail = Boolean(updates.allowEmail);
  if (updates.websiteUrl !== undefined) clean.websiteUrl = updates.websiteUrl.trim().slice(0, 240);

  const providerRef = doc(db, 'providers', providerId);
  try {
    const existingSnap = await getDoc(providerRef);
    if (!existingSnap.exists()) {
      const sample = INITIAL_MARKETPLACE_STATE.providers.find((p) => p.id === providerId);
      if (!sample) {
        throw new Error('Business listing does not exist in Cloud Firestore yet.');
      }
      await setDoc(providerRef, {
        ...buildProviderSeedPayload(sample),
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    buildMissingProviderFieldDefaults(providerId, existingSnap.data(), clean);
    await updateDoc(providerRef, clean);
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
      await setDoc(providerRef, {
        ...buildProviderSeedPayload(sample),
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    buildMissingProviderFieldDefaults(providerId, existingSnap.data(), payload);
    await updateDoc(providerRef, payload);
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
    sellerEmail?: string;
    title: string;
    priceZar: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
    contactStartTime?: string;
    contactEndTime?: string;
    allowInAppChat?: boolean;
    allowCall?: boolean;
    allowWhatsApp?: boolean;
    allowEmail?: boolean;
  }
): Promise<MarketplaceProduct> {
  const mod = checkProhibitedContent([
    { label: 'title', text: data.title },
    { label: 'category', text: data.category },
    { label: 'description', text: data.description },
    { label: 'sellerName', text: data.sellerName },
  ]);
  if (!mod.allowed) {
    throw new Error(mod.reason || 'This item cannot be listed under Restriction Mode.');
  }

  const id = makeSlugId('prod');
  const cleanPhotos = data.photos
    .filter((p) => typeof p === 'string' && p.length > 0)
    .slice(0, 4)
    .map((p) => p.slice(0, 145000));

  const docData = {
    id,
    sellerUid,
    sellerName: (data.sellerName.trim() || 'Postmasburg Resident').slice(0, 80),
    sellerPhone: data.sellerPhone.trim().slice(0, 30),
    ...(data.sellerEmail ? { sellerEmail: data.sellerEmail.trim().slice(0, 160) } : {}),
    title: data.title.trim().slice(0, 120),
    priceZar: Math.max(0, Math.min(10000000, Math.round(Number(data.priceZar) || 0))),
    category: (data.category.trim() || 'Other').slice(0, 60),
    condition: data.condition,
    area: (data.area.trim() || 'Postmasburg').slice(0, 80),
    description: data.description.trim().slice(0, 1000),
    photos: cleanPhotos,
    status: 'available' as const,
    ...(data.contactStartTime ? { contactStartTime: data.contactStartTime.slice(0, 10) } : {}),
    ...(data.contactEndTime ? { contactEndTime: data.contactEndTime.slice(0, 10) } : {}),
    allowInAppChat: data.allowInAppChat !== false,
    allowCall: data.allowCall !== false,
    allowWhatsApp: data.allowWhatsApp !== false,
    allowEmail: data.allowEmail !== false,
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

export async function updateProductStatusInCloud(
  productId: string,
  status: 'available' | 'sold'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function deleteProductInCloud(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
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
  gateway: 'payfast' | 'yoco' | 'demo' | 'manual';
  amountZar: number;
  status: 'completed' | 'pending' | 'failed';
  checkoutId?: string;
}): Promise<PaymentRecord> {
  const id = makeSlugId('pay');
  const docData = {
    id,
    providerId: sanitizeIdPart(payload.providerId, 128),
    businessName: (payload.businessName.trim() || 'Local Business').slice(0, 100),
    providerOwnerUid: sanitizeIdPart(payload.providerOwnerUid, 128),
    gateway: payload.gateway,
    amountZar: Math.max(0, Math.min(10000, Math.round(payload.amountZar))),
    status: payload.status,
    ...(payload.checkoutId ? { checkoutId: payload.checkoutId.slice(0, 128) } : {}),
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
