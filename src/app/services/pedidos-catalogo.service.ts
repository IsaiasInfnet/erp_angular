import { Injectable, computed, inject, signal } from '@angular/core';

import {
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
} from 'firebase/firestore';

import { ItensPedido } from '../models/itensped.model';
import { Pedidos as Pedido } from '../models/pedidos.model';

import { FirebaseClientService } from './firebase-client.service';
import { FIREBASE_COLLECTIONS } from './firebase-collections';
import { FirestoreCollectionRepository } from './firestore-collection.repository';
import { PedidosWorkflowService } from './pedidos-workflow.service';
import { indexarItensPedido } from '../shared/pedidos-itens-index';

// =====================================================
// DECODIFICAÇÃO DO PEDIDO
// =====================================================

function decodePedido(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): Pedido {

  const data = snapshot.data();
  const dataEmis = data['dataEmis'];

  const date =
    dataEmis instanceof Timestamp
      ? dataEmis.toDate()
      : dataEmis instanceof Date
        ? dataEmis
        : new Date(String(dataEmis));

  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `Data inválida no pedido ${snapshot.id}.`,
    );
  }

  return new Pedido(
    Number(snapshot.id),
    Number(data['clienteId']),
    Number(data['valorPedido']),
    date,
    Number(data['formapgto']),
    Number(data['tipoPedido']),
  );

}

// =====================================================
// CODIFICAÇÃO DO PEDIDO
// =====================================================

function encodePedido(pedido: Pedido): DocumentData {

  return {
    id: pedido.id,
    clienteId: pedido.clienteId,
    valorPedido: pedido.valorPedido,
    dataEmis: pedido.dataEmis,
    formapgto: pedido.formapgto,
    tipoPedido: pedido.tipoPedido,
  };

}

// =====================================================
// DECODIFICAÇÃO DOS ITENS
// =====================================================

function decodeItemPedido(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): ItensPedido {

  const data = snapshot.data();

  return new ItensPedido(
    Number(snapshot.id),
    Number(data['pedidoId']),
    Number(data['produtoId']),
    Number(data['Quant']),
    Number(data['precoUnit']),
    Number(data['subTotal']),
    Number(data['desconto']),
    Number(data['codCliente']),
    String(data['produtoNome'] ?? ''),
  );

}

// =====================================================
// CODIFICAÇÃO DOS ITENS
// =====================================================

function encodeItemPedido(
  item: ItensPedido,
): DocumentData {

  return {
    id: item.id,
    pedidoId: item.pedidoId,
    produtoId: item.produtoId,
    Quant: item.Quant,
    precoUnit: item.precoUnit,
    subTotal: item.subTotal,
    desconto: item.desconto,
    codCliente: item.codCliente,
    produtoNome: item.produtoNome,
  };

}

// =====================================================
// SERVIÇO
// =====================================================

@Injectable({
  providedIn: 'root',
})
export class PedidosCatalogoService {

  private readonly firebase = inject(FirebaseClientService);
  private readonly workflow = inject(PedidosWorkflowService);

  private readonly pedidosRepository =
    new FirestoreCollectionRepository<Pedido>(
      this.firebase,
      FIREBASE_COLLECTIONS.pedidos,
      decodePedido,
      encodePedido,
      (pedido, id) =>
        new Pedido(
          id,
          pedido.clienteId,
          pedido.valorPedido,
          pedido.dataEmis,
          pedido.formapgto,
          pedido.tipoPedido,
        ),
    );

  private readonly itensRepository =
    new FirestoreCollectionRepository<ItensPedido>(
      this.firebase,
      FIREBASE_COLLECTIONS.itensPedido,
      decodeItemPedido,
      encodeItemPedido,
      (item, id) =>
        new ItensPedido(
          id,
          item.pedidoId,
          item.produtoId,
          item.Quant,
          item.precoUnit,
          item.subTotal,
          item.desconto,
          item.codCliente,
          item.produtoNome,
        ),
    );

  private readonly estadoPedidoSelecionadoId =
    signal<number | null>(null);

  readonly pedidos = this.pedidosRepository.records.asReadonly();

  readonly itensPedidos =
    this.itensRepository.records.asReadonly();

  private readonly indiceItens = computed(() =>
    indexarItensPedido(this.itensPedidos()),
  );
  readonly itensPorPedido = computed(() => this.indiceItens().porPedido);
  readonly itemPedidoPorId = computed(() => this.indiceItens().porId);

  readonly pedidoSelecionadoId =
    this.estadoPedidoSelecionadoId.asReadonly();

  readonly loading =
    this.pedidosRepository.loading.asReadonly();

  readonly itensLoading =
    this.itensRepository.loading.asReadonly();

  readonly error =
    this.pedidosRepository.error.asReadonly();

  readonly itensError =
    this.itensRepository.error.asReadonly();

  // =====================================================
  // SELEÇÃO DO PEDIDO
  // =====================================================

  selecionarPedido(pedidoId: number | null): void {

    this.estadoPedidoSelecionadoId.set(pedidoId);

  }

  // =====================================================
  // SALVAR PEDIDO
  // =====================================================

  async salvarPedido(pedido: Pedido): Promise<Pedido> {

    if (!Number.isSafeInteger(pedido.id) || pedido.id < 0) {
      throw new Error('Identificador do pedido inválido.');
    }

    if (pedido.id > 0) {
      await this.workflow.prepararEdicao(pedido.id);
    }

    return this.pedidosRepository.salvar(pedido);

  }

  // =====================================================
  // EXCLUIR PEDIDO
  // =====================================================

  async excluirPedido(pedido: Pedido): Promise<void> {

    await this.workflow.liberarReservaAntesDeExcluir(
      pedido.id,
    );

    const itens = this.itensPorPedido().get(pedido.id) ?? [];

    await Promise.all(
      itens.map(item =>
        this.itensRepository.excluir(item.id),
      ),
    );

    await this.pedidosRepository.excluir(pedido.id);

    if (this.pedidoSelecionadoId() === pedido.id) {
      this.selecionarPedido(null);
    }

  }

  // =====================================================
  // SALVAR ITEM DO PEDIDO
  // =====================================================

  
async salvarItemPedido(item: ItensPedido): Promise<ItensPedido> {

  if (!Number.isSafeInteger(item.pedidoId) || item.pedidoId <= 0) {
    throw new Error('ID do pedido inválido.');
  }

  if (!Number.isSafeInteger(item.produtoId) || item.produtoId <= 0) {
    throw new Error('ID do produto inválido.');
  }

  if (!Number.isFinite(item.Quant) || item.Quant <= 0) {
    throw new Error('Quantidade inválida.');
  }

  if (
    !Number.isFinite(item.precoUnit) ||
    item.precoUnit < 0
  ) {
    throw new Error('Preço unitário inválido.');
  }

  if (
    !Number.isFinite(item.subTotal) ||
    item.subTotal < 0
  ) {
    throw new Error('Subtotal inválido.');
  }

  if (!Number.isFinite(item.desconto) || item.desconto < 0) {
    throw new Error('Desconto inválido.');
  }

  await this.workflow.prepararEdicao(item.pedidoId);

  return this.itensRepository.salvar(item);
}
  

  // =====================================================
  // EXCLUIR ITEM DO PEDIDO
  // =====================================================

  async excluirItemPedido(id: number): Promise<void> {

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('Identificador do item inválido.');
    }

    const item = this.itemPedidoPorId().get(id);

    if (item) {
      await this.workflow.prepararEdicao(item.pedidoId);
    }

    await this.itensRepository.excluir(id);

  }

}