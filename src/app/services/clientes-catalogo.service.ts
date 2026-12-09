import { Injectable, inject } from '@angular/core';
import { DocumentData, QueryDocumentSnapshot, Timestamp } from 'firebase/firestore';
import { Cliente } from '../models/clientes.model';
import { FirebaseClientService } from './firebase-client.service';
import { FIREBASE_COLLECTIONS } from './firebase-collections';
import { FirestoreCollectionRepository } from './firestore-collection.repository';
import { FirebaseStorageService } from './firebase-storage.service';

export function formatarDataInsert(data: Date): string {
  const doisDigitos = (valor: number) => String(valor).padStart(2, '0');
  const ano = String(data.getFullYear()).padStart(4, '0');
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${ano}` +
    ` - ${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

function decodificarDataInsert(valor: unknown, id: string): Date {
  if (valor instanceof Timestamp) {
    return valor.toDate();
  }
  if (valor instanceof Date) {
    return valor;
  }

  const texto = String(valor);
  const dataFormatada = /^(\d{2})\/(\d{2})\/(\d{4}) - (\d{2}):(\d{2})$/.exec(texto);
  const data = dataFormatada
    ? new Date(
        Number(dataFormatada[3]),
        Number(dataFormatada[2]) - 1,
        Number(dataFormatada[1]),
        Number(dataFormatada[4]),
        Number(dataFormatada[5]),
      )
    : new Date(texto);

  if (
    Number.isNaN(data.getTime())
    || (dataFormatada && (
      data.getDate() !== Number(dataFormatada[1])
      || data.getMonth() + 1 !== Number(dataFormatada[2])
      || data.getFullYear() !== Number(dataFormatada[3])
      || data.getHours() !== Number(dataFormatada[4])
      || data.getMinutes() !== Number(dataFormatada[5])
    ))
  ) {
    throw new Error(`Data inválida no cliente ${id}.`);
  }

  return data;
}

function decodeCliente(snapshot: QueryDocumentSnapshot<DocumentData>): Cliente {
  const data = snapshot.data();
  const date = decodificarDataInsert(data['dataInsert'], snapshot.id);

  return new Cliente(
    Number(snapshot.id),
    String(data['nome']),
    String(data['email']),
    String(data['telefone']),
    String(data['cpf'] ?? ''),
    String(data['kind'] ?? ''),
    date,
    String(data['imagemUrl'] ?? '/images/profess_isaias.png'),
  );
}

function encodeCliente(cliente: Cliente): DocumentData {
  return {
    id: cliente.id,
    nome: cliente.nome,
    email: cliente.email,
    telefone: cliente.telefone,
    cpf: cliente.cpf,
    kind: cliente.kind,
    dataInsert: formatarDataInsert(cliente.dataInsert),
    imagemUrl: cliente.imagemUrl,
  };
}

@Injectable({ providedIn: 'root' })
export class ClientesCatalogoService {
  private readonly storage = inject(FirebaseStorageService);
  private readonly repository = new FirestoreCollectionRepository(
    inject(FirebaseClientService),
    FIREBASE_COLLECTIONS.clientes,
    decodeCliente,
    encodeCliente,
    (cliente, id) =>
      new Cliente(
        id,
        cliente.nome,
        cliente.email,
        cliente.telefone,
        cliente.cpf,
        cliente.kind,
        cliente.dataInsert,
        cliente.imagemUrl,
      ),
  );
  readonly clientes = this.repository.records.asReadonly();
  readonly loading = this.repository.loading.asReadonly();
  readonly error = this.repository.error.asReadonly();

  async salvar(cliente: Cliente): Promise<Cliente> {
    return this.repository.salvar(cliente, async (assigned) => {
      const imagemUrl = await this.storage.persistirImagem(
        FIREBASE_COLLECTIONS.clientes,
        assigned.id,
        assigned.imagemUrl,
      );
      return new Cliente(
        assigned.id,
        assigned.nome,
        assigned.email,
        assigned.telefone,
        assigned.cpf,
        assigned.kind,
        assigned.dataInsert,
        imagemUrl,
      );
    });
  }

  excluir(id: number): Promise<void> {
    const cliente = this.clientes().find((item) => item.id === id);
    return this.repository.excluir(id).then(async () => {
      if (cliente) {
        await this.storage.excluirImagem(cliente.imagemUrl);
      }
    });
  }
}
