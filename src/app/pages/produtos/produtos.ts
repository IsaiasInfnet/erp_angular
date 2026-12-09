import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AgGridAngular } from 'ag-grid-angular';
import type { ColDef, GetRowIdParams, GridApi } from 'ag-grid-community';
import { themeQuartz } from '../../ag-grid-setup';
import { Produto } from '../../models/produtos.model';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';
import { FuncoesComum } from '../../shared/funcoes_comum';
import { firebaseErrorMessage } from '../../shared/firebase-error';
import { gridRowActions } from '../../shared/grid-row-actions';

type ProdutosGridApi = Pick<
  GridApi<Produto>,
  'setGridOption' | 'applyTransaction' | 'getRowNode'
>;

type ModoProduto = 'inserir' | 'alterar';

@Component({
  selector: 'app-produtos',
  imports: [AgGridAngular, ReactiveFormsModule],
  templateUrl: './produtos.html',
  styleUrl: './produtos.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Produtos {
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly formBuilder = inject(FormBuilder).nonNullable;
  readonly catalogoProdutos = inject(ProdutosCatalogoService);
  private readonly funcoesComum = inject(FuncoesComum);
  private requisicaoImagem = 0;

  readonly gridTheme = themeQuartz;
  readonly produtosGrid = this.catalogoProdutos.produtos;
  readonly produtoSelecionado = signal<Produto | null>(null);
  readonly fichaVisivel = signal(false);
  readonly imagemAtual = signal('/images/horti_fruit.png');
  readonly erroImagem = signal('');
  readonly erroPersistencia = signal('');
  readonly selecaoLinha = { mode: 'singleRow' as const };

  readonly modoProduto = signal<ModoProduto>('inserir');

  readonly obterIdLinha = (params: GetRowIdParams<Produto>): string =>
    String(params.data.id);

  readonly colunasProdutos: ColDef<Produto>[] = [
    {
      field: 'id',
      headerName: 'ID',
      sort: 'asc',
      comparator: (valorA, valorB) => Number(valorA) - Number(valorB),
    },
    { field: 'nome', headerName: 'Produto' },
    {
      field: 'preco',
      headerName: 'Preço (R$)',
      valueFormatter: (params) =>
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          Number(params.value),
        ),
    },
    {
      field: 'precoCusto',
      headerName: 'Preço Custo (R$)',
      valueFormatter: (params) =>
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          Number(params.value),
        ),
    },
    { field: 'unidade', headerName: 'Unidade' },
    { field: 'fabr', headerName: 'Fabricante' },
    { field: 'estoque', headerName: 'Estoque' },
    { field: 'estoqueReservado', headerName: 'Reservado' },
    {
      headerName: 'Disponível',
      valueGetter: ({ data }) => (data ? data.estoque - data.estoqueReservado : 0),
    },
    gridRowActions<Produto>(
      'produto',
      (produto) => this.selecionarProduto(produto),
      (produto) => this.confirmarExclusaoProduto(produto),
    ),
  ];

  readonly definicaoPadraoColunas: ColDef<Produto> = {
    sortable: true,
    filter: true,
    resizable: true,
    flex: 1,
    minWidth: 120,
  };

  readonly unidades = ['Un.', 'Kg', 'Lts', 'Pç'];
  private readonly gridApi = signal<ProdutosGridApi | null>(null);

  readonly produtosForm = this.formBuilder.group({
    id: [''],
    descricao: [''],
    preco: ['', [Validators.required, Validators.min(0)]],
    precoCusto: ['0', Validators.min(0)],
    estoque: ['0', Validators.min(0)],
    unidade: [''],
    fabr: ['0000000000', [Validators.maxLength(10), Validators.pattern(/^\d{0,10}$/)]],
    opcoes: this.formBuilder.array(this.unidades.map(() => false)),
  });

  constructor() {
    effect(() => {
      const produtos = this.produtosGrid();
      this.gridApi()?.setGridOption('rowData', produtos);

      // Atualiza a prévia do próximo ID na ficha sempre que a lista mudar em modo de inserção
      if (this.fichaVisivel() && this.modoProduto() === 'inserir') {
        this.produtosForm.controls.id.setValue(this.calcularProximoIdPrevisto());
      }
    });
  }

  aoIniciarGrid(api: ProdutosGridApi): void {
    this.gridApi.set(api);
    api.setGridOption('rowData', this.produtosGrid());
  }

  get opcoesFormArray(): FormArray {
    return this.produtosForm.controls.opcoes;
  }

  /**
   * Calcula a prévia visual do próximo ID com base nos registros carregados.
   * O ID definitivo continua sendo atribuído atomicamente pelo FirestoreCollectionRepository.
   */
  private calcularProximoIdPrevisto(): string {
    const maiorId = this.produtosGrid().reduce((maior, item) => {
      const idNumerico = Number(item.id);
      return Number.isFinite(idNumerico) ? Math.max(maior, idNumerico) : maior;
    }, 0);

    return String(maiorId + 1);
  }

  novoProduto(): void {
    this.requisicaoImagem += 1;

    this.modoProduto.set('inserir');
    this.produtoSelecionado.set(null);

    this.imagemAtual.set('/images/horti_fruit.png');
    this.erroImagem.set('');
    this.erroPersistencia.set('');

    this.produtosForm.reset({
      id: this.calcularProximoIdPrevisto(),
      descricao: '',
      preco: '',
      precoCusto: '0',
      estoque: '0',
      unidade: '',
      fabr: '0000000000',
      opcoes: this.unidades.map(() => false),
    });

    this.fichaVisivel.set(true);
  }

  selecionarProduto(produto: Produto | undefined): void {
    if (!produto) {
      return;
    }

    this.requisicaoImagem += 1;

    this.modoProduto.set('alterar');
    this.produtoSelecionado.set(produto);

    this.imagemAtual.set(produto.imagemUrl);
    this.erroImagem.set('');
    this.erroPersistencia.set('');

    this.produtosForm.patchValue({
      id: String(produto.id),
      descricao: produto.nome,
      preco: String(produto.preco),
      precoCusto: String(produto.precoCusto),
      unidade: String(produto.unidade),
      estoque: String(produto.estoque),
      fabr: String(produto.fabr || '0000000000'),
    });

    this.opcoesFormArray.controls.forEach((controle, indice) => {
      controle.setValue(produto.unidade === this.unidades[indice]);
    });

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

  async produtos(): Promise<void> {
    if (this.produtosForm.invalid) {
      this.produtosForm.markAllAsTouched();
      return;
    }

    const modo = this.modoProduto();
    const selecionado = this.produtoSelecionado();

    if (modo === 'alterar' && !selecionado) {
      this.erroPersistencia.set(
        'Selecione um produto antes de realizar a alteração.',
      );
      return;
    }

    if (modo === 'inserir' && selecionado !== null) {
      this.erroPersistencia.set(
        'Existe um produto selecionado. Abra novamente a opção Novo produto.',
      );
      return;
    }

    const dados = this.produtosForm.getRawValue();

    if (
      modo === 'alterar' &&
      selecionado &&
      Number(dados.estoque) < selecionado.estoqueReservado
    ) {
      this.erroPersistencia.set(
        `O estoque não pode ser menor que as ${selecionado.estoqueReservado} unidades reservadas.`,
      );
      return;
    }

    const unidadesSelecionadas = dados.opcoes
      .map((marcado, indice) => (marcado ? this.unidades[indice] : null))
      .filter((valor): valor is string => valor !== null);

    const unidade =
      unidadesSelecionadas.length > 0
        ? unidadesSelecionadas.join(', ')
        : dados.unidade;

    const produtoExistente = modo === 'alterar' ? selecionado : null;

    // Na inclusão, envia id = '' para que o FirestoreCollectionRepository atribua o ID oficial
    const produto = new Produto(
      modo === 'alterar' ? (produtoExistente?.id ?? '') : '',
      dados.descricao,
      Number(dados.preco),
      Number(dados.precoCusto),
      Number(dados.estoque),
      unidade,
      dados.fabr.padStart(10, '0'),
      this.imagemAtual(),
      produtoExistente?.estoqueReservado ?? 0,
    );

    this.erroPersistencia.set('');

    try {
      const salvo: Produto = await this.catalogoProdutos.salvar(produto);

      // Garante a exibição imediata na grid caso o snapshot do repositório ainda não tenha refletido
      const jaExisteNaGrid = Boolean(this.gridApi()?.getRowNode(String(salvo.id)));
      if (!jaExisteNaGrid) {
        this.gridApi()?.applyTransaction({ add: [salvo] });
      } else if (modo === 'alterar') {
        this.gridApi()?.applyTransaction({ update: [salvo] });
      }

      if (modo === 'inserir') {
        this.novoProduto();
      } else {
        this.produtoSelecionado.set(salvo);
        this.modoProduto.set('alterar');
      }
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
    }
  }

  async confirmarExclusaoProduto(produto: Produto): Promise<void> {
    if (globalThis.confirm('Deseja excluir o item?')) {
      await this.excluirProduto(produto);
    }
  }

  async excluirProduto(produto: Produto | null = this.produtoSelecionado()): Promise<void> {
    if (!produto) {
      return;
    }

    if (produto.estoqueReservado > 0) {
      this.erroPersistencia.set(
        'Não é possível excluir um produto que possui quantidade reservada em pedidos.',
      );
      return;
    }

    this.erroPersistencia.set('');
    try {
      await this.catalogoProdutos.excluir(produto.id);
      if (this.produtoSelecionado()?.id === produto.id) {
        this.fecharFicha();
      }
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
    }
  }

  cancelar(): void {
    this.fecharFicha();
  }

  fecharFicha(): void {
    this.requisicaoImagem += 1;
    this.fichaVisivel.set(false);
    this.produtoSelecionado.set(null);
    this.imagemAtual.set('/images/horti_fruit.png');
    this.erroImagem.set('');
    this.produtosForm.reset();
  }
}