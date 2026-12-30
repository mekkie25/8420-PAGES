import { ProviderProfile } from '../types';
import { checkProhibitedContent } from './contentModeration';
import { sanitizeExternalWebsiteUrl } from './contactAvailability';
import { validateEmailAddress, validatePhoneNumber } from './contactValidation';

export interface SaveDiagnosticReport {
  summary: string;
  reasons: string[];
  canRetry: boolean;
  technicalDetails?: string;
}

export function collectProviderSaveValidationErrors(
  provider: Partial<ProviderProfile>,
  options: {
    isSignedIn: boolean;
    resolvedCategory?: string;
    requireSaId?: boolean;
    saIdValid?: boolean;
  }
): string[] {
  const reasons: string[] = [];

  if (!options.isSignedIn) {
    reasons.push(
      'You are not signed in with Google. Please sign in so your business profile can be linked to your account.'
    );
  }

  const bName = (provider.businessName || '').trim();
  if (bName.length < 2) {
    reasons.push('Business name is too short (must be at least 2 characters).');
  } else if (bName.length > 100) {
    reasons.push('Business name is too long (maximum 100 characters).');
  }

  const owner = (provider.ownerName || '').trim();
  if (owner.length < 1) {
    reasons.push('Owner full name is required.');
  } else if (owner.length > 80) {
    reasons.push('Owner name cannot exceed 80 characters.');
  }

  if (options.requireSaId && !options.saIdValid) {
    reasons.push(
      'A valid 13-digit South African ID number or CIPC registration number is required to register a new business.'
    );
  }

  const cat = (options.resolvedCategory ?? provider.category ?? '').trim();
  if (cat.length < 2) {
    reasons.push('Service category is required (at least 2 characters).');
  }

  const emailTrimmed = (provider.email || '').trim();
  if (emailTrimmed || provider.allowEmail !== false) {
    const emailCheck = validateEmailAddress(emailTrimmed, {
      required: Boolean(emailTrimmed) || provider.allowEmail !== false,
      label: 'Business email address',
    });
    if (!emailCheck.valid && emailCheck.error) {
      reasons.push(emailCheck.error);
    }
  }

  const phoneTrimmed = (provider.phone || '').trim();
  if (phoneTrimmed || provider.allowCall !== false || provider.allowWhatsApp !== false) {
    const phoneCheck = validatePhoneNumber(phoneTrimmed, {
      required: Boolean(phoneTrimmed) || provider.allowCall !== false || provider.allowWhatsApp !== false,
      label: 'Business cellphone number',
    });
    if (!phoneCheck.valid && phoneCheck.error) {
      reasons.push(phoneCheck.error);
    }
  }

  const website = (provider.websiteUrl || '').trim();
  if (website && !sanitizeExternalWebsiteUrl(website)) {
    reasons.push(
      'Website / page URL is not formatted properly (must look like https://yourbusiness.co.za).'
    );
  }

  if (Array.isArray(provider.customLinks)) {
    for (const item of provider.customLinks) {
      const rawUrl = (item?.url || '').trim();
      if (rawUrl && !sanitizeExternalWebsiteUrl(rawUrl)) {
        reasons.push(
          `Link "${(item?.label || '').trim() || rawUrl}" is not a valid URL (use https://...).`
        );
      }
    }
  }

  if ((provider.profilePhoto || '').length > 148000) {
    reasons.push(
      'Profile photo exceeds database image size limit (148 KB). Re-upload and crop it to reduce size.'
    );
  }

  if ((provider.coverPhoto || '').length > 148000) {
    reasons.push(
      'Cover banner image exceeds database image size limit (148 KB). Re-upload and crop it to reduce size.'
    );
  }

  const qualDocBytes = (provider.qualificationsList || []).reduce(
    (sum, q) => sum + (q.attachment?.dataUrl?.length || 0),
    0
  );
  // Overflow price list files (> 450 KB or > 15 items) are stored cleanly in the chunked subcollection
  const inlinePriceDocBytes = (provider.priceListAttachments || [])
    .slice(0, 15)
    .reduce((sum, a) => sum + (a.dataUrl?.length || 0), 0);
  const cappedInlinePriceBytes = Math.min(inlinePriceDocBytes, 450000);
  const photosBytes = (provider.workPhotos || []).reduce(
    (sum, p) => sum + (p.url?.length || 0),
    0
  );
  if (qualDocBytes + cappedInlinePriceBytes + photosBytes > 900000) {
    reasons.push(
      'Combined uploaded qualification documents and gallery photos are too large for a single database record. Please remove or use smaller files.'
    );
  }

  const mod = checkProhibitedContent([
    { label: 'businessName', text: bName },
    { label: 'ownerName', text: owner },
    { label: 'category', text: cat },
    { label: 'description', text: provider.description || '' },
    {
      label: 'qualifications',
      text: `${provider.qualifications || ''} ${(provider.qualificationsList || [])
        .map((q) => `${q.name} ${q.level} ${q.institution} ${q.attachment?.name || ''}`)
        .join(' ')}`,
    },
    {
      label: 'specialOccasions',
      text: (provider.specialOccasions || [])
        .map((o) => `${o.title} ${o.note || ''}`)
        .join(' '),
    },
    {
      label: 'publicHolidayPolicy',
      text: provider.publicHolidayPolicy?.note || '',
    },
    {
      label: 'typedPriceList',
      text: provider.typedPriceList || '',
    },
    {
      label: 'services',
      text: (provider.services || [])
        .map((s) => `${s.name || ''} ${s.subCategory || ''} ${s.description || ''}`)
        .join(' '),
    },
    {
      label: 'profileSections',
      text: (provider.profileSections || [])
        .map(
          (sec) =>
            `${sec.title} ${sec.content || ''} ${(sec.entries || [])
              .map((e) => `${e.heading} ${e.badge || ''} ${e.detail || ''}`)
              .join(' ')}`
        )
        .join(' '),
    },
  ]);

  if (!mod.allowed) {
    reasons.push(
      mod.reason ||
        'Prohibited items, illegal businesses, or vulgar language (English, Afrikaans, isiZulu, isiXhosa, or Setswana) cannot be saved.'
    );
  }

  return reasons;
}

export function diagnoseCloudSaveError(err: unknown): SaveDiagnosticReport {
  const rawMessage = err instanceof Error ? err.message : String(err || '');

  // If handleFirestoreError produced JSON, parse its inner context carefully
  let parsedError = rawMessage;
  let path = '';
  let emailVerified: boolean | null | undefined = undefined;
  let userId: string | null | undefined = undefined;
  let operationType = '';

  if (rawMessage.trim().startsWith('{')) {
    try {
      const info = JSON.parse(rawMessage) as {
        error?: string;
        path?: string;
        operationType?: string;
        authInfo?: { userId?: string | null; emailVerified?: boolean | null };
      };
      parsedError = info.error || rawMessage;
      path = info.path || '';
      operationType = info.operationType || '';
      emailVerified = info.authInfo?.emailVerified;
      userId = info.authInfo?.userId;
    } catch {
      // Keep rawMessage
    }
  }

  const lower = parsedError.toLowerCase();
  const reasons: string[] = [];

  if (!userId && rawMessage.trim().startsWith('{')) {
    reasons.push('Your Google session expired or was not attached to the database request. Please sign in again.');
  }

  if (emailVerified === false) {
    reasons.push(
      'Your signed-in account email is not verified. Cloud Firestore rules require a Google-verified email address.'
    );
  }

  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    reasons.push(
      'Cloud database permission check declined this save (PERMISSION_DENIED). Possible causes: (1) One or more fields exceed allowed database rules on your Firebase project, (2) Your signed-in account differs from the listing owner, or (3) Your business draft status could not be written under current rules.'
    );
  } else if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('timeout')
  ) {
    reasons.push(
      'Internet or database connection was interrupted. Your progress is safely auto-saved as a draft on this device — check your signal and click Retry.'
    );
  } else if (
    lower.includes('maximum size') ||
    lower.includes('exceeds') ||
    lower.includes('too large') ||
    lower.includes('1048576')
  ) {
    reasons.push(
      'Total data size (especially uploaded images) exceeds the 1 MB database document limit. Try removing or re-cropping large work gallery photos.'
    );
  } else if (lower.includes('invalid-argument') || lower.includes('invalid')) {
    reasons.push(`Invalid field format rejected by the server: ${parsedError}`);
  } else if (parsedError) {
    reasons.push(parsedError);
  } else {
    reasons.push('An unexpected error interrupted saving to the database.');
  }

  return {
    summary: reasons[0],
    reasons,
    canRetry: true,
    technicalDetails: [
      operationType ? `Operation: ${operationType}` : '',
      path ? `Path: ${path}` : '',
      parsedError ? `Details: ${parsedError}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
  };
}

export function buildSupportMailtoHref(
  businessName: string,
  diagnostic: SaveDiagnosticReport
): string {
  const subject = `8420 Pages Support: Issue saving "${businessName || 'Business Profile'}"`;
  const body = [
    'Hello 8420 Pages Support,',
    '',
    'I encountered an error while trying to save or submit my business profile:',
    ...diagnostic.reasons.map((r, i) => `${i + 1}. ${r}`),
    '',
    diagnostic.technicalDetails ? `Technical info: ${diagnostic.technicalDetails}` : '',
    '',
    'Please assist.',
  ]
    .filter(Boolean)
    .join('\n');

  return `mailto:mypostcodepages@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
