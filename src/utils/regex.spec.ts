import { describe, it, expect } from 'vitest';
import { escapeRegex } from './regex.js';

describe('escapeRegex', () => {
  it('escapes regex special characters', () => {
    expect(escapeRegex('a.b*c+d?^${}()|[]\\')).toBe(
      'a\\.b\\*c\\+d\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\',
    );
  });

  it('leaves normal strings untouched', () => {
    expect(escapeRegex('Nguoi Nhen 2025')).toBe('Nguoi Nhen 2025');
  });

  it('prevents ReDoS pattern from acting as regex', () => {
    const malicious = '(a+)+$';
    const re = new RegExp(escapeRegex(malicious), 'i');
    expect(re.test('(a+)+$')).toBe(true);
    expect(re.test('aaaaaaaaaaa')).toBe(false);
  });
});
