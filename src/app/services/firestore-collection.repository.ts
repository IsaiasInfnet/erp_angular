import { effect, signal } from '@angular/core';
import {
  DocumentData,
  QueryDocumentSnapshot,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import { FirebaseClientService } from './firebase-client.service';

export type FirestoreEntity = { id: number | string };

export function calcularProximoIdSequencial(
  ultimoId: unknown,
  registros: readonly FirestoreEntity[],
): number {
  const maiorIdAtual = registros.reduce((maiorId, registro) => {
    const id = Number(registro.id);
    return Number.isSafeInteger(id) && id > 0 ? Math.max(maiorId, id) : maiorId;
  }, 0);
  const idSequencia = Number(ultimoId);
  const sequenciaValida =
    Number.isSafeInteger(idSequencia) && idSequencia > 0 ? idSequencia : 0;
  const proximoId = Math.max(sequenciaValida, maiorIdAtual) + 1;

  if (!Number.isSafeInteger(proximoId)) {
    throw new Error('A sequência de cadastro excedeu o limite de IDs numéricos seguros.');
  }

  return proximoId;
}

interface FirestoreCollectionRepositoryOptions {
  mergeExisting?: (record: DocumentData, existing: DocumentData) => DocumentData;
  validateDelete?: (existing: DocumentData) => void;
}

export class FirestoreCollectionRepository<T extends FirestoreEntity> {
  readonly records = signal<T[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor(
    private readonly firebase: FirebaseClientService,
    private readonly collectionName: string,
    private readonly decode: (snapshot: QueryDocumentSnapshot<DocumentData>) => T,
    private readonly encode: (record: T) => DocumentData,
    private readonly withId: (record: T, id: number) => T,
    private readonly options: FirestoreCollectionRepositoryOptions = {},
  ) {
    effect((onCleanup) => {
      if (!firebase.configured) {
        this.loading.set(false);
        this.error.set('Configure o Firebase em src/environments/environment.ts.');
        return;
      }

      if (!firebase.authReady()) {
        this.loading.set(true);
        return;
      }

      if (!firebase.currentUser()) {
        this.records.set([]);
        this.loading.set(false);
        this.error.set('Entre com uma conta Firebase para carregar os dados.');
        return;
      }

      this.loading.set(true);
      this.error.set('');
      const unsubscribe = onSnapshot(
        collection(firebase.requireFirestore(), this.collectionName),
        (snapshot) => {
          try {
            this.records.set(snapshot.docs.map((document) => this.decode(document)));
            this.loading.set(false);
          } catch (error: unknown) {
            this.error.set(
              error instanceof Error
                ? error.message
                : 'Os dados recebidos do Firestore são inválidos.',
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

  async salvar(record: T, preparar?: (assignedRecord: T) => Promise<T>): Promise<T> {
    if (this.loading()) {
      throw new Error('Aguarde o carregamento da coleção antes de salvar.');
    }

    if (!this.firebase.requireAuth().currentUser) {
      throw new Error('Entre com uma conta Firebase antes de salvar dados.');
    }

    const atual = this.records().some((item) => item.id === record.id);
    const firestore = this.firebase.requireFirestore();
    const assigned = atual ? record : await this.atribuirId(record, firestore);
    const salvo = preparar ? await preparar(assigned) : assigned;
    const reference = doc(collection(firestore, this.collectionName), String(salvo.id));
    const mergeExisting = this.options.mergeExisting;
    if (mergeExisting) {
      await runTransaction(firestore, async (transaction) => {
        const snapshot = await transaction.get(reference);
        const encoded = this.encode(salvo);
        transaction.set(
          reference,
          snapshot.exists() ? mergeExisting(encoded, snapshot.data()) : encoded,
        );
      });
    } else {
      await setDoc(reference, this.encode(salvo));
    }
    this.records.update((records) =>
      records.some((item) => item.id === salvo.id)
        ? records.map((item) => (item.id === salvo.id ? salvo : item))
        : [...records, salvo],
    );
    return salvo;
  }

  async excluir(id: number | string): Promise<void> {
    if (!this.firebase.requireAuth().currentUser) {
      throw new Error('Entre com uma conta Firebase antes de excluir dados.');
    }

    const reference = doc(
      collection(this.firebase.requireFirestore(), this.collectionName),
      String(id),
    );
    const validateDelete = this.options.validateDelete;
    if (validateDelete) {
      await runTransaction(this.firebase.requireFirestore(), async (transaction) => {
        const snapshot = await transaction.get(reference);
        if (snapshot.exists()) {
          validateDelete(snapshot.data());
          transaction.delete(reference);
        }
      });
    } else {
      await deleteDoc(reference);
    }
    this.records.update((records) => records.filter((record) => record.id !== id));
  }

  private async atribuirId(
    record: T,
    firestore: NonNullable<FirebaseClientService['firestore']>,
  ): Promise<T> {
    const sequence = doc(firestore, 'erp_sequences', this.collectionName);
    const id = await runTransaction(firestore, async (transaction) => {
      const snapshot = await transaction.get(sequence);
      const proximoId = calcularProximoIdSequencial(
        snapshot.data()?.['ultimoId'],
        this.records(),
      );
      transaction.set(sequence, { ultimoId: proximoId });
      return proximoId;
    });
    return this.withId(record, id);
  }
}
