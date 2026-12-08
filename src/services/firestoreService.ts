import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_MARKETPLACE_STATE } from '../data/seedData';
import type {
  CustomerAccount,
  MarketplaceProduct,
  OpenTownRequest,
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
  };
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
    title: String(raw.title || ''),
    priceZar: Math.max(0, Math.round(Number(raw.priceZar) || 0)),
    category: String(raw.category || 'Other'),
    condition: cond,
    area: String(raw.area || 'Postmasburg'),
    description: String(raw.description || ''),
    photos: Array.isArray(raw.photos) ? (raw.photos as string[]) : [],
    status: raw.status === 'sold' ? 'sold' : 'available',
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
      const payload: Record<string, unknown> = {
        id: p.id,
        ownerUid: p.ownerUid,
        businessName: p.businessName,
        ownerName: p.ownerName,
        category: p.category,
        description: p.description,
        services: p.services.slice(0, 20),
        serviceArea: p.serviceArea,
        workingHours: p.workingHours,
        phone: p.phone,
        phoneVerified: p.phoneVerified,
        email: p.email,
        profilePhoto: p.profilePhoto,
        ...(p.coverPhoto ? { coverPhoto: p.coverPhoto } : {}),
        workPhotos: p.workPhotos.slice(0, 10),
        yearsExperience: p.yearsExperience,
        qualifications: p.qualifications,
        approvalStatus: p.approvalStatus,
        subscriptionStatus: p.subscriptionStatus,
        subscriptionEndsAt: p.subscriptionEndsAt,
        profileViews: p.profileViews,
        requestsReceived: p.requestsReceived,
        joinedAt: p.joinedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.rejectionReason) {
        payload.rejectionReason = p.rejectionReason;
      }
      batch1.set(doc(db, 'providers', p.id), payload);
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
      monthlyPriceZar: 149,
    };
  }

  // Categories
  const categoryDocs: Array<{ id: string; name: string }> = [];
  try {
    const catSnap = await getDocs(query(collection(db, 'categories'), limit(50)));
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

  return {
    seeded: true,
    categories: categoryDocs.map((c) => c.name),
    categoryDocs,
    providers: Array.from(providerMap.values()),
    reviews,
    requests: Array.from(requestMap.values()),
    reports,
    openTownRequests: Array.from(townReqMap.values()),
    products:
      products.length > 0
        ? products.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : INITIAL_MARKETPLACE_STATE.products,
    monthlyPriceZar: settingInfo.monthlyPriceZar,
  };
}

export async function createProviderInCloud(
  ownerUid: string,
  data: Partial<ProviderProfile>
): Promise<ProviderProfile> {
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
    services: (data.services || []).slice(0, 20),
    serviceArea: (data.serviceArea || '').trim().slice(0, 160),
    workingHours: (data.workingHours || '').trim().slice(0, 160),
    phone: (data.phone || '').trim().slice(0, 30),
    phoneVerified: Boolean(data.phoneVerified),
    email: (data.email || '').trim().slice(0, 160),
    profilePhoto: (data.profilePhoto || 'avatar:84:#1B5E3F').slice(0, 145000),
    ...(data.coverPhoto ? { coverPhoto: data.coverPhoto.slice(0, 145000) } : {}),
    workPhotos: (data.workPhotos || []).slice(0, 10),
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
  const clean: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.businessName !== undefined) clean.businessName = updates.businessName.slice(0, 100);
  if (updates.ownerName !== undefined) clean.ownerName = updates.ownerName.slice(0, 80);
  if (updates.category !== undefined) clean.category = updates.category.slice(0, 60);
  if (updates.description !== undefined) clean.description = updates.description.slice(0, 1000);
  if (updates.services !== undefined) clean.services = updates.services.slice(0, 20);
  if (updates.serviceArea !== undefined) clean.serviceArea = updates.serviceArea.slice(0, 160);
  if (updates.workingHours !== undefined) clean.workingHours = updates.workingHours.slice(0, 160);
  if (updates.phone !== undefined) clean.phone = updates.phone.slice(0, 30);
  if (updates.phoneVerified !== undefined) clean.phoneVerified = Boolean(updates.phoneVerified);
  if (updates.email !== undefined) clean.email = updates.email.slice(0, 160);
  if (updates.profilePhoto !== undefined) clean.profilePhoto = updates.profilePhoto.slice(0, 145000);
  if (updates.coverPhoto !== undefined) clean.coverPhoto = updates.coverPhoto.slice(0, 145000);
  if (updates.workPhotos !== undefined) clean.workPhotos = updates.workPhotos.slice(0, 10);
  if (updates.yearsExperience !== undefined) {
    clean.yearsExperience = Math.max(0, Math.min(80, Math.round(updates.yearsExperience)));
  }
  if (updates.qualifications !== undefined) clean.qualifications = updates.qualifications.slice(0, 240);
  if (updates.subscriptionStatus !== undefined) clean.subscriptionStatus = updates.subscriptionStatus;
  if (updates.subscriptionEndsAt !== undefined) clean.subscriptionEndsAt = updates.subscriptionEndsAt;

  try {
    await updateDoc(doc(db, 'providers', providerId), clean);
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
  try {
    const payload: Record<string, unknown> = {
      approvalStatus,
      updatedAt: serverTimestamp(),
    };
    if (approvalStatus === 'rejected' && rejectionReason) {
      payload.rejectionReason = rejectionReason.slice(0, 300);
    }
    await updateDoc(doc(db, 'providers', providerId), payload);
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
    title: string;
    priceZar: number;
    category: string;
    condition: ProductCondition;
    area: string;
    description: string;
    photos: string[];
  }
): Promise<MarketplaceProduct> {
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
    title: data.title.trim().slice(0, 120),
    priceZar: Math.max(0, Math.min(10000000, Math.round(Number(data.priceZar) || 0))),
    category: (data.category.trim() || 'Other').slice(0, 60),
    condition: data.condition,
    area: (data.area.trim() || 'Postmasburg').slice(0, 80),
    description: data.description.trim().slice(0, 1000),
    photos: cleanPhotos,
    status: 'available' as const,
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

