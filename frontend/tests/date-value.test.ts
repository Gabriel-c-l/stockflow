import { describe, expect, it } from 'vitest';
import { parseDateValue } from '../src/lib/date-value';

describe('date value parsing', () => {
  it('keeps date-only values on the selected local calendar day', () => {
    const parsed = parseDateValue('2026-11-27');
    const expectedLocalDate = new Date(2026, 10, 27);

    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(10);
    expect(parsed.getDate()).toBe(27);
    expect(parsed.getTime()).toBe(expectedLocalDate.getTime());
  });

  it('preserves explicit timestamps as instants', () => {
    const parsed = parseDateValue('2026-11-27T12:30:00.000Z');
    expect(parsed.toISOString()).toBe('2026-11-27T12:30:00.000Z');
  });

  it('rejects impossible date-only calendar values', () => {
    expect(Number.isNaN(parseDateValue('2026-02-30').getTime())).toBe(true);
  });
});
