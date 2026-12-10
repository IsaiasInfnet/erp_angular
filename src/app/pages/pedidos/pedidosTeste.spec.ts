import { ComponentFixture, TestBed } from '@angular/core/testing';
import { registerLocaleData } from '@angular/common';
import localePtBr from '@angular/common/locales/pt';
import { Cliente } from '../../models/clientes.model';
import { ItensPedido } from '../../models/itensped.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { Pedidos } from './pedidos';
import { configurarPedidosTeste } from './pedidosTeste.fixture';
import { vi } from 'vitest';

registerLocaleData(localePtBr, 'pt-BR');

describe('Pedidos - pedidosTeste', () => {
  let component: Pedidos;
  let fixture: ComponentFixture<Pedidos>;

  beforeEach(async () => {
    ({ component, fixture } = await configurarPedidosTeste());
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show registered customers and link the selected customer', async () => {
    const cliente = new Cliente(
      1,
      'Ana Silva',
      'ana@example.com',
      '(11) 99999-9999',
      '',
      'Pessoa Física',
      new Date(),
    );
    await TestBed.inject(ClientesCatalogoService).salvar(cliente);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    component.novoPedido();
    fixture.detectChanges();

    const dataEmis = component.pedidoForm.controls.dataEmis.value;
    expect(dataEmis).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    expect(fixture.nativeElement.querySelector('#dataAtual')).toBeNull();
    expect((fixture.nativeElement.querySelector('#dataEmis') as HTMLInputElement).placeholder)
      .toBe('dd/mm/aaaa hh:mm');

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.textContent?.trim())).toContain(
      'Ana Silva — ana@example.com',
    );
    component.pedidoForm.controls.valorPedido.setValue(150.25);
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));

    expect(component.pedidoForm.controls.clienteId.value).toBe(cliente.id);

    await component.vincularCliente();

    expect(component.clienteVinculado()).toEqual(cliente);
    const [data, horario] = dataEmis.split(' ');
    const [dia, mes, ano] = data.split('/').map(Number);
    const [hora, minuto] = horario.split(':').map(Number);
    const emissaoSalva = component.pedidosGrid()[0].dataEmis;
    expect(component.pedidosGrid()[0]).toMatchObject({
      id: 1,
      clienteId: cliente.id,
      valorPedido: 150.25,
    });
    expect(emissaoSalva.getFullYear()).toBe(ano);
    expect(emissaoSalva.getMonth() + 1).toBe(mes);
    expect(emissaoSalva.getDate()).toBe(dia);
    expect(emissaoSalva.getHours()).toBe(hora);
    expect(emissaoSalva.getMinutes()).toBe(minuto);
    expect(component.colunasPedidos.map(({ field }) => field)).toEqual([
      'id',
      'clienteId',
      'valorPedido',
      'dataEmis',
      undefined,
    ]);
  });

  it('should open the order form when an existing order is selected', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1, valorPedido: 45 });
    await component.vincularCliente();
    const pedido = component.pedidosGrid()[0];
    component.fecharFicha();

    component.selecionarPedido(pedido);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(component.pedidoForm.controls.clienteId.value).toBe(pedido.clienteId);
    expect(component.pedidoForm.controls.dataEmis.value)
      .toBe(component.formatarDataEmissao(pedido.dataEmis));

    component.pedidoForm.controls.valorPedido.setValue(60);
    await component.vincularCliente();
    expect(component.pedidosGrid()).toHaveLength(1);
    expect(component.pedidosGrid()[0]).toMatchObject({ id: pedido.id, valorPedido: 60 });
    expect(component.catalogoPedidos.pedidoSelecionadoId()).toBe(pedido.id);
  });

  it('should clear the selected-order signal when starting a new order', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    expect(component.catalogoPedidos.pedidoSelecionadoId()).toBe(1);

    component.novoPedido();

    expect(component.pedidoSelecionado()).toBeNull();
    expect(component.catalogoPedidos.pedidoSelecionadoId()).toBeNull();
  });

  it('should format the emission date and time as dd/MM/yyyy HH:mm', () => {
    const data = new Date(2026, 11, 4, 17, 6);
    expect(component.formatarDataEmissao(data)).toBe('04/12/2026 17:06');
  });

  it('should delete an order together with its items and clear selection', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    await component.vincularCliente();
    const pedido = component.pedidoSelecionado();
    if (!pedido) {
      throw new Error('The order was not created.');
    }
    await component.catalogoPedidos.salvarItemPedido(
      new ItensPedido(0, pedido.id, 12, 1, 5, 5, 0, pedido.clienteId),
    );

    await component.excluirPedido();

    expect(component.pedidosGrid()).toEqual([]);
    expect(component.catalogoPedidos.itensPedidos()).toEqual([]);
    expect(component.catalogoPedidos.pedidoSelecionadoId()).toBeNull();
    expect(component.pedidoSelecionado()).toBeNull();
  });

  it('should restore the selected order and its items when entering the page again', async () => {
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1, valorPedido: 45 });
    await component.vincularCliente();
    const pedido = component.pedidoSelecionado();
    if (!pedido) {
      throw new Error('The order was not created.');
    }

    const item = new ItensPedido(1, pedido.id, 12, 2, 10, 20, 0, pedido.clienteId);
    const itemSalvo = await component.catalogoPedidos.salvarItemPedido(item);

    fixture.destroy();
    fixture = TestBed.createComponent(Pedidos);
    component = fixture.componentInstance;
    await fixture.whenStable();

    expect(component.pedidosGrid()).toEqual([pedido]);
    expect(component.catalogoPedidos.itensPedidos()).toEqual([itemSalvo]);
    expect(component.pedidoSelecionado()).toEqual(pedido);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(`Itens do pedido #${pedido.id}`);
    expect(fixture.nativeElement.textContent).toContain('1 item cadastrado');
  });

  it('should resize the pedido grid using accessible keyboard controls', () => {
    component.alturaGridPedidos.set(125);

    component.redimensionarPeloTeclado(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(component.alturaGridPedidos()).toBe(141);

    component.redimensionarPeloTeclado(new KeyboardEvent('keydown', { key: 'End' }));
    expect(component.alturaGridPedidos()).toBe(component.alturaMaximaGridPedidos());

    component.redimensionarPeloTeclado(new KeyboardEvent('keydown', { key: 'Home' }));
    expect(component.alturaGridPedidos()).toBe(125);
  });

  it('should resize the pedido grid using pointer controls', () => {
    const separator = {
      setPointerCapture: vi.fn(),
      hasPointerCapture: vi.fn(() => true),
      releasePointerCapture: vi.fn(),
    };
    const createPointerEvent = (clientY: number): PointerEvent =>
      ({
        button: 0,
        clientY,
        pointerId: 7,
        currentTarget: separator,
        preventDefault: vi.fn(),
      }) as unknown as PointerEvent;

    component.alturaGridPedidos.set(200);
    component.iniciarRedimensionamento(createPointerEvent(100));
    component.redimensionarGrades(createPointerEvent(135));

    expect(component.alturaGridPedidos()).toBe(235);
    expect(separator.setPointerCapture).toHaveBeenCalledWith(7);

    component.finalizarRedimensionamento(createPointerEvent(135));

    expect(separator.releasePointerCapture).toHaveBeenCalledWith(7);
  });

  it('should show a validation error when no customer is selected', async () => {
    await TestBed.inject(ClientesCatalogoService).salvar(
      new Cliente(1, 'Ana Silva', 'ana@example.com', '', '', '', new Date()),
    );
    component.novoPedido();
    fixture.detectChanges();

    await component.vincularCliente();
    fixture.detectChanges();

    expect(component.pedidoForm.controls.clienteId.touched).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Selecione um cliente da lista.');
  });
});
