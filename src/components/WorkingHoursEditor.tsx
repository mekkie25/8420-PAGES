import React, { useState } from 'react';
import { CalendarOff, CalendarPlus, Copy, Sparkles, Trash2 } from 'lucide-react';
import {
  DayKey,
  PublicHolidayMode,
  PublicHolidayPolicy,
  SpecialOccasionItem,
  SpecialOccasionReason,
  WorkingSchedule,
} from '../types';
import {
  DAY_ORDER,
  DEFAULT_WORKING_SCHEDULE,
  formatWorkingScheduleSummary,
  getLocalIsoDate,
  normalizeWorkingSchedule,
  SCHEDULE_TIME_OPTIONS,
  SPECIAL_OCCASION_REASON_LABELS,
  WORKING_HOUR_PRESETS,
} from '../utils/workingSchedule';

interface WorkingHoursEditorProps {
  workingHours: string;
  workingSchedule?: WorkingSchedule;
  specialOccasions?: SpecialOccasionItem[];
  publicHolidayPolicy?: PublicHolidayPolicy;
  onChange: (patch: {
    workingHours: string;
    workingSchedule: WorkingSchedule;
    specialOccasions: SpecialOccasionItem[];
    publicHolidayPolicy: PublicHolidayPolicy;
  }) => void;
}

const REASON_DEFAULT_TITLES: Record<SpecialOccasionReason, string> = {
  illness: 'Closed due to illness',
  important_function: 'Attending an important function',
  holiday_leave: 'Out of town / on leave',
  special_hours: 'Special operating hours',
  other: 'Special notice',
};

export const WorkingHoursEditor: React.FC<WorkingHoursEditorProps> = ({
  workingSchedule,
  specialOccasions = [],
  publicHolidayPolicy,
  onChange,
}) => {
  const schedule = normalizeWorkingSchedule(workingSchedule ?? DEFAULT_WORKING_SCHEDULE);
  const holidayPolicy: PublicHolidayPolicy = publicHolidayPolicy || {
    enabled: false,
    mode: 'closed',
    openTime: '09:00',
    closeTime: '13:00',
    note: '',
  };

  // New Special Occasion form state
  const [occDate, setOccDate] = useState(getLocalIsoDate());
  const [occEndDate, setOccEndDate] = useState('');
  const [occReason, setOccReason] = useState<SpecialOccasionReason>('important_function');
  const [occTitle, setOccTitle] = useState(REASON_DEFAULT_TITLES.important_function);
  const [occStatus, setOccStatus] = useState<'closed' | 'custom_hours'>('closed');
  const [occOpenTime, setOccOpenTime] = useState('09:00');
  const [occCloseTime, setOccCloseTime] = useState('13:00');
  const [occNote, setOccNote] = useState('');
  const [occError, setOccError] = useState('');

  const emitChange = (
    nextSchedule: WorkingSchedule,
    nextOccasions: SpecialOccasionItem[],
    nextHoliday: PublicHolidayPolicy
  ) => {
    onChange({
      workingHours: formatWorkingScheduleSummary(nextSchedule),
      workingSchedule: nextSchedule,
      specialOccasions: nextOccasions,
      publicHolidayPolicy: nextHoliday,
    });
  };

  const handlePresetChange = (presetId: string) => {
    const found = WORKING_HOUR_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const cloned = normalizeWorkingSchedule(found.schedule);
    emitChange(cloned, specialOccasions, holidayPolicy);
  };

  const handleDayChange = (dayKey: DayKey, patch: Partial<WorkingSchedule[DayKey]>) => {
    const nextSchedule: WorkingSchedule = {
      ...schedule,
      [dayKey]: {
        ...schedule[dayKey],
        ...patch,
      },
    };
    emitChange(nextSchedule, specialOccasions, holidayPolicy);
  };

  const handleCopyMonToWeekdays = () => {
    const mon = schedule.mon;
    const nextSchedule: WorkingSchedule = {
      ...schedule,
      tue: { ...mon },
      wed: { ...mon },
      thu: { ...mon },
      fri: { ...mon },
    };
    emitChange(nextSchedule, specialOccasions, holidayPolicy);
  };

  const handleAddOccasion = () => {
    setOccError('');
    if (!occDate) {
      setOccError('Please select a date for this special occasion.');
      return;
    }
    if (occEndDate && occEndDate < occDate) {
      setOccError('End date cannot be earlier than the start date.');
      return;
    }
    const cleanTitle = occTitle.trim() || REASON_DEFAULT_TITLES[occReason];
    const newItem: SpecialOccasionItem = {
      id: `occ-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      startDate: occDate,
      ...(occEndDate && occEndDate > occDate ? { endDate: occEndDate } : {}),
      reasonType: occReason,
      title: cleanTitle.slice(0, 80),
      status: occStatus,
      ...(occStatus === 'custom_hours'
        ? { openTime: occOpenTime, closeTime: occCloseTime }
        : {}),
      ...(occNote.trim() ? { note: occNote.trim().slice(0, 180) } : {}),
    };

    const nextOcc = [...specialOccasions, newItem].sort((a, b) =>
      a.startDate.localeCompare(b.startDate)
    );
    emitChange(schedule, nextOcc, holidayPolicy);
    setOccNote('');
    setOccEndDate('');
  };

  const handleRemoveOccasion = (id: string) => {
    const nextOcc = specialOccasions.filter((o) => o.id !== id);
    emitChange(schedule, nextOcc, holidayPolicy);
  };

  const summaryPreview = formatWorkingScheduleSummary(schedule);

  return (
    <div className="space-y-4">
      {/* 1. Weekly Schedule Selector (Dropdowns only, zero free-text errors) */}
      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-[#181A1B]">
              Weekly Working Hours (Select from list)
            </p>
            <p className="text-xs text-[#5E6266]">
              Choose a quick template or adjust each day with dropdowns — no typing mistakes.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#1B5E3F] bg-[#EEF5F0] px-2.5 py-1 rounded-lg">
            {summaryPreview}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
              Quick schedule preset
            </label>
            <select
              aria-label="Quick working hours preset"
              value=""
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-xs sm:text-sm font-medium text-[#181A1B]"
            >
              <option value="" disabled>
                Choose a preset schedule to fill all days...
              </option>
              {WORKING_HOUR_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleCopyMonToWeekdays}
            className="mt-4 min-h-[42px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy size={14} className="text-[#1B5E3F]" />
            <span>Copy Mon hours to Tue–Fri</span>
          </button>
        </div>

        <div className="divide-y divide-[#ECEAE3] bg-white rounded-xl border border-[#E5E3DC] overflow-hidden">
          {DAY_ORDER.map((day) => {
            const entry = schedule[day.key];
            return (
              <div
                key={day.key}
                className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-[140px]">
                  <span className="font-semibold text-[#181A1B] w-24">{day.label}</span>
                  <select
                    aria-label={`${day.label} open or closed`}
                    value={entry.closed ? 'closed' : 'open'}
                    onChange={(e) =>
                      handleDayChange(day.key, { closed: e.target.value === 'closed' })
                    }
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      entry.closed
                        ? 'border-[#E5E3DC] bg-[#FAF9F6] text-[#5E6266]'
                        : 'border-[#C6DFCD] bg-[#EEF5F0] text-[#1B5E3F]'
                    }`}
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                {!entry.closed ? (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`${day.label} opening time`}
                      value={entry.openTime}
                      onChange={(e) => handleDayChange(day.key, { openTime: e.target.value })}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm tabular-nums"
                    >
                      {SCHEDULE_TIME_OPTIONS.map((t) => (
                        <option key={`open-${day.key}-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span className="text-[#5E6266] text-xs">to</span>
                    <select
                      aria-label={`${day.label} closing time`}
                      value={entry.closeTime}
                      onChange={(e) => handleDayChange(day.key, { closeTime: e.target.value })}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm tabular-nums"
                    >
                      {SCHEDULE_TIME_OPTIONS.map((t) => (
                        <option key={`close-${day.key}-${t}`} value={t}>
                          {t === '23:59' ? '24:00 (Midnight)' : t}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-xs text-[#6B7075] italic pr-2">Closed all day</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Optional Public Holidays Conditioning */}
      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
        <label className="flex items-center gap-2.5 text-sm font-semibold text-[#181A1B] cursor-pointer">
          <input
            type="checkbox"
            checked={holidayPolicy.enabled}
            onChange={(e) =>
              emitChange(schedule, specialOccasions, {
                ...holidayPolicy,
                enabled: e.target.checked,
              })
            }
            className="w-4 h-4 accent-[#1B5E3F]"
          />
          <span>Optional: Set South African Public Holidays condition</span>
        </label>

        {holidayPolicy.enabled && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5E6266] mb-1">
                  Public Holiday availability
                </label>
                <select
                  value={holidayPolicy.mode}
                  onChange={(e) =>
                    emitChange(schedule, specialOccasions, {
                      ...holidayPolicy,
                      mode: e.target.value as PublicHolidayMode,
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  <option value="closed">Closed on Public Holidays</option>
                  <option value="open_standard">Open normal weekday hours</option>
                  <option value="reduced_hours">Open reduced Public Holiday hours</option>
                  <option value="by_appointment">By appointment / emergency only</option>
                </select>
              </div>

              {holidayPolicy.mode === 'reduced_hours' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5E6266] mb-1">
                      Holiday Open
                    </label>
                    <select
                      value={holidayPolicy.openTime || '09:00'}
                      onChange={(e) =>
                        emitChange(schedule, specialOccasions, {
                          ...holidayPolicy,
                          openTime: e.target.value,
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      {SCHEDULE_TIME_OPTIONS.map((t) => (
                        <option key={`hol-o-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E6266] mb-1">
                      Holiday Close
                    </label>
                    <select
                      value={holidayPolicy.closeTime || '13:00'}
                      onChange={(e) =>
                        emitChange(schedule, specialOccasions, {
                          ...holidayPolicy,
                          closeTime: e.target.value,
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                    >
                      {SCHEDULE_TIME_OPTIONS.map((t) => (
                        <option key={`hol-c-${t}`} value={t}>
                          {t === '23:59' ? '24:00' : t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Public holiday note for customers (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={holidayPolicy.note || ''}
                    onChange={(e) =>
                      emitChange(schedule, specialOccasions, {
                        ...holidayPolicy,
                        note: e.target.value,
                      })
                    }
                    placeholder="e.g. Callouts available for burst pipes"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. Special Occasions / Illness / Important Functions */}
      <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3.5">
        <div className="flex items-start gap-2.5">
          <CalendarOff size={18} className="text-[#B45309] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-[#181A1B]">
              Special Occasions &amp; Unavailable Dates (Optional)
            </p>
            <p className="text-xs text-[#5E6266]">
              Let customers see right on your profile if you are sick/ill, attending an important
              function, away, or working special hours on a specific date.
            </p>
          </div>
        </div>

        {specialOccasions.length > 0 && (
          <div className="space-y-2">
            {specialOccasions.map((occ) => (
              <div
                key={occ.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-white border border-[#E5E3DC]"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#B45309] bg-[#FEF9EC] border border-[#F5E0A3] px-2 py-0.5 rounded-md tabular-nums">
                      {occ.startDate}
                      {occ.endDate ? ` → ${occ.endDate}` : ''}
                    </span>
                    <span className="font-semibold text-[#181A1B]">
                      {occ.title || SPECIAL_OCCASION_REASON_LABELS[occ.reasonType]}
                    </span>
                    <span className="text-[#5E6266]">
                      ·{' '}
                      {occ.status === 'closed'
                        ? 'Closed all day'
                        : `Special hours: ${occ.openTime || '09:00'}–${occ.closeTime || '13:00'}`}
                    </span>
                  </div>
                  {occ.note && <p className="text-xs text-[#5E6266]">{occ.note}</p>}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveOccasion(occ.id)}
                  aria-label={`Delete special occasion ${occ.title}`}
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer shrink-0 self-end sm:self-center"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-white border border-[#E5E3DC] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#5E6266] mb-1">Occasion type</label>
              <select
                value={occReason}
                onChange={(e) => {
                  const val = e.target.value as SpecialOccasionReason;
                  setOccReason(val);
                  setOccTitle(REASON_DEFAULT_TITLES[val]);
                  if (val === 'special_hours') setOccStatus('custom_hours');
                  else setOccStatus('closed');
                }}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
              >
                {Object.entries(SPECIAL_OCCASION_REASON_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E6266] mb-1">Start date</label>
              <input
                type="date"
                value={occDate}
                onChange={(e) => setOccDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                End date (optional)
              </label>
              <input
                type="date"
                value={occEndDate}
                min={occDate}
                onChange={(e) => setOccEndDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">
                Heading shown to customers
              </label>
              <input
                type="text"
                maxLength={80}
                value={occTitle}
                onChange={(e) => setOccTitle(e.target.value)}
                placeholder="e.g. Closed for family wedding / Sick day"
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#5E6266] mb-1">Status</label>
              <select
                value={occStatus}
                onChange={(e) => setOccStatus(e.target.value as 'closed' | 'custom_hours')}
                className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
              >
                <option value="closed">Closed all day</option>
                <option value="custom_hours">Custom hours</option>
              </select>
            </div>
            {occStatus === 'custom_hours' ? (
              <div className="sm:col-span-4 grid grid-cols-2 gap-1.5">
                <select
                  value={occOpenTime}
                  onChange={(e) => setOccOpenTime(e.target.value)}
                  className="min-h-[40px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                >
                  {SCHEDULE_TIME_OPTIONS.map((t) => (
                    <option key={`occ-o-${t}`} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={occCloseTime}
                  onChange={(e) => setOccCloseTime(e.target.value)}
                  className="min-h-[40px] px-2 rounded-lg border border-[#D4D0C5] bg-white text-xs"
                >
                  {SCHEDULE_TIME_OPTIONS.map((t) => (
                    <option key={`occ-c-${t}`} value={t}>
                      {t === '23:59' ? '24:00' : t}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#5E6266] mb-1">
                  Optional note
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={occNote}
                  onChange={(e) => setOccNote(e.target.value)}
                  placeholder="e.g. Will reply via chat tomorrow"
                  className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
                />
              </div>
            )}
          </div>

          {occStatus === 'custom_hours' && (
            <input
              type="text"
              maxLength={180}
              value={occNote}
              onChange={(e) => setOccNote(e.target.value)}
              placeholder="Optional note for customers (e.g. Morning deliveries only)"
              className="w-full min-h-[38px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs sm:text-sm"
            />
          )}

          {occError && <p className="text-xs text-[#B91C1C]">{occError}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#5E6266] inline-flex items-center gap-1">
              <Sparkles size={12} className="text-[#1B5E3F]" />
              Customers see active special notices automatically on your page.
            </span>
            <button
              type="button"
              onClick={handleAddOccasion}
              className="min-h-[40px] px-4 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarPlus size={14} />
              <span>Add special occasion</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
