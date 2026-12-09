import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FuncoesComum {
  private readonly tamanhoMaximoImagem = 5 * 1024 * 1024;

  lerImagemPng(arquivo: File): Promise<string> {
    const pngValido = arquivo.type === 'image/png'
      || (arquivo.type === '' && /\.png$/i.test(arquivo.name));
    if (!pngValido) {
      return Promise.reject(new Error('Selecione um arquivo PNG.'));
    }

    if (arquivo.size > this.tamanhoMaximoImagem) {
      return Promise.reject(new Error('A imagem deve ter no máximo 5 MB.'));
    }

    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => {
        if (typeof leitor.result !== 'string') {
          reject(new Error('Não foi possível carregar a imagem selecionada.'));
          return;
        }

        resolve(leitor.result);
      };
      leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
      leitor.readAsDataURL(arquivo);
    });
  }

  
}
