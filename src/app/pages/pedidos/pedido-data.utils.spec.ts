import { describe, expect, it } from 'vitest';
import { converterDataHoraLocal, formatarDataHoraLocal } from './pedido-data.utils';

describe('pedido date utilities', () => {
  it('formats valid dates using the local order format', () => {
    expect(formatarDataHoraLocal(new Date(2026, 11, 4, 17, 6))).toBe('04/12/2026 17:06');
    expect(formatarDataHoraLocal(new Date(Number.NaN))).toBe('');
  });

  it('converts only valid local date and time values', () => {
    const data = converterDataHoraLocal('04/12/2026 17:06');

    expect(data).toBeInstanceOf(Date);
    expect(data?.getFullYear()).toBe(2026);
    expect(data?.getMonth()).toBe(11);
    expect(data?.getDate()).toBe(4);
    expect(data?.getHours()).toBe(17);
    expect(data?.getMinutes()).toBe(6);
    expect(converterDataHoraLocal('31/02/2026 17:06')).toBeNull();
    expect(converterDataHoraLocal('invalid')).toBeNull();
  });
});
