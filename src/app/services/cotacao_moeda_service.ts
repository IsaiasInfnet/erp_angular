import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CotacaoMoeda {
  code: string;
  codein: string;
  name: string;
  bid: string;
  ask: string;
  high: string;
  low: string;
  pctChange: string;
  create_date: string;
}

@Injectable({
  providedIn: 'root'
})
export class CotacaoMoedasService {

  private http = inject(HttpClient);

  private apiUrl =
    'https://economia.awesomeapi.com.br/json/last';

  consultarCotacoes(): Observable<Record<string, CotacaoMoeda>> {

    return this.http.get<Record<string, CotacaoMoeda>>(
      `${this.apiUrl}/USD-BRL,EUR-BRL,ARS-BRL,PYG-BRL`
    );
  }
}