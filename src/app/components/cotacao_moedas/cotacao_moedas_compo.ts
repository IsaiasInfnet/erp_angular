
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CotacaoMoedasService, CotacaoMoeda } from '../../services/cotacao_moeda_service';

@Component({
  selector: 'app-cotacao-moedas',
  imports: [],
  templateUrl: './cotacao_moedas_compo.html',
  styleUrl: './cotacao_moedas_compo.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CotacaoMoedasCompo implements OnInit {
  private readonly cotacaoService = inject(CotacaoMoedasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly moedas = [
    { codigo: 'USDBRL', nome: 'Dólar americano', simbolo: '🇺🇸' },
    { codigo: 'EURBRL', nome: 'Euro', simbolo: '🇪🇺' },
    { codigo: 'ARSBRL', nome: 'Peso argentino', simbolo: '🇦🇷' },
    { codigo: 'PYGBRL', nome: 'Guarani paraguaio', simbolo: '🇵🇾' },
  ] as const;
  readonly cotacoes = signal<Record<string, CotacaoMoeda>>({});
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly cotacoesVisiveis = computed(() => {
    const cotacoes = this.cotacoes();
    return this.moedas.flatMap((moeda) => {
      const cotacao = cotacoes[moeda.codigo];
      return cotacao ? [{ ...moeda, cotacao }] : [];
    });
  });

  ngOnInit(): void {
    if (this.isBrowser) {
      this.consultar();
    }
  }

  consultar(): void {
    this.carregando.set(true);
    this.erro.set(null);

    this.cotacaoService
      .consultarCotacoes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (dados) => {
        if (!dados || Object.keys(dados).length === 0) {
          this.erro.set('O serviço não retornou cotações disponíveis.');
          this.carregando.set(false);
          return;
        }

        this.cotacoes.set(dados);
        this.carregando.set(false);
      },
      error: (_erro: unknown) => {
        this.erro.set(
          'Não foi possível consultar as cotações. Tente novamente.',
        );
        this.carregando.set(false);
      },
    });
  }

  formatarValor(valor?: string): string {
    const numero = Number(valor);
    if (!valor || !Number.isFinite(numero)) {
      return '--';
    }

    return numero.toLocaleString('pt-BR', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
  }
}
