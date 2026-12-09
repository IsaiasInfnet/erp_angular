import { describe, expect, it } from 'vitest';
import { calcularProximoIdSequencial } from './firestore-collection.repository';

describe('calcularProximoIdSequencial', () => {
  it('starts at one when the sequence counter is invalid and there are no records', () => {
    expect(calcularProximoIdSequencial(Number.NaN, [])).toBe(1);
  });

  it('continues after the highest valid registered ID', () => {
    expect(
      calcularProximoIdSequencial('NaN', [
        { id: '2' },
        { id: 'invalid' },
        { id: '8' },
      ]),
    ).toBe(9);
  });

  it('uses the greater of the stored counter and existing IDs', () => {
    expect(calcularProximoIdSequencial(10, [{ id: '3' }])).toBe(11);
  });
});
