/**
 * Strict validation helpers for South African & international phone numbers,
 * email addresses, and numeric registration/ID inputs.
 */

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Validates a phone / WhatsApp number.
 * - Spaces, dashes, parentheses, and a single leading '+' are permitted.
 * - Letters are strictly rejected.
 * - Length is checked against South African (10 digits local `0...`, 11 digits `+27...`)
 *   or international (`+` + 10–15 digits) standards.
 */
export function validatePhoneNumber(
  raw: string,
  options: { required?: boolean; label?: string } = {}
): ValidationResult {
  const { required = true, label = 'Phone number' } = options;
  const trimmed = (raw || '').trim();

  if (!trimmed) {
    if (!required) {
      return { valid: true, normalized: '' };
    }
    return {
      valid: false,
      normalized: '',
      error: `${label} is required (e.g. 082 123 4567).`,
    };
  }

  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: `${label} cannot contain letters — enter digits only (spaces are okay, e.g. 082 123 4567).`,
    };
  }

  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: `${label} contains invalid characters — use digits, spaces, or a leading + only.`,
    };
  }

  if (trimmed.indexOf('+', 1) !== -1) {
    return {
      valid: false,
      normalized: '',
      error: `${label} can only have a + sign at the very beginning.`,
    };
  }

  const digits = trimmed.replace(/\D/g, '');
  const hasPlus = trimmed.startsWith('+');

  if (hasPlus) {
    if (digits.startsWith('27')) {
      if (digits.length !== 11) {
        return {
          valid: false,
          normalized: digits,
          error: `South African +27 numbers must have 11 digits total (e.g. +27 82 123 4567 — ${digits.length} entered).`,
        };
      }
      return { valid: true, normalized: `0${digits.slice(2)}` };
    }
    if (digits.length < 10 || digits.length > 15) {
      return {
        valid: false,
        normalized: digits,
        error: `International ${label.toLowerCase()} must be 10 to 15 digits (${digits.length} entered).`,
      };
    }
    return { valid: true, normalized: `+${digits}` };
  }

  // Without leading '+'
  if (digits.startsWith('27') && digits.length === 11) {
    return { valid: true, normalized: `0${digits.slice(2)}` };
  }

  if (digits.length !== 10) {
    return {
      valid: false,
      normalized: digits,
      error: `${label} must be 10 digits long (spaces between digits are okay, e.g. 082 123 4567 — ${digits.length}/10 entered).`,
    };
  }

  if (!digits.startsWith('0')) {
    return {
      valid: false,
      normalized: digits,
      error: `${label} should start with 0 (e.g. 082 123 4567 or 053 313 0000) or +27.`,
    };
  }

  return { valid: true, normalized: digits };
}

/**
 * Validates an email address:
 * - No internal spaces
 * - Must have a valid local part, single '@', and real domain with TLD (e.g. @gmail.com, @hotmail.com, @webmail.co.za)
 * - Rejects incomplete domains like '@gmail' without '.com' or single-char TLDs like '@gmail.c'
 */
export function validateEmailAddress(
  raw: string,
  options: { required?: boolean; label?: string } = {}
): ValidationResult {
  const { required = true, label = 'Email address' } = options;
  const trimmed = (raw || '').trim();

  if (!trimmed) {
    if (!required) {
      return { valid: true, normalized: '' };
    }
    return {
      valid: false,
      normalized: '',
      error: `${label} is required (e.g. name@gmail.com).`,
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      error: `${label} cannot contain spaces.`,
    };
  }

  const atParts = trimmed.split('@');
  if (atParts.length !== 2 || !atParts[0] || !atParts[1]) {
    return {
      valid: false,
      normalized: trimmed,
      error: `${label} must include an "@" and a full domain (e.g. @gmail.com, @hotmail.com, @webmail.co.za).`,
    };
  }

  const [localPart, domainPart] = atParts;

  if (!/^[a-zA-Z0-9._%+\-]+$/.test(localPart) || localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return {
      valid: false,
      normalized: trimmed,
      error: `The part before "@" in ${label.toLowerCase()} contains invalid characters.`,
    };
  }

  if (!domainPart.includes('.')) {
    return {
      valid: false,
      normalized: trimmed,
      error: `Add a complete domain ending after "@${domainPart}" (for example @${domainPart}.com or @${domainPart}.co.za).`,
    };
  }

  const domainLabels = domainPart.split('.');
  if (
    domainLabels.length < 2 ||
    domainLabels.some((lbl) => !lbl || lbl.startsWith('-') || lbl.endsWith('-') || !/^[a-zA-Z0-9\-]+$/.test(lbl))
  ) {
    return {
      valid: false,
      normalized: trimmed,
      error: `Enter a valid domain name after "@" (for example @gmail.com or @outlook.com).`,
    };
  }

  const tld = domainLabels[domainLabels.length - 1];
  if (!/^[a-zA-Z]{2,24}$/.test(tld)) {
    return {
      valid: false,
      normalized: trimmed,
      error: `The domain ending ".${tld}" does not look valid — use a real domain ending like .com or .co.za.`,
    };
  }

  const hostName = domainLabels[0].toLowerCase();
  const knownTypoHosts: Record<string, string> = {
    gmial: 'gmail',
    gmai: 'gmail',
    gamil: 'gmail',
    hotmai: 'hotmail',
    hotmal: 'hotmail',
    yaho: 'yahoo',
    outlok: 'outlook',
  };
  if (knownTypoHosts[hostName]) {
    return {
      valid: false,
      normalized: trimmed,
      error: `Did you mean "@${knownTypoHosts[hostName]}.${domainLabels.slice(1).join('.')}"? Please check the spelling.`,
    };
  }

  return { valid: true, normalized: trimmed };
}
