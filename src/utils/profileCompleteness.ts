import { ProviderProfile, Review } from '../types';

export interface CompletenessCheckItem {
  key: string;
  label: string;
  done: boolean;
}

export interface CompletenessResult {
  percent: number;
  isComplete: boolean;
  items: CompletenessCheckItem[];
  missingLabels: string[];
}

export function evaluateProfileCompleteness(provider: ProviderProfile): CompletenessResult {
  const items: CompletenessCheckItem[] = [
    {
      key: 'businessName',
      label: 'Business or personal name',
      done: provider.businessName.trim().length >= 2,
    },
    {
      key: 'category',
      label: 'Service category',
      done: provider.category.trim().length > 0,
    },
    {
      key: 'description',
      label: 'Short description',
      done: provider.description.trim().length >= 20,
    },
    {
      key: 'services',
      label: 'Services offered with prices',
      done:
        provider.services.length >= 1 &&
        provider.services.every((s) => s.name.trim().length > 0 && s.priceRange.trim().length > 0),
    },
    {
      key: 'serviceArea',
      label: 'Service area in & around Postmasburg',
      done: provider.serviceArea.trim().length >= 3,
    },
    {
      key: 'workingHours',
      label: 'Working hours',
      done: provider.workingHours.trim().length >= 3,
    },
    {
      key: 'phone',
      label: 'Verified phone number',
      done: provider.phone.trim().length >= 7 && provider.phoneVerified,
    },
    {
      key: 'email',
      label: 'Email address',
      done: provider.email.trim().includes('@'),
    },
    {
      key: 'profilePhoto',
      label: 'Profile photo or business logo',
      done: provider.profilePhoto.trim().length > 0,
    },
    {
      key: 'workPhotos',
      label: 'At least 3 photos of past work',
      done: provider.workPhotos.length >= 3,
    },
    {
      key: 'experienceAndQualifications',
      label: 'Years of experience & qualifications',
      done: provider.yearsExperience >= 0 && provider.qualifications.trim().length >= 3,
    },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const percent = Math.round((completedCount / items.length) * 100);
  const missingLabels = items.filter((item) => !item.done).map((item) => item.label);

  return {
    percent,
    isComplete: completedCount === items.length,
    items,
    missingLabels,
  };
}

export function isProviderLive(provider: ProviderProfile): boolean {
  const { isComplete } = evaluateProfileCompleteness(provider);
  return (
    isComplete &&
    provider.phoneVerified &&
    provider.approvalStatus === 'approved' &&
    provider.subscriptionStatus === 'active'
  );
}

export function getProviderRatingStats(
  providerId: string,
  reviews: Review[]
): { avgRating: number; reviewCount: number } {
  const visibleReviews = reviews.filter(
    (r) => r.providerId === providerId && !r.hiddenByAdmin
  );
  if (visibleReviews.length === 0) {
    return { avgRating: 0, reviewCount: 0 };
  }
  const total = visibleReviews.reduce((sum, r) => sum + r.rating, 0);
  return {
    avgRating: Number((total / visibleReviews.length).toFixed(1)),
    reviewCount: visibleReviews.length,
  };
}

export function extractPricesFromRange(priceRange: string): number[] {
  if (!priceRange) return [];
  const randMatches = Array.from(priceRange.matchAll(/R\s*([\d,]+)/gi));
  const rawNums =
    randMatches.length > 0
      ? randMatches.map((m) => m[1])
      : Array.from(priceRange.matchAll(/\b(\d[\d,]*)\b/g)).map((m) => m[1]);

  return rawNums
    .map((n) => Number(n.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

export function getProviderMinPrice(provider: ProviderProfile): number | null {
  const prices: number[] = [];
  for (const service of provider.services) {
    if (typeof service.unitPriceZar === 'number' && service.unitPriceZar > 0) {
      prices.push(service.unitPriceZar);
    }
    prices.push(...extractPricesFromRange(service.priceRange));
  }
  if (prices.length === 0) return null;
  return Math.min(...prices);
}

