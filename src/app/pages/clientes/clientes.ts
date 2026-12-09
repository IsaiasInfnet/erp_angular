import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AgGridAngular } from 'ag-grid-angular';
import type { ColDef } from 'ag-grid-community';
import { themeQuartz } from '../../ag-grid-setup';
import { Cliente } from '../../models/clientes.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { FuncoesComum } from '../../shared/funcoes_comum';
import { firebaseErrorMessage } from '../../shared/firebase-error';
import { gridRowActions } from '../../shared/grid-row-actions';

@Component({
  selector: 'app-clientes',
  imports: [AgGridAngular, ReactiveFormsModule],
  templateUrl: './clientes.html',
  styleUrl: './clientes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Clientes {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  readonly catalogoClientes = inject(ClientesCatalogoService);
  private readonly funcoesComum = inject(FuncoesComum);
  private requisicaoImagem = 0;

  readonly gridTheme = themeQuartz;
  readonly clientesGrid = this.catalogoClientes.clientes;
  readonly termoBusca = signal('');
  readonly clientesFiltrados = computed(() => {
    const termo = this.normalizarBusca(this.termoBusca());
    if (!termo) {
      return this.clientesGrid();
    }

    return this.clientesGrid().filter((cliente) =>
      [
        cliente.id,
        cliente.nome,
        cliente.email,
        cliente.telefone,
        cliente.cpf,
      ].some((valor) => this.normalizarBusca(String(valor)).includes(termo)),
    );
  });
  readonly clienteSelecionado = signal<Cliente | null>(null);
  readonly fichaVisivel = signal(false);
  readonly imagemAtual = signal('/images/profess_isaias.png');
  readonly erroImagem = signal('');
  readonly erroPersistencia = signal('');
  readonly selecaoLinha = { mode: 'singleRow' as const };
  readonly colunasClientes: ColDef<Cliente>[] = [
    { field: 'id', headerName: 'ID' },
    { field: 'nome', headerName: 'Nome do cliente' },
    { field: 'email', headerName: 'E-mail' },
    { field: 'telefone', headerName: 'Telefone' },
    gridRowActions<Cliente>(
      'cliente',
      (cliente) => this.selecionarCliente(cliente),
      (cliente) => this.confirmarExclusaoCliente(cliente),
    ),
  ];
  readonly definicaoPadraoColunas: ColDef<Cliente> = {
    sortable: true,
    filter: true,
    resizable: true,
    flex: 1,
    minWidth: 120,
  };

  readonly clientesForm = this.formBuilder.group({
    nome: [''],
    email: [''],
    telefone: [''],
  });

  atualizarBusca(event: Event): void {
    this.termoBusca.set((event.currentTarget as HTMLInputElement).value);
  }

  novoCliente(): void {
    this.requisicaoImagem += 1;
    this.clienteSelecionado.set(null);
    this.imagemAtual.set('/images/profess_isaias.png');
    this.erroImagem.set('');
    this.clientesForm.reset();
    this.fichaVisivel.set(true);
  }

  selecionarCliente(cliente: Cliente | undefined): void {
    if (!cliente) {
      return;
    }

    this.requisicaoImagem += 1;
    this.clienteSelecionado.set(cliente);
    this.clientesForm.setValue({
      nome: cliente.nome,
      email: cliente.email,
      telefone: this.aplicarMascaraTelefone(cliente.telefone),
    });
    this.imagemAtual.set(cliente.imagemUrl);
    this.erroImagem.set('');
    this.fichaVisivel.set(true);
  }

  atualizarImagem(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) {
      return;
    }

    const requisicaoAtual = ++this.requisicaoImagem;
    this.erroImagem.set('');
    input.value = '';

    void this.funcoesComum.lerImagemPng(arquivo).then(
      (imagem) => {
        if (requisicaoAtual === this.requisicaoImagem) {
          this.imagemAtual.set(imagem);
        }
      },
      (erro: unknown) => {
        if (requisicaoAtual === this.requisicaoImagem) {
          this.erroImagem.set(
            erro instanceof Error ? erro.message : 'Não foi possível carregar a imagem.',
          );
        }
      },
    );
  }

  formatarTelefone(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const digitsBeforeCursor = input.value
      .slice(0, input.selectionStart ?? input.value.length)
      .replace(/\D/g, '').length;
    const hasCountryPrefix = input.value.startsWith('+55');
    const localDigitsBeforeCursor = Math.max(
      0,
      digitsBeforeCursor - (hasCountryPrefix ? 2 : 0),
    );
    const telefone = this.aplicarMascaraTelefone(input.value);

    input.value = telefone;
    this.clientesForm.controls.telefone.setValue(telefone, { emitEvent: false });

    const cursorPosition = this.posicaoTelefone(telefone, localDigitsBeforeCursor);
    input.setSelectionRange(cursorPosition, cursorPosition);
  }

  async clientes(): Promise<void> {
    const telefone = this.aplicarMascaraTelefone(this.clientesForm.controls.telefone.value);
    this.clientesForm.controls.telefone.setValue(telefone);
    const dados = this.clientesForm.getRawValue();
    const selecionado = this.clienteSelecionado();
    const cliente = new Cliente(
        selecionado?.id ?? 0,
        dados.nome,
        dados.email,
        dados.telefone,
        selecionado?.cpf ?? '',
        selecionado?.kind ?? '',
        selecionado?.dataInsert ?? new Date(),
        this.imagemAtual(),
      );

    this.erroPersistencia.set('');
    try {
      const salvo = await this.catalogoClientes.salvar(cliente);
      this.clienteSelecionado.set(salvo);
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
    }
  }

  async confirmarExclusaoCliente(cliente: Cliente): Promise<void> {
    if (globalThis.confirm('Deseja excluir o item?')) {
      await this.excluirCliente(cliente);
    }
  }

  async excluirCliente(cliente: Cliente | null = this.clienteSelecionado()): Promise<void> {
    if (!cliente) {
      return;
    }

    this.erroPersistencia.set('');
    try {
      await this.catalogoClientes.excluir(cliente.id);
      if (this.clienteSelecionado()?.id === cliente.id) {
        this.fecharFicha();
      }
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
    }
  }

  fecharFicha(): void {
    this.requisicaoImagem += 1;
    this.fichaVisivel.set(false);
    this.clienteSelecionado.set(null);
    this.imagemAtual.set('/images/profess_isaias.png');
    this.erroImagem.set('');
    this.clientesForm.reset();
  }

  private aplicarMascaraTelefone(valor: string): string {
    let digitos = valor.replace(/\D/g, '');

    if (valor.startsWith('+55')) {
      digitos = digitos.slice(2);
    } else if (digitos.startsWith('55') && digitos.length > 11) {
      digitos = digitos.slice(2);
    }

    digitos = digitos.slice(0, 11);
    if (!digitos) {
      return '';
    }

    const ddd = digitos.slice(0, 2);
    if (digitos.length <= 2) {
      return `+55 (${ddd}${digitos.length === 2 ? ')' : ''}`;
    }

    const numero = digitos.slice(2);
    const tamanhoPrefixo = numero.startsWith('9') ? 5 : 4;
    const numeroFormatado = numero.length > tamanhoPrefixo
      ? `${numero.slice(0, tamanhoPrefixo)}-${numero.slice(tamanhoPrefixo)}`
      : numero;

    return `+55 (${ddd}) ${numeroFormatado}`;
  }

  private normalizarBusca(valor: string): string {
    return valor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('pt-BR')
      .trim();
  }

  private posicaoTelefone(valor: string, quantidadeDigitos: number): number {
    const inicioNumero = valor.startsWith('+55 (') ? 5 : 0;
    const totalDigitosLocais = valor.slice(inicioNumero).replace(/\D/g, '').length;

    if (quantidadeDigitos >= totalDigitosLocais) {
      return valor.length;
    }

    if (quantidadeDigitos === 0) {
      return inicioNumero;
    }

    let encontrados = 0;
    for (let indice = inicioNumero; indice < valor.length; indice += 1) {
      if (/\d/.test(valor[indice])) {
        encontrados += 1;
        if (encontrados === quantidadeDigitos) {
          return indice + 1;
        }
      }
    }

    return valor.length;
  }
}
