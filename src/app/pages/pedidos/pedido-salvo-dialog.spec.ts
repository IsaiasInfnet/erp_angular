import { ComponentFixture, TestBed } from '@angular/core/testing';
import { registerLocaleData } from '@angular/common';
import localePtBr from '@angular/common/locales/pt';
import { Pedidos } from './pedidos';
import { configurarPedidosTeste } from './pedidosTeste.fixture';

registerLocaleData(localePtBr, 'pt-BR');

describe('Saved order item grid', () => {
  let component: Pedidos;
  let fixture: ComponentFixture<Pedidos>;

  beforeEach(async () => {
    ({ component, fixture } = await configurarPedidosTeste());
  });

  it('shows the saved order item grid and closes the order form', async () => {
    fixture.detectChanges();
    component.novoPedido();
    component.pedidoForm.patchValue({ clienteId: 1 });
    fixture.detectChanges();

    const formPedido = fixture.nativeElement.querySelector(
      '.pedido-form',
    ) as HTMLFormElement | null;
    expect(formPedido).not.toBeNull();
    formPedido?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    fixture.detectChanges();

    const gradeItens = fixture.nativeElement.querySelector(
      '.itens-panel app-pedido-itens-grid',
    ) as HTMLElement | null;

    expect(component.pedidoSelecionado()).not.toBeNull();
    expect(component.fichaVisivel()).toBe(false);
    expect(gradeItens).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ficha-panel')).toBeNull();
    expect(fixture.nativeElement.querySelector('.pedido-salvo-dialog')).toBeNull();
  });
});
