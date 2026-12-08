export interface ContactTargetProfile {
  displayName: string;
  phone?: string;
  email?: string;
  websiteUrl?: string;
  workingHours?: string;
  contactStartTime?: string;
  contactEndTime?: string;
  allowInAppChat?: boolean;
  allowCall?: boolean;
  allowWhatsApp?: boolean;
  allowEmail?: boolean;
  contextLabel?: string;
}

export interface ScheduleEvaluation {
  hasRestrictedHours: boolean;
  isWithinHours: boolean;
  hoursLabel: string;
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
  // Overnight window (e.g. 18:00 - 06:00)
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

  // Match ranges like "mon–fri", "mon-sat", "tue to sat"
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

  // Also match standalone day names like "Sat & Sun" or "Weekend"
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
  },
  now: Date = new Date()
): ScheduleEvaluation {
  const startExplicit = parseHHMMToMinutes(options.contactStartTime);
  const endExplicit = parseHHMMToMinutes(options.contactEndTime);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (startExplicit !== null && endExplicit !== null) {
    const label = `${options.contactStartTime!.trim()} – ${options.contactEndTime!.trim()}`;
    return {
      hasRestrictedHours: true,
      isWithinHours: isMinutesInWindow(nowMinutes, startExplicit, endExplicit),
      hoursLabel: label,
    };
  }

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

export function evaluateContactChannels(
  target: ContactTargetProfile,
  now: Date = new Date()
): ContactChannelsEvaluation {
  const schedule = evaluateScheduleWindow(
    {
      contactStartTime: target.contactStartTime,
      contactEndTime: target.contactEndTime,
      workingHours: target.workingHours,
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
      reason: `User is unavailable at this moment. Available hours are ${schedule.hoursLabel}.`,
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

  const waDigitsOnly = (target.phone || '').replace(/\D/g, '');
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
      reason: `User is unavailable at this moment. Available hours are ${schedule.hoursLabel}.`,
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

  const safeWebsite = sanitizeExternalWebsiteUrl(target.websiteUrl);
  const website = {
    available: Boolean(safeWebsite),
    href: safeWebsite,
  };

  return {
    schedule,
    inApp,
    call,
    whatsapp,
    email,
    website,
  };
}
