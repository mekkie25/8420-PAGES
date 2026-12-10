import { ExternalLinkItem, PublicHolidayPolicy, SpecialOccasionItem, WorkingSchedule } from '../types';
import {
  getActiveSpecialOccasionForDate,
  getDayKeyFromDate,
  getSouthAfricanPublicHolidayName,
  SPECIAL_OCCASION_REASON_LABELS,
} from './workingSchedule';

export interface ContactTargetProfile {
  displayName: string;
  phone?: string;
  whatsappPhone?: string;
  email?: string;
  websiteUrl?: string;
  customLinks?: ExternalLinkItem[];
  workingHours?: string;
  workingSchedule?: WorkingSchedule;
  specialOccasions?: SpecialOccasionItem[];
  publicHolidayPolicy?: PublicHolidayPolicy;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  contactInstructions?: string;
  contextLabel?: string;
}

export interface ScheduleEvaluation {
  hasRestrictedHours: boolean;
  isWithinHours: boolean;
  hoursLabel: string;
  unavailableReason?: string | null;
}

export interface ChannelStatus {
  availableNow: boolean;
  configured: boolean;
  reason: string | null;
  href: string | null;
}

export interface ContactChannelsEvaluation {
  schedule: ScheduleEvaluation;
  inApp: {
    available: boolean;
    reason: string | null;
  };
  call: ChannelStatus;
  whatsapp: ChannelStatus;
  email: ChannelStatus;
  website: {
    available: boolean;
    href: string | null;
  };
  links: Array<{ id: string; label: string; href: string }>;
}

function parseHHMMToMinutes(value?: string): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isMinutesInWindow(nowMinutes: number, startMinutes: number, endMinutes: number): boolean {
  if (startMinutes === endMinutes) return true;
  if (endMinutes > startMinutes) {
    return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
  }
  return nowMinutes >= startMinutes || nowMinutes <= endMinutes;
}

const DAY_INDEX: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function expandDayTokens(segmentLower: string): Set<number> | null {
  if (segmentLower.includes('every day') || segmentLower.includes('daily')) {
    return new Set([0, 1, 2, 3, 4, 5, 6]);
  }
  const days = new Set<number>();

  const rangeRegex = /\b(sun|mon|tue|wed|thu|fri|sat)\s*(?:–|-|to)\s*(sun|mon|tue|wed|thu|fri|sat)\b/g;
  let match: RegExpExecArray | null;
  let foundExplicitDay = false;
  while ((match = rangeRegex.exec(segmentLower)) !== null) {
    foundExplicitDay = true;
    const start = DAY_INDEX[match[1]];
    const end = DAY_INDEX[match[2]];
    let cur = start;
    for (let guard = 0; guard < 7; guard++) {
      days.add(cur);
      if (cur === end) break;
      cur = (cur + 1) % 7;
    }
  }

  if (segmentLower.includes('weekend')) {
    foundExplicitDay = true;
    days.add(0);
    days.add(6);
  }
  const singleRegex = /\b(sun|mon|tue|wed|thu|fri|sat)\b/g;
  while ((match = singleRegex.exec(segmentLower)) !== null) {
    foundExplicitDay = true;
    days.add(DAY_INDEX[match[1]]);
  }

  return foundExplicitDay ? days : null;
}

export function evaluateScheduleWindow(
  options: {
    contactStartTime?: string;
    contactEndTime?: string;
    workingHours?: string;
    workingSchedule?: WorkingSchedule;
    specialOccasions?: SpecialOccasionItem[];
    publicHolidayPolicy?: PublicHolidayPolicy;
  },
  now: Date = new Date()
): ScheduleEvaluation {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // 1. Check Special Occasion / Unavailable Date today first
  const activeOccasion = getActiveSpecialOccasionForDate(options.specialOccasions, now);
  if (activeOccasion) {
    const occasionTypeLabel =
      SPECIAL_OCCASION_REASON_LABELS[activeOccasion.reasonType] || 'Special Occasion';
    const titlePart = activeOccasion.title?.trim() || occasionTypeLabel;
    if (activeOccasion.status === 'closed') {
      return {
        hasRestrictedHours: true,
        isWithinHours: false,
        hoursLabel: `Closed today (${titlePart})`,
        unavailableReason: `Unavailable today (${titlePart}${
          activeOccasion.note ? `: ${activeOccasion.note}` : ''
        }). Please use In-App Chat or check back after ${activeOccasion.endDate || activeOccasion.startDate}.`,
      };
    }
    const occOpen = parseHHMMToMinutes(activeOccasion.openTime);
    const occClose = parseHHMMToMinutes(activeOccasion.closeTime);
    if (occOpen !== null && occClose !== null) {
      const occLabel = `${activeOccasion.openTime} – ${activeOccasion.closeTime} (${titlePart})`;
      const openNow = isMinutesInWindow(nowMinutes, occOpen, occClose);
      return {
        hasRestrictedHours: true,
        isWithinHours: openNow,
        hoursLabel: occLabel,
        unavailableReason: openNow
          ? null
          : `Special hours today (${titlePart}): ${activeOccasion.openTime} – ${activeOccasion.closeTime}.`,
      };
    }
  }

  // 2. Check South African Public Holiday Policy if today is a public holiday
  const holidayName = getSouthAfricanPublicHolidayName(now);
  if (holidayName && options.publicHolidayPolicy?.enabled) {
    const policy = options.publicHolidayPolicy;
    if (policy.mode === 'closed') {
      return {
        hasRestrictedHours: true,
        isWithinHours: false,
        hoursLabel: `Closed today (${holidayName})`,
        unavailableReason: `Closed today for ${holidayName} (Public Holiday)${
          policy.note ? `: ${policy.note}` : '.'
        }`,
      };
    }
    if (policy.mode === 'by_appointment') {
      return {
        hasRestrictedHours: true,
        isWithinHours: true,
        hoursLabel: `${holidayName}: By appointment / emergency`,
      };
    }
    if (policy.mode === 'reduced_hours') {
      const holStart = parseHHMMToMinutes(policy.openTime || '09:00');
      const holEnd = parseHHMMToMinutes(policy.closeTime || '13:00');
      if (holStart !== null && holEnd !== null) {
        const label = `${policy.openTime || '09:00'} – ${policy.closeTime || '13:00'} (${holidayName})`;
        const openNow = isMinutesInWindow(nowMinutes, holStart, holEnd);
        return {
          hasRestrictedHours: true,
          isWithinHours: openNow,
          hoursLabel: label,
          unavailableReason: openNow
            ? null
            : `Public holiday hours today (${holidayName}) are ${policy.openTime || '09:00'} – ${policy.closeTime || '13:00'}.`,
        };
      }
    }
  }

  // 3. Explicit Call & WhatsApp time window takes precedence for phone contact if set
  const startExplicit = parseHHMMToMinutes(options.contactStartTime);
  const endExplicit = parseHHMMToMinutes(options.contactEndTime);

  if (options.workingSchedule) {
    const todayKey = getDayKeyFromDate(now);
    const todayRule = options.workingSchedule[todayKey];
    if (todayRule?.closed) {
      return {
        hasRestrictedHours: true,
        isWithinHours: false,
        hoursLabel: options.workingHours || 'Closed today',
        unavailableReason: `Closed today. Standard hours: ${options.workingHours || 'see profile'}.`,
      };
    }
  }

  if (startExplicit !== null && endExplicit !== null) {
    const label = `${options.contactStartTime!.trim()} – ${options.contactEndTime!.trim()}`;
    return {
      hasRestrictedHours: true,
      isWithinHours: isMinutesInWindow(nowMinutes, startExplicit, endExplicit),
      hoursLabel: label,
    };
  }

  if (options.workingSchedule) {
    const todayKey = getDayKeyFromDate(now);
    const todayRule = options.workingSchedule[todayKey];
    if (todayRule && !todayRule.closed) {
      const startMin = parseHHMMToMinutes(todayRule.openTime);
      const endMin = parseHHMMToMinutes(todayRule.closeTime);
      if (startMin !== null && endMin !== null) {
        const label = `${todayRule.openTime} – ${todayRule.closeTime}`;
        return {
          hasRestrictedHours: true,
          isWithinHours: isMinutesInWindow(nowMinutes, startMin, endMin),
          hoursLabel: label,
        };
      }
    }
  }

  // 4. Legacy workingHours text fallback
  const rawHours = (options.workingHours || '').trim();
  if (!rawHours) {
    return {
      hasRestrictedHours: false,
      isWithinHours: true,
      hoursLabel: 'Anytime',
    };
  }

  const lower = rawHours.toLowerCase();
  if (lower.includes('24/7') || lower.includes('anytime') || lower.includes('24 hours')) {
    return {
      hasRestrictedHours: false,
      isWithinHours: true,
      hoursLabel: 'Anytime (24/7)',
    };
  }

  const segments = rawHours.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  const today = now.getDay();
  let matchedAnyTimePattern = false;
  let todayMatchedDay = false;
  let todayIsOpen = false;
  let todayTimeLabel = '';

  for (const seg of segments) {
    const timeMatch = seg.match(/([01]?\d|2[0-3]):([0-5]\d)\s*[–\-]+\s*([01]?\d|2[0-3]):([0-5]\d)/);
    if (!timeMatch) continue;
    matchedAnyTimePattern = true;
    const startStr = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
    const endStr = `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}`;
    const startMin = Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
    const endMin = Number(timeMatch[3]) * 60 + Number(timeMatch[4]);
    const allowedDays = expandDayTokens(seg.toLowerCase());

    if (!allowedDays || allowedDays.has(today)) {
      todayMatchedDay = true;
      todayTimeLabel = `${startStr} – ${endStr}`;
      if (isMinutesInWindow(nowMinutes, startMin, endMin)) {
        todayIsOpen = true;
      }
    }
  }

  if (!matchedAnyTimePattern) {
    return {
      hasRestrictedHours: false,
      isWithinHours: true,
      hoursLabel: rawHours,
    };
  }

  if (!todayMatchedDay) {
    return {
      hasRestrictedHours: true,
      isWithinHours: false,
      hoursLabel: rawHours,
    };
  }

  return {
    hasRestrictedHours: true,
    isWithinHours: todayIsOpen,
    hoursLabel: todayTimeLabel || rawHours,
  };
}

export function sanitizeExternalWebsiteUrl(rawUrl?: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizePhoneForTel(phone?: string): string {
  return (phone || '').replace(/[^+\d]/g, '');
}

export function getWhatsAppHref(phone?: string, message?: string): string {
  const waDigitsOnly = (phone || '').replace(/\D/g, '');
  if (waDigitsOnly.length < 9) return '';
  const intl = waDigitsOnly.startsWith('0') ? `27${waDigitsOnly.slice(1)}` : waDigitsOnly;
  return message
    ? `https://wa.me/${intl}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${intl}`;
}

export function evaluateContactChannels(
  target: ContactTargetProfile,
  now: Date = new Date()
): ContactChannelsEvaluation {
  const schedule = evaluateScheduleWindow(
    {
      contactStartTime: target.contactStartTime,
      contactEndTime: target.contactEndTime,
      workingHours: target.workingHours,
      workingSchedule: target.workingSchedule,
      specialOccasions: target.specialOccasions,
      publicHolidayPolicy: target.publicHolidayPolicy,
    },
    now
  );

  const inAppAllowed = target.allowInAppChat !== false;
  const inApp = {
    available: inAppAllowed,
    reason: inAppAllowed ? null : 'Messaging not available.',
  };

  const telDigits = (target.phone || '').replace(/[^+\d]/g, '');
  const callAllowed = target.allowCall !== false && telDigits.length >= 7;
  let call: ChannelStatus;
  if (!callAllowed) {
    call = {
      availableNow: false,
      configured: false,
      reason: 'User is not available.',
      href: null,
    };
  } else if (schedule.hasRestrictedHours && !schedule.isWithinHours) {
    call = {
      availableNow: false,
      configured: true,
      reason:
        schedule.unavailableReason ||
        `User is unavailable at this moment. Available hours are ${schedule.hoursLabel}.`,
      href: null,
    };
  } else {
    call = {
      availableNow: true,
      configured: true,
      reason: null,
      href: `tel:${telDigits}`,
    };
  }

  const waSource = (target.whatsappPhone || target.phone || '').trim();
  const waDigitsOnly = waSource.replace(/\D/g, '');
  const waAllowed = target.allowWhatsApp !== false && waDigitsOnly.length >= 9;
  let whatsapp: ChannelStatus;
  if (!waAllowed) {
    whatsapp = {
      availableNow: false,
      configured: false,
      reason: "User's WhatsApp is not available.",
      href: null,
    };
  } else if (schedule.hasRestrictedHours && !schedule.isWithinHours) {
    whatsapp = {
      availableNow: false,
      configured: true,
      reason:
        schedule.unavailableReason ||
        `User is unavailable at this moment. Available hours are ${schedule.hoursLabel}.`,
      href: null,
    };
  } else {
    const intl = waDigitsOnly.startsWith('0') ? `27${waDigitsOnly.slice(1)}` : waDigitsOnly;
    const text = target.contextLabel
      ? encodeURIComponent(
          `Hi ${target.displayName}, I found "${target.contextLabel}" on 8420 Pages Postmasburg.`
        )
      : encodeURIComponent(`Hi ${target.displayName}, I found you on 8420 Pages Postmasburg.`);
    whatsapp = {
      availableNow: true,
      configured: true,
      reason: null,
      href: `https://wa.me/${intl}?text=${text}`,
    };
  }

  const cleanEmail = (target.email || '').trim();
  const emailAllowed =
    target.allowEmail !== false && cleanEmail.includes('@') && cleanEmail.includes('.');
  const email: ChannelStatus = emailAllowed
    ? {
        availableNow: true,
        configured: true,
        reason: null,
        href: `mailto:${cleanEmail}?subject=${encodeURIComponent(
          target.contextLabel
            ? `Enquiry via 8420 Pages: ${target.contextLabel}`
            : 'Enquiry via 8420 Pages Postmasburg'
        )}`,
      }
    : {
        availableNow: false,
        configured: false,
        reason: 'User is not available.',
        href: null,
      };

  const resolvedLinks: Array<{ id: string; label: string; href: string }> = [];
  const seenHref = new Set<string>();

  if (Array.isArray(target.customLinks)) {
    for (let i = 0; i < target.customLinks.length; i++) {
      const item = target.customLinks[i];
      const href = sanitizeExternalWebsiteUrl(item?.url);
      if (href && !seenHref.has(href)) {
        seenHref.add(href);
        resolvedLinks.push({
          id: item.id || `link-${i + 1}`,
          label: (item.label || '').trim() || (i === 0 ? 'Website' : `Link ${i + 1}`),
          href,
        });
      }
    }
  }

  const safeWebsite = sanitizeExternalWebsiteUrl(target.websiteUrl);
  if (safeWebsite && !seenHref.has(safeWebsite)) {
    seenHref.add(safeWebsite);
    resolvedLinks.unshift({
      id: 'link-website',
      label: 'Website',
      href: safeWebsite,
    });
  }

  const primaryWebsiteHref = resolvedLinks[0]?.href || safeWebsite || null;
  const website = {
    available: Boolean(primaryWebsiteHref),
    href: primaryWebsiteHref,
  };

  return {
    schedule,
    inApp,
    call,
    whatsapp,
    email,
    website,
    links: resolvedLinks,
  };
}
