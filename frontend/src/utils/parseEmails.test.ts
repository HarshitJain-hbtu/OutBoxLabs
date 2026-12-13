import { describe, it, expect } from 'vitest';
import { parseEmailsText } from './parseEmails';

describe('parseEmailsText', () => {
  it('parses comma-separated emails', () => {
    const result = parseEmailsText('a@b.com, c@d.com');
    expect(result.valid).toEqual(['a@b.com', 'c@d.com']);
    expect(result.invalidCount).toBe(0);
  });

  it('parses newline-separated emails', () => {
    const result = parseEmailsText('a@b.com\nc@d.com\ne@f.com');
    expect(result.valid).toEqual(['a@b.com', 'c@d.com', 'e@f.com']);
  });

  it('parses semicolon-separated emails', () => {
    const result = parseEmailsText('a@b.com; c@d.com');
    expect(result.valid).toEqual(['a@b.com', 'c@d.com']);
  });

  it('lowercases and deduplicates emails', () => {
    const result = parseEmailsText('A@B.com, a@b.com, A@b.COM');
    expect(result.valid).toEqual(['a@b.com']);
  });

  it('counts invalid emails', () => {
    const result = parseEmailsText('good@example.com, not-an-email, also-bad');
    expect(result.valid).toEqual(['good@example.com']);
    expect(result.invalidCount).toBe(2);
  });

  it('trims whitespace around emails', () => {
    const result = parseEmailsText('   spaced@example.com   ');
    expect(result.valid).toEqual(['spaced@example.com']);
  });

  it('returns empty valid list and 0 invalid for empty input', () => {
    const result = parseEmailsText('');
    expect(result.valid).toEqual([]);
    expect(result.invalidCount).toBe(0);
  });

  it('handles mixed separators', () => {
    const result = parseEmailsText('a@b.com; c@d.com,\ne@f.com');
    expect(result.valid).toEqual(['a@b.com', 'c@d.com', 'e@f.com']);
  });
});
