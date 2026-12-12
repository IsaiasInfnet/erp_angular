import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CotacaoMoedasCompo } from './cotacao_moedas_compo';

@Component({
  selector: 'app-panel-moedas',
  imports: [CotacaoMoedasCompo],
  template: `
    <section class="panel-moedas" aria-label="Painel de moedas">
      <app-cotacao-moedas />
    </section>
  `,
  styles: `
    .panel-moedas {
      margin-top: 1.25rem;
      padding: 0.5rem;
      border: 1px solid rgb(255 255 255 / 20%);
      border-radius: 0.9rem;
      background: rgb(255 255 255 / 10%);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelMoedas {}
