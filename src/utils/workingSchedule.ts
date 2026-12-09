import {
  DayKey,
  DayScheduleEntry,
  PublicHolidayPolicy,
  SpecialOccasionItem,
  SpecialOccasionReason,
  WorkingSchedule,
} from '../types';

export const DAY_ORDER: Array<{ key: DayKey; shortLabel: string; label: string; dayIndex: number }> = [
  { key: 'mon', shortLabel: 'Mon', label: 'Monday', dayIndex: 1 },
  { key: 'tue', shortLabel: 'Tue', label: 'Tuesday', dayIndex: 2 },
  { key: 'wed', shortLabel: 'Wed', label: 'Wednesday', dayIndex: 3 },
  { key: 'thu', shortLabel: 'Thu', label: 'Thursday', dayIndex: 4 },
  { key: 'fri', shortLabel: 'Fri', label: 'Friday', dayIndex: 5 },
  { key: 'sat', shortLabel: 'Sat', label: 'Saturday', dayIndex: 6 },
  { key: 'sun', shortLabel: 'Sun', label: 'Sunday', dayIndex: 0 },
];

export const SCHEDULE_TIME_OPTIONS: string[] = (() => {
  const opts: string[] = [];
  for (let h = 5; h <= 23; h++) {
    opts.push(`${String(h).padStart(2, '0')}:00`);
    opts.push(`${String(h).padStart(2, '0')}:30`);
  }
  opts.push('23:59');
  return opts;
})();

export const DEFAULT_WORKING_SCHEDULE: WorkingSchedule = {
  mon: { closed: false, openTime: '08:00', closeTime: '17:00' },
  tue: { closed: false, openTime: '08:00', closeTime: '17:00' },
  wed: { closed: false, openTime: '08:00', closeTime: '17:00' },
  thu: { closed: false, openTime: '08:00', closeTime: '17:00' },
  fri: { closed: false, openTime: '08:00', closeTime: '17:00' },
  sat: { closed: false, openTime: '08:00', closeTime: '13:00' },
  sun: { closed: true, openTime: '09:00', closeTime: '13:00' },
};

export const WORKING_HOUR_PRESETS: Array<{
  id: string;
  label: string;
  schedule: WorkingSchedule;
}> = [
  {
    id: 'mon_fri_8_5',
    label: 'Mon–Fri 08:00–17:00 (Weekends closed)',
    schedule: {
      mon: { closed: false, openTime: '08:00', closeTime: '17:00' },
      tue: { closed: false, openTime: '08:00', closeTime: '17:00' },
      wed: { closed: false, openTime: '08:00', closeTime: '17:00' },
      thu: { closed: false, openTime: '08:00', closeTime: '17:00' },
      fri: { closed: false, openTime: '08:00', closeTime: '17:00' },
      sat: { closed: true, openTime: '08:00', closeTime: '13:00' },
      sun: { closed: true, openTime: '09:00', closeTime: '13:00' },
    },
  },
  {
    id: 'mon_fri_plus_sat_half',
    label: 'Mon–Fri 08:00–17:00, Sat 08:00–13:00',
    schedule: DEFAULT_WORKING_SCHEDULE,
  },
  {
    id: 'mon_sat_full',
    label: 'Mon–Sat 08:00–17:00',
    schedule: {
      mon: { closed: false, openTime: '08:00', closeTime: '17:00' },
      tue: { closed: false, openTime: '08:00', closeTime: '17:00' },
      wed: { closed: false, openTime: '08:00', closeTime: '17:00' },
      thu: { closed: false, openTime: '08:00', closeTime: '17:00' },
      fri: { closed: false, openTime: '08:00', closeTime: '17:00' },
      sat: { closed: false, openTime: '08:00', closeTime: '17:00' },
      sun: { closed: true, openTime: '09:00', closeTime: '13:00' },
    },
  },
  {
    id: 'all_7_days',
    label: 'Every day (Mon–Sun) 08:00–18:00',
    schedule: {
      mon: { closed: false, openTime: '08:00', closeTime: '18:00' },
      tue: { closed: false, openTime: '08:00', closeTime: '18:00' },
      wed: { closed: false, openTime: '08:00', closeTime: '18:00' },
      thu: { closed: false, openTime: '08:00', closeTime: '18:00' },
      fri: { closed: false, openTime: '08:00', closeTime: '18:00' },
      sat: { closed: false, openTime: '08:00', closeTime: '18:00' },
      sun: { closed: false, openTime: '08:00', closeTime: '18:00' },
    },
  },
  {
    id: 'always_24_7',
    label: '24/7 Emergency Callouts',
    schedule: {
      mon: { closed: false, openTime: '05:00', closeTime: '23:59' },
      tue: { closed: false, openTime: '05:00', closeTime: '23:59' },
      wed: { closed: false, openTime: '05:00', closeTime: '23:59' },
      thu: { closed: false, openTime: '05:00', closeTime: '23:59' },
      fri: { closed: false, openTime: '05:00', closeTime: '23:59' },
      sat: { closed: false, openTime: '05:00', closeTime: '23:59' },
      sun: { closed: false, openTime: '05:00', closeTime: '23:59' },
    },
  },
];

export const SPECIAL_OCCASION_REASON_LABELS: Record<SpecialOccasionReason, string> = {
  illness: 'Sick / Medical Day',
  important_function: 'Important Function / Family Event',
  holiday_leave: 'Personal Leave / Out of Town',
  special_hours: 'Special Event / Adjusted Hours',
  other: 'Special Notice / Occasion',
};

export function normalizeDayEntry(entry?: Partial<DayScheduleEntry>): DayScheduleEntry {
  return {
    closed: Boolean(entry?.closed),
    openTime: typeof entry?.openTime === 'string' && entry.openTime ? entry.openTime.slice(0, 5) : '08:00',
    closeTime: typeof entry?.closeTime === 'string' && entry.closeTime ? entry.closeTime.slice(0, 5) : '17:00',
  };
}

export function normalizeWorkingSchedule(raw?: Partial<WorkingSchedule>): WorkingSchedule {
  return {
    mon: normalizeDayEntry(raw?.mon ?? DEFAULT_WORKING_SCHEDULE.mon),
    tue: normalizeDayEntry(raw?.tue ?? DEFAULT_WORKING_SCHEDULE.tue),
    wed: normalizeDayEntry(raw?.wed ?? DEFAULT_WORKING_SCHEDULE.wed),
    thu: normalizeDayEntry(raw?.thu ?? DEFAULT_WORKING_SCHEDULE.thu),
    fri: normalizeDayEntry(raw?.fri ?? DEFAULT_WORKING_SCHEDULE.fri),
    sat: normalizeDayEntry(raw?.sat ?? DEFAULT_WORKING_SCHEDULE.sat),
    sun: normalizeDayEntry(raw?.sun ?? DEFAULT_WORKING_SCHEDULE.sun),
  };
}

export function formatWorkingScheduleSummary(schedule: WorkingSchedule): string {
  const norm = normalizeWorkingSchedule(schedule);

  // Check if all 7 days are full-day
  const allFull = DAY_ORDER.every(
    (d) => !norm[d.key].closed && norm[d.key].openTime <= '05:00' && norm[d.key].closeTime >= '23:59'
  );
  if (allFull) return 'Open 24/7 (Every day)';

  const openCount = DAY_ORDER.filter((d) => !norm[d.key].closed).length;
  if (openCount === 0) return 'Closed all week (By appointment only)';

  // Group contiguous days with identical closed/open/close
  const groups: Array<{ startShort: string; endShort: string; entry: DayScheduleEntry }> = [];
  for (const d of DAY_ORDER) {
    const entry = norm[d.key];
    const last = groups[groups.length - 1];
    if (
      last &&
      last.entry.closed === entry.closed &&
      (entry.closed ||
        (last.entry.openTime === entry.openTime && last.entry.closeTime === entry.closeTime))
    ) {
      last.endShort = d.shortLabel;
    } else {
      groups.push({ startShort: d.shortLabel, endShort: d.shortLabel, entry });
    }
  }

  const openGroups = groups.filter((g) => !g.entry.closed);
  const parts = openGroups.map((g) => {
    const dayRange =
      g.startShort === g.endShort ? g.startShort : `${g.startShort}–${g.endShort}`;
    return `${dayRange} ${g.entry.openTime}–${g.entry.closeTime}`;
  });

  if (openGroups.length === 1 && groups.length === 1) {
    return `Daily ${openGroups[0].entry.openTime}–${openGroups[0].entry.closeTime}`;
  }

  return parts.join(', ').slice(0, 160);
}

export function parseWorkingScheduleFromText(raw?: string): WorkingSchedule {
  const text = (raw || '').toLowerCase();
  if (!text) return normalizeWorkingSchedule(DEFAULT_WORKING_SCHEDULE);

  if (text.includes('24/7') || text.includes('24 hours')) {
    return normalizeWorkingSchedule(WORKING_HOUR_PRESETS[4].schedule);
  }
  if ((text.includes('mon–sun') || text.includes('mon-sun') || text.includes('every day') || text.includes('daily')) && !text.includes('closed')) {
    return normalizeWorkingSchedule(WORKING_HOUR_PRESETS[3].schedule);
  }

  const result = normalizeWorkingSchedule(DEFAULT_WORKING_SCHEDULE);
  if (!text.includes('sat')) {
    result.sat.closed = true;
  }
  if (text.includes('sun')) {
    result.sun.closed = text.includes('sun closed');
  }

  const firstRange = text.match(/([01]?\d|2[0-3]):([0-5]\d)\s*[–\-]+\s*([01]?\d|2[0-3]):([0-5]\d)/);
  if (firstRange) {
    const open = `${firstRange[1].padStart(2, '0')}:${firstRange[2]}`;
    const close = `${firstRange[3].padStart(2, '0')}:${firstRange[4]}`;
    (['mon', 'tue', 'wed', 'thu', 'fri'] as DayKey[]).forEach((k) => {
      result[k].openTime = open;
      result[k].closeTime = close;
      result[k].closed = false;
    });
  }

  return result;
}

export function getLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getActiveSpecialOccasionForDate(
  occasions?: SpecialOccasionItem[],
  now: Date = new Date()
): SpecialOccasionItem | null {
  if (!Array.isArray(occasions) || occasions.length === 0) return null;
  const todayIso = getLocalIsoDate(now);
  return (
    occasions.find((occ) => {
      if (!occ.startDate) return false;
      const start = occ.startDate.slice(0, 10);
      const end = (occ.endDate || occ.startDate).slice(0, 10);
      return todayIso >= start && todayIso <= end;
    }) || null
  );
}

export function getUpcomingSpecialOccasions(
  occasions?: SpecialOccasionItem[],
  now: Date = new Date()
): SpecialOccasionItem[] {
  if (!Array.isArray(occasions) || occasions.length === 0) return [];
  const todayIso = getLocalIsoDate(now);
  return occasions
    .filter((occ) => {
      const end = (occ.endDate || occ.startDate || '').slice(0, 10);
      return end >= todayIso;
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

const FIXED_SA_PUBLIC_HOLIDAYS: Record<string, string> = {
  '01-01': "New Year's Day",
  '03-21': 'Human Rights Day',
  '04-27': 'Freedom Day',
  '05-01': "Workers' Day",
  '06-16': 'Youth Day',
  '08-09': "National Women's Day",
  '09-24': 'Heritage Day',
  '12-16': 'Day of Reconciliation',
  '12-25': 'Christmas Day',
  '12-26': 'Day of Goodwill',
};

export function getSouthAfricanPublicHolidayName(date: Date = new Date()): string | null {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const key = `${mm}-${dd}`;
  if (FIXED_SA_PUBLIC_HOLIDAYS[key]) {
    return FIXED_SA_PUBLIC_HOLIDAYS[key];
  }
  // If fixed SA holiday fell on Sunday, the following Monday is an observed SA public holiday
  if (date.getDay() === 1) {
    const yesterday = new Date(date.getTime() - 24 * 60 * 60 * 1000);
    const yKey = `${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
      yesterday.getDate()
    ).padStart(2, '0')}`;
    if (FIXED_SA_PUBLIC_HOLIDAYS[yKey]) {
      return `${FIXED_SA_PUBLIC_HOLIDAYS[yKey]} (Observed)`;
    }
  }
  return null;
}

export function getPublicHolidayPolicyLabel(policy?: PublicHolidayPolicy): string {
  if (!policy || !policy.enabled) return '';
  switch (policy.mode) {
    case 'closed':
      return 'Closed on South African Public Holidays';
    case 'open_standard':
      return 'Open normal hours on Public Holidays';
    case 'reduced_hours':
      return `Public Holidays: ${policy.openTime || '09:00'}–${policy.closeTime || '13:00'}`;
    case 'by_appointment':
      return 'Public Holidays: By appointment / emergency callout only';
    default:
      return '';
  }
}

export function getDayKeyFromDate(date: Date = new Date()): DayKey {
  const map: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[date.getDay()] || 'mon';
}
