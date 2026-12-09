import { Injectable, inject } from '@angular/core';
import { deleteObject, getDownloadURL, ref, uploadString } from 'firebase/storage';
import { FirebaseClientService } from './firebase-client.service';

@Injectable({ providedIn: 'root' })
export class FirebaseStorageService {
  private readonly firebase = inject(FirebaseClientService);

  async persistirImagem(colecao: string, id: number | string, imagemUrl: string): Promise<string> {
    if (!imagemUrl.startsWith('data:image/png;base64,')) {
      return imagemUrl;
    }

    const referencia = ref(this.firebase.requireStorage(), `erp/${colecao}/${id}.png`);
    await uploadString(referencia, imagemUrl, 'data_url', { contentType: 'image/png' });
    return getDownloadURL(referencia);
  }

  async excluirImagem(imagemUrl: string): Promise<void> {
    if (!imagemUrl.startsWith('https://firebasestorage.googleapis.com/')) {
      return;
    }

    await deleteObject(ref(this.firebase.requireStorage(), imagemUrl));
  }
}
