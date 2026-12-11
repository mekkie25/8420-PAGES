/**
 * South African 13-digit Identity Number validator and SHA-256 hashing helpers.
 * Plaintext ID numbers are NEVER written to Firestore or browser drafts.
 */

export interface SaIdValidationResult {
  valid: boolean;
  digits: string;
  masked: string;
  error?: string;
}

export function extractDigits(raw: string): string {
  return (raw || '').replace(/\D+/g, '');
}

export function normalizePhoneDigits(phone: string): string {
  const d = extractDigits(phone);
  if (!d) return '';
  if (d.startsWith('27') && d.length >= 11) {
    return `0${d.slice(2)}`;
  }
  if (d.length === 9 && !d.startsWith('0')) {
    return `0${d}`;
  }
  return d;
}

export function maskSaId(digits: string): string {
  const clean = extractDigits(digits);
  if (clean.length !== 13) return 'Verified SA ID';
  return `******${clean.slice(6, 10)}***`;
}

function luhnCheck13(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const n = Number(digits[i]);
    if (i % 2 === 0) {
      sum += n;
    } else {
      const doubled = n * 2;
      sum += doubled > 9 ? doubled - 9 : doubled;
    }
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit === Number(digits[12]);
}

function isValidYyMmDd(yy: number, mm: number, dd: number): boolean {
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  const nowYy = new Date().getFullYear() % 100;
  const fullYear = yy <= nowYy ? 2000 + yy : 1900 + yy;
  const dt = new Date(fullYear, mm - 1, dd);
  return (
    dt.getFullYear() === fullYear &&
    dt.getMonth() === mm - 1 &&
    dt.getDate() === dd
  );
}

export function validateSouthAfricanId(raw: string): SaIdValidationResult {
  const rawStr = raw || '';
  if (/[a-zA-Z]/.test(rawStr)) {
    return {
      valid: false,
      digits: '',
      masked: '',
      error: 'South African ID numbers cannot contain letters — enter 13 digits only (spaces between digits are okay).',
    };
  }
  if (rawStr.trim() && !/^[\d\s\-]+$/.test(rawStr)) {
    return {
      valid: false,
      digits: '',
      masked: '',
      error: 'South African ID numbers can only contain digits and spaces.',
    };
  }
  const digits = extractDigits(rawStr);
  if (!digits) {
    return {
      valid: false,
      digits: '',
      masked: '',
      error: 'Enter your 13-digit South African ID number.',
    };
  }
  if (digits.length !== 13) {
    return {
      valid: false,
      digits,
      masked: '',
      error: `South African ID numbers must be exactly 13 digits (${digits.length}/13 entered).`,
    };
  }
  const yy = Number(digits.slice(0, 2));
  const mm = Number(digits.slice(2, 4));
  const dd = Number(digits.slice(4, 6));
  if (!isValidYyMmDd(yy, mm, dd)) {
    return {
      valid: false,
      digits,
      masked: '',
      error: 'The birth date digits (YYMMDD) at the start of this ID number are not valid.',
    };
  }
  const citizenshipDigit = digits[10];
  if (citizenshipDigit !== '0' && citizenshipDigit !== '1') {
    return {
      valid: false,
      digits,
      masked: '',
      error: 'Digit 11 of a South African ID number must be 0 (SA citizen) or 1 (permanent resident).',
    };
  }
  if (!luhnCheck13(digits)) {
    return {
      valid: false,
      digits,
      masked: '',
      error: 'This 13-digit SA ID number failed the official checksum check — please verify the digits.',
    };
  }

  return {
    valid: true,
    digits,
    masked: maskSaId(digits),
  };
}

export type RegistrationIdentifierType = 'sa_id' | 'cipc';

export interface RegistrationValidationResult {
  valid: boolean;
  idType: RegistrationIdentifierType;
  normalized: string;
  masked: string;
  error?: string;
}

export function maskCipcNumber(normalized: string): string {
  const clean = (normalized || '').trim().toUpperCase();
  if (!clean) return 'Verified CIPC';
  if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts.length === 3) {
      return `${parts[0]}/****${parts[1].slice(-2)}/${parts[2]}`;
    }
  }
  if (clean.length <= 6) return `CIPC-${clean}`;
  return `${clean.slice(0, 4)}****${clean.slice(-2)}`;
}

export function validateCipcNumber(raw: string): RegistrationValidationResult {
  const rawStr = raw || '';
  if (/[a-zA-Z]/.test(rawStr)) {
    return {
      valid: false,
      idType: 'cipc',
      normalized: '',
      masked: '',
      error: 'CIPC registration numbers cannot contain letters — use the 12-digit format (e.g. 2021/123456/07; spaces are okay).',
    };
  }
  if (rawStr.trim() && !/^[\d\s/]+$/.test(rawStr)) {
    return {
      valid: false,
      idType: 'cipc',
      normalized: '',
      masked: '',
      error: 'CIPC registration numbers can only contain digits, slashes (/), and spaces.',
    };
  }

  const trimmed = rawStr.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return {
      valid: false,
      idType: 'cipc',
      normalized: '',
      masked: '',
      error: 'Enter your 12-digit CIPC enterprise registration number (e.g. 2021/123456/07).',
    };
  }

  // Standard SA CIPC formats: YYYY/NNNNNN/NN (e.g. 2019/458120/07 or 1998/012345/23)
  const slashMatch = /^(\d{4})\/(\d{6})\/(\d{2})$/.exec(trimmed);
  if (slashMatch) {
    const year = Number(slashMatch[1]);
    const currentYear = new Date().getFullYear() + 1;
    if (year < 1900 || year > currentYear) {
      return {
        valid: false,
        idType: 'cipc',
        normalized: trimmed,
        masked: '',
        error: `CIPC registration year (${year}) does not look valid.`,
      };
    }
    return {
      valid: true,
      idType: 'cipc',
      normalized: trimmed,
      masked: maskCipcNumber(trimmed),
    };
  }

  // Support compact 12-digit numeric CIPC reference (e.g. 202112345607 or 2021 123456 07)
  const digitsOnly = extractDigits(trimmed);
  if (/^\d{12}$/.test(digitsOnly)) {
    const formatted = `${digitsOnly.slice(0, 4)}/${digitsOnly.slice(4, 10)}/${digitsOnly.slice(10, 12)}`;
    const year = Number(digitsOnly.slice(0, 4));
    if (year >= 1900 && year <= new Date().getFullYear() + 1) {
      return {
        valid: true,
        idType: 'cipc',
        normalized: formatted,
        masked: maskCipcNumber(formatted),
      };
    }
  }

  return {
    valid: false,
    idType: 'cipc',
    normalized: trimmed,
    masked: '',
    error: `CIPC registration numbers must be 12 digits like 2021/123456/07 (${digitsOnly.length}/12 digits entered).`,
  };
}

export function validateSaIdOrCipc(
  raw: string,
  idType: RegistrationIdentifierType
): RegistrationValidationResult {
  if (idType === 'cipc') {
    return validateCipcNumber(raw);
  }
  const sa = validateSouthAfricanId(raw);
  return {
    valid: sa.valid,
    idType: 'sa_id',
    normalized: sa.digits,
    masked: sa.masked,
    error: sa.error,
  };
}

export async function sha256Hex(value: string): Promise<string> {
  const normalized = value.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a 64-bit hex if SubtleCrypto is unavailable in a test runtime
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export type BanLockKind = 'uid' | 'email' | 'phone' | 'idhash';

export async function computeBanLockId(kind: BanLockKind, rawValue: string): Promise<string | null> {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return null;

  let canonical = '';
  if (kind === 'uid') {
    canonical = `uid:${trimmed}`;
  } else if (kind === 'email') {
    canonical = `email:${trimmed.toLowerCase()}`;
  } else if (kind === 'phone') {
    const digits = normalizePhoneDigits(trimmed);
    if (digits.length < 7) return null;
    canonical = `phone:${digits}`;
  } else if (kind === 'idhash') {
    canonical = `idhash:${trimmed.toLowerCase()}`;
  }
  const hash = await sha256Hex(canonical);
  return `lock_${hash.slice(0, 56)}`;
}
