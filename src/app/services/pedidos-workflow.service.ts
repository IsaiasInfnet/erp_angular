import { effect, inject, Injectable, signal } from '@angular/core';
import {
  collection,
  doc,
  DocumentData,
  DocumentReference,
  getDocs,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Transaction,
  where,
} from 'firebase/firestore';
import {
  ETAPAS_PEDIDO,
  EtapaPedido,
  PedidoWorkflow,
  ReservaEstoquePedido,
} from '../models/pedido-workflow.model';
import { FirebaseClientService } from './firebase-client.service';
import { FIREBASE_COLLECTIONS } from './firebase-collections';

interface ReservaComProduto extends ReservaEstoquePedido {
  referencia: DocumentReference<DocumentData>;
  estoque: number;
  estoqueReservado: number;
}

interface ResultadoAnalise {
  problemas: string[];
  reservas: ReservaComProduto[];
}

function decodificarWorkflow(snapshot: QueryDocumentSnapshot<DocumentData>): PedidoWorkflow {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  const etapa = data['etapa'];
  if (!ETAPAS_PEDIDO.includes(etapa)) {
    throw new Error(`Etapa inválida no workflow do pedido ${snapshot.id}.`);
  }

  const reservas = Array.isArray(data['reservas'])
    ? data['reservas'].map((reserva: unknown) => {
        if (typeof reserva !== 'object' || reserva === null) {
          throw new Error(`Reserva inválida no workflow do pedido ${snapshot.id}.`);
        }
        const registro = reserva as Record<string, unknown>;
        const produtoId = Number(registro['produtoId']);
        const quantidade = Number(registro['quantidade']);
        if (!Number.isFinite(produtoId) || !Number.isFinite(quantidade) || quantidade <= 0) {
          throw new Error(`Reserva inválida no workflow do pedido ${snapshot.id}.`);
        }
        return { produtoId, quantidade };
      })
    : [];
  const atualizadoEm = data['atualizadoEm'];
  const dataAtualizacao =
    atualizadoEm instanceof Timestamp
      ? atualizadoEm.toDate()
      : atualizadoEm instanceof Date
        ? atualizadoEm
        : null;

  return {
    pedidoId: Number(snapshot.id),
    etapa,
    reservas,
    problemasAnalise: Array.isArray(data['problemasAnalise'])
      ? data['problemasAnalise'].map(String)
      : [],
    atualizadoEm: dataAtualizacao,
    atualizadoPor: String(data['atualizadoPor'] ?? ''),
    aprovadoPor: String(data['aprovadoPor'] ?? ''),
  };
}

@Injectable({ providedIn: 'root' })
export class PedidosWorkflowService {
  private readonly firebase = inject(FirebaseClientService);
  readonly pedidos = signal<ReadonlyMap<number, PedidoWorkflow>>(new Map());
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    effect((onCleanup) => {
      if (!this.firebase.configured) {
        this.loading.set(false);
        this.error.set('Configure o Firebase em src/environments/environment.ts.');
        return;
      }

      if (!this.firebase.authReady()) {
        this.loading.set(true);
        return;
      }

      if (!this.firebase.currentUser()) {
        this.pedidos.set(new Map());
        this.loading.set(false);
        this.error.set('Entre com uma conta Firebase para carregar o workflow.');
        return;
      }

      this.loading.set(true);
      this.error.set('');
      const unsubscribe = onSnapshot(
        collection(this.firebase.requireFirestore(), FIREBASE_COLLECTIONS.workflowPedidos),
        (snapshot) => {
          try {
            const workflows = snapshot.docs.map(decodificarWorkflow);
            this.pedidos.set(new Map(workflows.map((pedido) => [pedido.pedidoId, pedido])));
            this.loading.set(false);
          } catch (error: unknown) {
            this.error.set(
              error instanceof Error ? error.message : 'Os dados de workflow são inválidos.',
            );
            this.loading.set(false);
          }
        },
        (error: Error) => {
          this.error.set(error.message);
          this.loading.set(false);
        },
      );
      onCleanup(unsubscribe);
    });
  }

  async analisarPedido(pedidoId: number): Promise<string[]> {
    const firestore = this.firebase.requireFirestore();
    const atualizadoPor = this.identidadeAtual();
    const referenciasItens = await this.carregarReferenciasItens(pedidoId);
    return runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const workflowSnapshot = await transaction.get(workflowRef);
      const etapaAtual = workflowSnapshot.exists()
        ? decodificarWorkflow(workflowSnapshot).etapa
        : 'criado';
      if (etapaAtual !== 'criado' && etapaAtual !== 'em_analise') {
        throw new Error('Somente pedidos criados ou em análise podem ser analisados.');
      }

      const resultado = await this.carregarAnalise(transaction, pedidoId, referenciasItens);
      transaction.set(workflowRef, {
        etapa: 'em_analise',
        reservas: workflowSnapshot.data()?.['reservas'] ?? [],
        problemasAnalise: resultado.problemas,
        atualizadoEm: serverTimestamp(),
        atualizadoPor,
        aprovadoPor: workflowSnapshot.data()?.['aprovadoPor'] ?? '',
      });
      return resultado.problemas;
    });
  }

  async aprovarPedido(pedidoId: number): Promise<string[]> {
    const firestore = this.firebase.requireFirestore();
    const atualizadoPor = this.identidadeAtual();
    const referenciasItens = await this.carregarReferenciasItens(pedidoId);
    return runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const workflowSnapshot = await transaction.get(workflowRef);
      if (
        !workflowSnapshot.exists() ||
        decodificarWorkflow(workflowSnapshot).etapa !== 'em_analise'
      ) {
        throw new Error('O pedido precisa estar em análise antes da aprovação.');
      }

      const resultado = await this.carregarAnalise(transaction, pedidoId, referenciasItens);
      if (resultado.problemas.length > 0) {
        transaction.set(
          workflowRef,
          {
            etapa: 'em_analise',
            reservas: [],
            problemasAnalise: resultado.problemas,
            atualizadoEm: serverTimestamp(),
            atualizadoPor,
          },
          { merge: true },
        );
        return resultado.problemas;
      }

      for (const reserva of resultado.reservas) {
        transaction.update(reserva.referencia, {
          estoqueReservado: reserva.estoqueReservado + reserva.quantidade,
        });
      }
      transaction.set(workflowRef, {
        etapa: 'aprovado',
        reservas: resultado.reservas.map(({ produtoId, quantidade }) => ({
          produtoId,
          quantidade,
        })),
        problemasAnalise: [],
        atualizadoEm: serverTimestamp(),
        atualizadoPor,
        aprovadoPor: atualizadoPor,
      });
      return [];
    });
  }

  async iniciarSeparacao(pedidoId: number): Promise<void> {
    const firestore = this.firebase.requireFirestore();
    const atualizadoPor = this.identidadeAtual();
    await runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const snapshot = await transaction.get(workflowRef);
      if (!snapshot.exists() || decodificarWorkflow(snapshot).etapa !== 'aprovado') {
        throw new Error('Somente pedidos aprovados podem entrar em separação.');
      }
      transaction.update(workflowRef, {
        etapa: 'em_separacao',
        atualizadoEm: serverTimestamp(),
        atualizadoPor,
      });
    });
  }

  async prepararEdicao(pedidoId: number): Promise<void> {
    if (pedidoId <= 0) {
      return;
    }

    const firestore = this.firebase.requireFirestore();
    const atualizadoPor = this.identidadeAtual();
    await runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const snapshot = await transaction.get(workflowRef);
      if (!snapshot.exists()) {
        return;
      }

      const workflow = decodificarWorkflow(snapshot);
      if (workflow.etapa === 'em_analise') {
        transaction.update(workflowRef, {
          etapa: 'criado',
          problemasAnalise: [],
          atualizadoEm: serverTimestamp(),
          atualizadoPor,
        });
        return;
      }
      if (workflow.etapa !== 'criado') {
        throw new Error('Pedidos aprovados ou em etapas posteriores não podem ser alterados.');
      }
    });
  }

  async concluirPedido(pedidoId: number): Promise<void> {
    const firestore = this.firebase.requireFirestore();
    const atualizadoPor = this.identidadeAtual();
    await runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const snapshot = await transaction.get(workflowRef);
      if (!snapshot.exists()) {
        throw new Error('O workflow deste pedido não foi encontrado.');
      }
      const workflow = decodificarWorkflow(snapshot);
      if (workflow.etapa !== 'faturado') {
        throw new Error('Somente pedidos faturados podem ser concluídos.');
      }

      const referencias = workflow.reservas.map((reserva) =>
        doc(firestore, FIREBASE_COLLECTIONS.produtos, String(reserva.produtoId)),
      );
      const produtos = await Promise.all(
        referencias.map((referencia) => transaction.get(referencia)),
      );
      produtos.forEach((produto, indice) => {
        const reserva = workflow.reservas[indice];
        if (!produto.exists()) {
          throw new Error(`O produto ${reserva.produtoId} da reserva não existe mais.`);
        }
        const estoque = Number(produto.data()['estoque']);
        const estoqueReservado = Number(produto.data()['estoqueReservado'] ?? 0);
        if (estoque < reserva.quantidade || estoqueReservado < reserva.quantidade) {
          throw new Error(
            `O estoque reservado do produto ${reserva.produtoId} está inconsistente.`,
          );
        }
      });

      produtos.forEach((produto, indice) => {
        const reserva = workflow.reservas[indice];
        transaction.update(referencias[indice], {
          estoque: Number(produto.data()?.['estoque']) - reserva.quantidade,
          estoqueReservado: Number(produto.data()?.['estoqueReservado'] ?? 0) - reserva.quantidade,
        });
      });
      transaction.update(workflowRef, {
        etapa: 'concluido',
        reservas: [],
        atualizadoEm: serverTimestamp(),
        atualizadoPor,
      });
    });
  }

  async liberarReservaAntesDeExcluir(pedidoId: number): Promise<void> {
    const firestore = this.firebase.requireFirestore();
    await runTransaction(firestore, async (transaction) => {
      const workflowRef = doc(firestore, FIREBASE_COLLECTIONS.workflowPedidos, String(pedidoId));
      const snapshot = await transaction.get(workflowRef);
      if (!snapshot.exists()) {
        return;
      }

      const workflow = decodificarWorkflow(snapshot);
      const reservas = workflow.reservas;
      const referencias = reservas.map((reserva) =>
        doc(firestore, FIREBASE_COLLECTIONS.produtos, String(reserva.produtoId)),
      );
      const produtos = await Promise.all(
        referencias.map((referencia) => transaction.get(referencia)),
      );

      produtos.forEach((produto, indice) => {
        if (!produto.exists()) {
          throw new Error(`O produto ${reservas[indice].produtoId} da reserva não existe mais.`);
        }
        const estoqueReservado = Number(produto.data()['estoqueReservado'] ?? 0);
        if (estoqueReservado < reservas[indice].quantidade) {
          throw new Error(`A reserva do produto ${reservas[indice].produtoId} está inconsistente.`);
        }
      });

      produtos.forEach((produto, indice) => {
        transaction.update(referencias[indice], {
          estoqueReservado:
            Number(produto.data()?.['estoqueReservado'] ?? 0) - reservas[indice].quantidade,
        });
      });
      transaction.delete(workflowRef);
    });
  }

  private async carregarAnalise(
    transaction: Transaction,
    pedidoId: number,
    referenciasItens: DocumentReference<DocumentData>[],
  ): Promise<ResultadoAnalise> {
    const firestore = this.firebase.requireFirestore();
    const pedidoRef = doc(firestore, FIREBASE_COLLECTIONS.pedidos, String(pedidoId));
    const pedidoSnapshot = await transaction.get(pedidoRef);
    const itensSnapshots = await Promise.all(
      referenciasItens.map((referencia) => transaction.get(referencia)),
    );

    if (!pedidoSnapshot.exists()) {
      throw new Error(`O pedido ${pedidoId} não foi encontrado.`);
    }

    const pedido = pedidoSnapshot.data();
    const clienteId = Number(pedido['clienteId']);
    const itens = itensSnapshots
      .filter((snapshot) => snapshot.exists())
      .map((snapshot) => snapshot.data());
    const produtoIds = [...new Set(itens.map((item) => Number(item['produtoId'])))];
    const clienteRef = doc(firestore, FIREBASE_COLLECTIONS.clientes, String(clienteId));
    const produtoRefs = produtoIds.map((produtoId) =>
      doc(firestore, FIREBASE_COLLECTIONS.produtos, String(produtoId)),
    );
    const [clienteSnapshot, ...produtoSnapshots] = await Promise.all([
      transaction.get(clienteRef),
      ...produtoRefs.map((referencia) => transaction.get(referencia)),
    ]);

    const problemas: string[] = [];
    if (!clienteSnapshot.exists()) {
      problemas.push('O cliente vinculado ao pedido não foi encontrado.');
    }
    if (itens.length === 0) {
      problemas.push('Adicione ao menos um produto antes de aprovar o pedido.');
    }

    const produtoPorId = new Map<number, QueryDocumentSnapshot<DocumentData>>();
    produtoSnapshots.forEach((snapshot, indice) => {
      if (snapshot.exists()) {
        produtoPorId.set(produtoIds[indice], snapshot);
      }
    });

    const quantidades = new Map<number, number>();
    let totalItens = 0;
    itens.forEach((item, indice) => {
      const produtoId = Number(item['produtoId']);
      const quantidade = Number(item['Quant']);
      const precoUnit = Number(item['precoUnit']);
      const subtotal = Number(item['subTotal']);
      const desconto = Number(item['desconto'] ?? 0);
      const produto = produtoPorId.get(produtoId);
      if (
        !Number.isFinite(quantidade) ||
        quantidade <= 0 ||
        !Number.isFinite(precoUnit) ||
        precoUnit < 0 ||
        !Number.isFinite(subtotal) ||
        !Number.isFinite(desconto) ||
        desconto < 0
      ) {
        problemas.push(`O item ${indice + 1} possui quantidade ou valores inválidos.`);
        return;
      }

      const subtotalCalculado = Math.round((quantidade * precoUnit - desconto) * 100) / 100;
      if (Math.abs(subtotalCalculado - subtotal) > 0.01) {
        problemas.push(`O subtotal do item ${indice + 1} não confere com quantidade e preço.`);
      }
      totalItens += subtotal;
      quantidades.set(produtoId, (quantidades.get(produtoId) ?? 0) + quantidade);

      if (!produto) {
        problemas.push(`O produto ${produtoId} do item ${indice + 1} não foi encontrado.`);
        return;
      }

      const precoAtual = Number(produto.data()['preco']);
      if (!Number.isFinite(precoAtual) || Math.abs(precoAtual - precoUnit) > 0.01) {
        problemas.push(
          `O preço do produto ${String(produto.data()['nome'] ?? produtoId)} mudou desde a inclusão no pedido.`,
        );
      }
    });

    if (
      !Number.isFinite(Number(pedido['valorPedido'])) ||
      Math.abs(Number(pedido['valorPedido']) - totalItens) > 0.01
    ) {
      problemas.push('O total do pedido não confere com a soma dos itens.');
    }

    const reservas: ReservaComProduto[] = [];
    for (const [produtoId, quantidade] of quantidades) {
      const produto = produtoPorId.get(produtoId);
      if (!produto) {
        continue;
      }
      const estoque = Number(produto.data()['estoque']);
      const estoqueReservado = Number(produto.data()['estoqueReservado'] ?? 0);
      if (!Number.isFinite(estoque) || !Number.isFinite(estoqueReservado)) {
        problemas.push(`O estoque do produto ${produtoId} contém valores inválidos.`);
        continue;
      }
      if (estoque - estoqueReservado < quantidade) {
        problemas.push(
          `Estoque insuficiente para ${String(produto.data()['nome'] ?? produtoId)}: disponível ${estoque - estoqueReservado}, solicitado ${quantidade}.`,
        );
      }
      reservas.push({
        produtoId,
        quantidade,
        referencia: produto.ref,
        estoque,
        estoqueReservado,
      });
    }

    return { problemas: [...new Set(problemas)], reservas };
  }

  private async carregarReferenciasItens(
    pedidoId: number,
  ): Promise<DocumentReference<DocumentData>[]> {
    const itensQuery = query(
      collection(this.firebase.requireFirestore(), FIREBASE_COLLECTIONS.itensPedido),
      where('pedidoId', '==', pedidoId),
    );
    const snapshot = await getDocs(itensQuery);
    return snapshot.docs.map((item) => item.ref);
  }

  private identidadeAtual(): string {
    const usuario = this.firebase.currentUser();
    if (!usuario) {
      throw new Error('Entre com uma conta Firebase para atualizar o workflow.');
    }
    return usuario.displayName?.trim() || usuario.email || usuario.uid;
  }
}
