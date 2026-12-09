import { Injectable, inject } from '@angular/core';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { Produto } from '../models/produtos.model';
import { FirebaseClientService } from './firebase-client.service';
import { FIREBASE_COLLECTIONS } from './firebase-collections';
import { FirestoreCollectionRepository } from './firestore-collection.repository';
import { FirebaseStorageService } from './firebase-storage.service';

function decodeProduto(snapshot: QueryDocumentSnapshot<DocumentData>): Produto {
  const data = snapshot.data();
  return new Produto(
    String(snapshot.id),
    String(data['nome']),
    Number(data['preco']),
    Number(data['precoCusto']),
    Number(data['estoque']),
    String(data['unidade']),
    String(data['fabr']),
    String(data['imagemUrl'] ?? '/images/horti_fruit.png'),
    Number(data['estoqueReservado'] ?? 0),
  );
}



function encodeProduto(produto: Produto): DocumentData {
  return {
    id: produto.id,
    nome: produto.nome,
    preco: produto.preco,
    precoCusto: produto.precoCusto,
    estoque: produto.estoque,
    unidade: produto.unidade,
    fabr: produto.fabr,
    imagemUrl: produto.imagemUrl,
    estoqueReservado: produto.estoqueReservado,
  };
}

@Injectable({ providedIn: 'root' })
export class ProdutosCatalogoService {
  private readonly storage = inject(FirebaseStorageService);
  private readonly repository = new FirestoreCollectionRepository<Produto>(
    inject(FirebaseClientService),
    FIREBASE_COLLECTIONS.produtos,
    decodeProduto,
    encodeProduto,
    (produto, id) =>
      new Produto(
        String(id),
        produto.nome,
        produto.preco,
        produto.precoCusto,
        produto.estoque,
        produto.unidade,
        produto.fabr,
        produto.imagemUrl,
        produto.estoqueReservado,
      ),
    {
      
      mergeExisting: (record, existing) => {
        const estoqueReservado = Number(existing['estoqueReservado'] ?? 0);
        if (Number(record['estoque']) < estoqueReservado) {
          throw new Error(
            `O estoque não pode ser menor que as ${estoqueReservado} unidades reservadas.`,
          );
        }
        return { ...record, estoqueReservado };
      },
      validateDelete: (existing) => {
        const estoqueReservado = Number(existing['estoqueReservado'] ?? 0);
        if (estoqueReservado > 0) {
          throw new Error(
            'Não é possível excluir um produto que possui quantidade reservada em pedidos.',
          );
        }
      },
    },
  );
  readonly produtos = this.repository.records.asReadonly();
  readonly loading = this.repository.loading.asReadonly();
  readonly error = this.repository.error.asReadonly();


  

  
/**
 * Persistência compartilhada de produtos.
 * Mantém o tratamento das imagens.
 */
private async persistirProduto(
  produto: Produto
): Promise<Produto> {

  return this.repository.salvar(produto, async (assigned) => {

    const imagemUrl = await this.storage.persistirImagem(
      FIREBASE_COLLECTIONS.produtos,
      assigned.id,
      assigned.imagemUrl,
    );

    return new Produto(
      assigned.id,
      assigned.nome,
      assigned.preco,
      assigned.precoCusto,
      assigned.estoque,
      assigned.unidade,
      assigned.fabr,
      imagemUrl,
      assigned.estoqueReservado,
    );
  });
}

/**
 * Inserir novo produto.
 * O repositório gera o ID automaticamente.
 */
async inserir(produto: Produto): Promise<Produto> {

  if (produto.id !== '' && produto.id !== '0') {
    throw new Error(
      'Um novo produto deve ser informado sem ID definitivo.'
    );
  }

  return this.persistirProduto(produto);
}

/**
 * Alterar produto existente.
 * Preserva o ID original.
 */
async alterar(produto: Produto): Promise<Produto> {

  if (!Number.isSafeInteger(Number(produto.id)) || Number(produto.id) <= 0) {
    throw new Error('Informe um ID válido para alterar o produto.');
  }

  const existente = this.produtos().find(
    atual => atual.id === produto.id
  );

  if (!existente) {
    throw new Error('Produto não encontrado para alteração.');
  }

  return this.persistirProduto(produto);
}

/**
 * Compatibilidade com chamadas antigas.
 */
async salvar(produto: Produto): Promise<Produto> {

  if (Number(produto.id) > 0) {
    return this.alterar(produto);
  }

  return this.inserir(produto);
}


  excluir(id: string | number): Promise<void> {
    const produtoId = String(id);
    const produto = this.produtos().find((item) => item.id === produtoId);
    return this.repository.excluir(produtoId).then(async () => {
      if (produto) {
        await this.storage.excluirImagem(produto.imagemUrl);
      }
    });
  }
  
}


