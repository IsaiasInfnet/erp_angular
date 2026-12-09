import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Signal, WritableSignal, signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Produto } from '../../models/produtos.model';
import { ProdutosCatalogoService } from '../../services/produtos-catalogo.service';
import { Produtos } from './produtos';

describe('Produtos', () => {
  let component: Produtos;
  let fixture: ComponentFixture<Produtos>;
  let produtos: WritableSignal<Produto[]>;

  let catalogoProdutos: {
    produtos: Signal<Produto[]>;
    loading: Signal<boolean>;
    error: Signal<string>;
    salvar: (produto: Produto) => Promise<Produto>;
    excluir: (id: number) => Promise<void>;
  };

  beforeEach(async () => {
    produtos = signal<Produto[]>([]);
    catalogoProdutos = {
      produtos: produtos.asReadonly(),
      loading: signal(false).asReadonly(),
      error: signal('').asReadonly(),
      salvar: async (produto: Produto) => {
        const id =
          produto.id ||
          String(
            produtos().reduce(
              (maiorId, atual) => Math.max(maiorId, Number(atual.id)),
              0,
            ) + 1,
          );
        const salvo = new Produto(
          id,
          produto.nome,
          produto.preco,
          produto.precoCusto,
          produto.estoque,
          produto.unidade,
          produto.fabr,
          produto.imagemUrl,
          produto.estoqueReservado,
        );
        produtos.update((atuais) =>
          atuais.some((atual) => atual.id === salvo.id)
            ? atuais.map((atual) => (atual.id === salvo.id ? salvo : atual))
            : [...atuais, salvo],
        );
        return salvo;
      },
      excluir: async (id: string | number) =>
        produtos.update((atuais) =>
          atuais.filter((atual) => atual.id !== String(id)),
        ),
    };

    await TestBed.configureTestingModule({
      imports: [Produtos],
      providers: [{ provide: ProdutosCatalogoService, useValue: catalogoProdutos }],
    }).compileComponents();

    fixture = TestBed.createComponent(Produtos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should add the submitted product model to the grid', async () => {
    component.novoProduto();
    expect(component.produtosForm.controls.id.value).toBe('1');

    component.produtosForm.patchValue({
      descricao: 'Banana',
      preco: '4.5',
      precoCusto: '3.0',
      unidade: 'Kilogramas',
      fabr: '0000000001',
      estoque: '12',
    });

    await component.produtos();

    expect(component.produtosGrid()[0]).toMatchObject({
      id: '1',
      nome: 'Banana',
      preco: 4.5,
      precoCusto: 3.0,
      unidade: 'Kilogramas',
      fabr: '0000000001',
      estoque: 12,
    });

    expect(component.colunasProdutos.map(({ field, headerName }) => field ?? headerName)).toEqual([
      'id',
      'nome',
      'preco',
      'precoCusto',
      'unidade',
      'fabr',
      'estoque',
      'estoqueReservado',
      'Disponível',
      'Ações',
    ]);
  });

  it('should prepare a fresh insertion after saving a new product', async () => {
    component.novoProduto();
    expect(component.produtosForm.controls.id.value).toBe('1');

    component.produtosForm.patchValue({
      descricao: 'Banana',
      preco: '4.5',
      precoCusto: '3.0',
      estoque: '12',
    });

    await component.produtos();

    expect(component.modoProduto()).toBe('inserir');
    expect(component.produtoSelecionado()).toBeNull();
    expect(component.produtosForm.controls.id.value).toBe('2');
    expect(component.produtosForm.controls.descricao.value).toBe('');

    component.produtosForm.patchValue({
      descricao: 'Maçã',
      preco: '5',
      precoCusto: '3.5',
      estoque: '8',
    });
    await component.produtos();

    expect(component.produtosGrid()).toHaveLength(2);
    expect(component.produtosGrid().map(({ id }) => id)).toEqual(['1', '2']);
    expect(component.produtosGrid().map(({ nome }) => nome)).toEqual(['Banana', 'Maçã']);
  });

  it('should preserve reserved stock when editing and prevent reducing stock below reservations', async () => {
    const produto = new Produto('4', 'Maçã', 5, 3, 10, 'Kg', '0000000001', undefined, 3);
    produtos.set([produto]);
    component.selecionarProduto(produto);
    expect(component.produtosForm.controls.id.value).toBe('4');

    component.produtosForm.controls.estoque.setValue('2');

    await component.produtos();

    expect(component.erroPersistencia()).toContain('3 unidades reservadas');
    expect(produtos()[0].estoque).toBe(10);

    component.produtosForm.controls.estoque.setValue('10');
    await component.produtos();
    expect(produtos()[0].estoqueReservado).toBe(3);
  });

  it('should pad a short manufacturer code to 10 digits before saving', async () => {
    component.novoProduto();
    component.produtosForm.patchValue({
      descricao: 'Maçã',
      preco: '12.54',
      fabr: '0',
    });

    await component.produtos();

    expect(component.produtosGrid()[0].fabr).toBe('0000000000');
  });

  it('should default an empty manufacturer code to 10 zeros', async () => {
    component.novoProduto();
    component.produtosForm.patchValue({
      descricao: 'Pera',
      preco: '8.5',
      fabr: '',
    });

    await component.produtos();

    expect(component.produtosGrid()[0].fabr).toBe('0000000000');
  });

  it('should reveal the form only for a new or selected product and update that row', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    component.novoProduto();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();

    component.produtosForm.patchValue({
      descricao: 'Banana',
      preco: '4.5',
      precoCusto: '3.0',
      unidade: 'Kilogramas',
      fabr: '0000000001',
      estoque: '12',
    });
    await component.produtos();
    component.fecharFicha();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();

    component.selecionarProduto(component.produtosGrid()[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#produto') as HTMLInputElement).value)
      .toBe('Banana');

    component.produtosForm.controls.preco.setValue('5');
    await component.produtos();

    expect(component.produtosGrid()).toHaveLength(1);
    expect(component.produtosGrid()[0].preco).toBe(5);
  });

  it('should preview and save a selected PNG image on the product model', async () => {
    fixture.detectChanges();
    component.novoProduto();
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('.entrada-imagem') as HTMLInputElement;
    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'produto.png', {
      type: 'image/png',
    });
    Object.defineProperty(input, 'files', { configurable: true, value: [arquivo] });
    input.dispatchEvent(new Event('change'));

    await vi.waitFor(() => {
      expect(component.imagemAtual()).toContain('data:image/png;base64,');
    });

    component.produtosForm.controls.preco.setValue('9.5');
    const imagemSalva = component.imagemAtual();
    await component.produtos();

    expect(component.produtosGrid()[0].imagemUrl).toBe(imagemSalva);
  });

  it('should save a new product with an unassigned ID', async () => {
    const salvarSpy = vi.spyOn(catalogoProdutos, 'salvar');
    component.novoProduto();
    component.produtosForm.patchValue({
      descricao: 'Laranja',
      preco: '5',
      precoCusto: '3',
      estoque: '20',
      fabr: '123',
    });

    await component.produtos();

    expect(salvarSpy).toHaveBeenCalledTimes(1);
    expect(salvarSpy.mock.calls[0][0].id).toBe('');
  });
});