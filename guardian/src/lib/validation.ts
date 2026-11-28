export type Errors<T> = Partial<Record<keyof T, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(v: string): string | undefined {
  if (!v.trim()) return 'Email is required.';
  if (!EMAIL_RE.test(v.trim())) return 'Enter a valid email address.';
  return undefined;
}

export function validatePassword(v: string, strict = false): string | undefined {
  if (!v) return 'Password is required.';
  if (v.length < 8) return 'Password must be at least 8 characters.';
  if (strict && (!/[A-Za-z]/.test(v) || !/\d/.test(v))) return 'Use at least one letter and one number.';
  return undefined;
}

export function validateRequired(v: string, label: string, min = 1): string | undefined {
  if (!v.trim()) return `${label} is required.`;
  if (v.trim().length < min) return `${label} must be at least ${min} characters.`;
  return undefined;
}

/** 0–4 score used by the signup strength meter. */
export function passwordStrength(v: string): { score: number; label: string } {
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
  if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) score++;
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score]! };
}

export function hasErrors<T>(e: Errors<T>) {
  return Object.values(e).some(Boolean);
}
