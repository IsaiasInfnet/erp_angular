import { describe, expect, it } from 'vitest';
import { ItensPedido } from '../models/itensped.model';
import { indexarItensPedido } from './pedidos-itens-index';

describe('indexarItensPedido', () => {
  it('groups rows by order and indexes them by item ID in one pass', () => {
    const primeiroItem = new ItensPedido(1, 10, 2, 1, 5, 5, 0, 3, 'Maçã');
    const segundoItem = new ItensPedido(2, 20, 4, 2, 3, 6, 0, 5, 'Pera');
    const terceiroItem = new ItensPedido(3, 10, 6, 1, 8, 8, 0, 3, 'Uva');

    const indice = indexarItensPedido([primeiroItem, segundoItem, terceiroItem]);

    expect(indice.porPedido.get(10)).toEqual([primeiroItem, terceiroItem]);
    expect(indice.porPedido.get(20)).toEqual([segundoItem]);
    expect(indice.porId.get(2)).toBe(segundoItem);
    expect(indice.porPedido.has(99)).toBe(false);
  });
});
