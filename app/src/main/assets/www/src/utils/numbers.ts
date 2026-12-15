import { AppLanguage } from '../types/ledger';

const EN_TO_BN: Record<string, string> = {
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
};

const BN_TO_EN: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

export function bnToEnDigits(input: string): string {
  return input
    .split('')
    .map((ch) => BN_TO_EN[ch] ?? ch)
    .join('');
}

export function enToBnDigits(input: string | number): string {
  return String(input)
    .split('')
    .map((ch) => EN_TO_BN[ch] ?? ch)
    .join('');
}

export function formatNumbersByLang(input: string | number, lang: AppLanguage): string {
  return lang === 'bn' ? enToBnDigits(input) : String(input);
}

export function formatTaka(amount: number, lang: AppLanguage = 'bn'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = Math.abs(safe).toLocaleString('en-IN');
  const signed = safe < 0 ? `-${formatted}` : formatted;
  return `৳ ${formatNumbersByLang(signed, lang)}`;
}

export function validateBdPhone(
  raw: string,
  requireFullLength = true
): { ok: true; phone: string } | { ok: false; error: string } {
  const digits = bnToEnDigits(raw).trim().replace(/[\s\-()]/g, '');
  if (!digits) {
    return { ok: false, error: 'মোবাইল নম্বর দেওয়া আবশ্যক' };
  }
  if (!/^\d+$/.test(digits)) {
    return { ok: false, error: 'মোবাইল নম্বরে শুধু সংখ্যা লিখুন' };
  }
  if (!digits.startsWith('01')) {
    return { ok: false, error: 'বাংলাদেশি নম্বর অবশ্যই ০১ দিয়ে শুরু হতে হবে' };
  }
  if (requireFullLength && digits.length !== 11) {
    return { ok: false, error: 'মোবাইল নম্বর অবশ্যই ১১ সংখ্যার হতে হবে' };
  }
  if (digits.length > 11) {
    return { ok: false, error: 'মোবাইল নম্বর ১১ সংখ্যার বেশি হতে পারবে না' };
  }
  return { ok: true, phone: digits };
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
