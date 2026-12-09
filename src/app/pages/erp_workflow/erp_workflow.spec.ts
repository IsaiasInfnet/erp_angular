import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Cliente } from '../../models/clientes.model';
import { PedidoWorkflow } from '../../models/pedido-workflow.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { PedidosWorkflowService } from '../../services/pedidos-workflow.service';
import { ErpWorkflow } from './erp_workflow';

describe('ErpWorkflow', () => {
  let fixture: ComponentFixture<ErpWorkflow>;
  let workflowData: ReturnType<typeof signal<ReadonlyMap<number, PedidoWorkflow>>>;
  let analisarPedido: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const pedido = new Pedido(7, 2, 45, new Date(2026, 0, 1), 0, 0);
    workflowData = signal<ReadonlyMap<number, PedidoWorkflow>>(new Map());
    analisarPedido = vi.fn(async () => []);
    await TestBed.configureTestingModule({
      imports: [ErpWorkflow],
      providers: [
        provideRouter([]),
        {
          provide: PedidosCatalogoService,
          useValue: {
            pedidos: signal([pedido]).asReadonly(),
            itensPedidos: signal([]).asReadonly(),
            itensPorPedido: signal(new Map()).asReadonly(),
            loading: signal(false).asReadonly(),
            itensLoading: signal(false).asReadonly(),
            error: signal('').asReadonly(),
            itensError: signal('').asReadonly(),
          },
        },
        {
          provide: ClientesCatalogoService,
          useValue: {
            clientes: signal([
              new Cliente(2, 'João Silva', 'joao@example.com', '', '', '', new Date()),
            ]).asReadonly(),
          },
        },
        {
          provide: PedidosWorkflowService,
          useValue: {
            pedidos: workflowData.asReadonly(),
            loading: signal(false).asReadonly(),
            error: signal('').asReadonly(),
            analisarPedido,
            aprovarPedido: vi.fn(async () => []),
            iniciarSeparacao: vi.fn(async () => undefined),
            concluirPedido: vi.fn(async () => undefined),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ErpWorkflow);
    fixture.detectChanges();
  });

  it('should show all six stages and default existing orders to created', () => {
    expect(fixture.nativeElement.textContent).toContain('João Silva');
    expect(fixture.nativeElement.textContent).toContain('Pedido criado');
    expect(fixture.nativeElement.textContent).toContain('Concluído');
    expect(fixture.nativeElement.querySelector('[aria-current="step"]')?.textContent).toContain(
      'Pedido criado',
    );
  });

  it('should record a successful analysis message for the selected order', async () => {
    await fixture.componentInstance.analisarPedido(7);
    fixture.detectChanges();

    expect(analisarPedido).toHaveBeenCalledWith(7);
    expect(fixture.nativeElement.textContent).toContain(
      'Análise concluída. Revise as condições comerciais',
    );
  });

  it('should show persisted workflow status for an order', () => {
    workflowData.set(
      new Map([
        [
          7,
          {
            pedidoId: 7,
            etapa: 'aprovado',
            reservas: [{ produtoId: 4, quantidade: 2 }],
            problemasAnalise: [],
            atualizadoEm: new Date(),
            atualizadoPor: 'Responsável',
            aprovadoPor: 'Responsável',
          },
        ],
      ]),
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[aria-current="step"]')?.textContent).toContain(
      'Aprovado',
    );
    expect(fixture.nativeElement.textContent).toContain('Responsável');
    expect(fixture.nativeElement.textContent).toContain('1 produto(s) com estoque reservado');
  });
});
