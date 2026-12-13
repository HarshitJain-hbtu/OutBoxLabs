import { describe, it, expect } from 'vitest';
import { normalizeAndValidateRecipients } from './emails.service';

describe('normalizeAndValidateRecipients', () => {
  it('returns trimmed, lowercased, unique valid emails', () => {
    const result = normalizeAndValidateRecipients([
      '  Alice@Example.COM  ',
      'bob@example.com',
      'ALICE@example.com',
    ]);
    expect(result).toEqual(['alice@example.com', 'bob@example.com']);
  });

  it('skips empty strings', () => {
    const result = normalizeAndValidateRecipients(['', '  ', 'a@b.com']);
    expect(result).toEqual(['a@b.com']);
  });

  it('throws INVALID_RECIPIENTS with the list of bad emails', () => {
    expect(() =>
      normalizeAndValidateRecipients(['good@example.com', 'not-an-email', 'also.bad'])
    ).toThrow(/invalid/i);
  });

  it('throws NO_RECIPIENTS when all entries are empty', () => {
    expect(() => normalizeAndValidateRecipients(['', '   '])).toThrow(/at least one/i);
  });

  it('preserves original order of first occurrence', () => {
    const result = normalizeAndValidateRecipients([
      'first@example.com',
      'second@example.com',
      'first@example.com',
    ]);
    expect(result).toEqual(['first@example.com', 'second@example.com']);
  });
});
