const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedEmailsResult {
  valid: string[];
  invalidCount: number;
}

export function parseEmailsText(raw: string): ParsedEmailsResult {
  const tokens = raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const validSet = new Set<string>();
  let invalidCount = 0;

  for (const token of tokens) {
    if (EMAIL_REGEX.test(token)) {
      validSet.add(token);
    } else {
      invalidCount += 1;
    }
  }

  return { valid: Array.from(validSet), invalidCount };
}
