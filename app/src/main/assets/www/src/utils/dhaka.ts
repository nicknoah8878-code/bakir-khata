import { AppLanguage } from '../types/ledger';
import { enToBnDigits } from './numbers';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const BN_WEEKDAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const EN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function currentDhakaEpochDay(): number {
  return Math.floor((Date.now() + DHAKA_OFFSET_MS) / DAY_MS);
}

export function currentDhakaTimeHHmm(): string {
  const d = new Date(Date.now() + DHAKA_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function epochDayToParts(epochDay: number) {
  const safeDay = Number.isFinite(epochDay) ? epochDay : currentDhakaEpochDay();
  const d = new Date(safeDay * DAY_MS);
  return {
    year: d.getUTCFullYear(),
    monthIndex: d.getUTCMonth(),
    day: d.getUTCDate(),
    weekdayIndex: d.getUTCDay(),
  };
}

export function epochDayToDateInput(epochDay: number): string {
  const { year, monthIndex, day } = epochDayToParts(epochDay);
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function dateInputToEpochDay(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return currentDhakaEpochDay();
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Math.floor(utc / DAY_MS);
}

export function formatDateReadable(epochDay: number, lang: AppLanguage = 'bn'): string {
  const { year, monthIndex, day } = epochDayToParts(epochDay);
  if (lang === 'en') {
    return `${day} ${EN_MONTHS[monthIndex]} ${year}`;
  }
  return `${enToBnDigits(day)} ${BN_MONTHS[monthIndex]} ${enToBnDigits(year)}`;
}

export function formatWeekdayDateSlash(epochDay: number, lang: AppLanguage = 'bn'): string {
  const { year, monthIndex, day, weekdayIndex } = epochDayToParts(epochDay);
  const d = String(day).padStart(2, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  if (lang === 'en') {
    return `${EN_WEEKDAYS[weekdayIndex]}, ${d}/${m}/${year}`;
  }
  return `${BN_WEEKDAYS[weekdayIndex]}, ${enToBnDigits(d)}/${enToBnDigits(m)}/${enToBnDigits(year)}`;
}

export function formatTimeDisplay(hhmm: string, lang: AppLanguage = 'bn'): string {
  const parts = /^(\d{1,2}):(\d{2})$/.exec((hhmm || '09:00').trim());
  if (!parts) return lang === 'bn' ? enToBnDigits(hhmm || '09:00') : (hhmm || '09:00');
  const h24 = Number(parts[1]);
  const m = parts[2];
  const period = h24 >= 12 ? (lang === 'bn' ? 'অপরাহ্ণ' : 'PM') : (lang === 'bn' ? 'পূর্বাহ্ণ' : 'AM');
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const raw = `${String(h12).padStart(2, '0')}:${m}`;
  return lang === 'bn' ? `${enToBnDigits(raw)} ${period}` : `${raw} ${period}`;
}
