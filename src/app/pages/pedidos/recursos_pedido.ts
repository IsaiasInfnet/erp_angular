import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { Cliente } from '../../models/clientes.model';
import { Pedidos as Pedido } from '../../models/pedidos.model';
import { ClientesCatalogoService } from '../../services/clientes-catalogo.service';
import { PedidosCatalogoService } from '../../services/pedidos-catalogo.service';
import { firebaseErrorMessage } from '../../shared/firebase-error';
import {
  converterDataHoraLocal,
  formatarDataHoraLocal,
} from './pedido-data.utils';

@Injectable()
export class RecursosPedido {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly catalogoClientes = inject(ClientesCatalogoService);
  private readonly catalogoPedidos = inject(PedidosCatalogoService);

  private readonly alturaMinimaPedidos = 125;
  private readonly alturaMinimaItens = 280;
  private readonly alturaSeparador = 14;
  private posicaoInicialPonteiro: number | null = null;
  private alturaInicialPedidos = 0;
  private idPonteiro: number | null = null;

  readonly alturaGridPedidos = signal<number | null>(null);
  readonly clienteVinculado = signal<Cliente | null>(null);
  readonly erroPersistencia = signal('');

  readonly pedidoForm = new FormGroup({
    clienteId: new FormControl<number | null>(
      null,
      Validators.required,
    ),
    dataEmis: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/),
      ],
    }),
    valorPedido: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
  });

  alturaAtualGridPedidos(areaGrade: HTMLElement | null): number {
    const alturaConfigurada = this.alturaGridPedidos();

    if (alturaConfigurada !== null) {
      return alturaConfigurada;
    }

    if (!this.isBrowser) {
      return 190;
    }

    const alturaRenderizada = areaGrade?.getBoundingClientRect().height;

    return alturaRenderizada && alturaRenderizada > 0
      ? alturaRenderizada
      : 190;
  }

  alturaMaximaGridPedidos(): number {
    const alturaTotal = this.isBrowser
      ? Math.max(524, Math.min(780, globalThis.innerHeight * 0.72))
      : 524;

    return Math.max(
      this.alturaMinimaPedidos,
      alturaTotal - this.alturaSeparador - this.alturaMinimaItens,
    );
  }

  iniciarRedimensionamento(event: PointerEvent, alturaAtual: number): void {
    if (event.button !== 0) {
      return;
    }

    this.posicaoInicialPonteiro = event.clientY;
    this.alturaInicialPedidos = alturaAtual;
    this.idPonteiro = event.pointerId;

    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  redimensionarGrades(event: PointerEvent): void {
    if (
      event.pointerId !== this.idPonteiro ||
      this.posicaoInicialPonteiro === null
    ) {
      return;
    }

    const novaAltura =
      this.alturaInicialPedidos +
      event.clientY -
      this.posicaoInicialPonteiro;

    this.alturaGridPedidos.set(
      Math.max(
        this.alturaMinimaPedidos,
        Math.min(this.alturaMaximaGridPedidos(), novaAltura),
      ),
    );
  }

  finalizarRedimensionamento(event: PointerEvent): void {
    if (event.pointerId !== this.idPonteiro) {
      return;
    }

    const separador = event.currentTarget as HTMLElement;

    if (separador.hasPointerCapture(event.pointerId)) {
      separador.releasePointerCapture(event.pointerId);
    }

    this.posicaoInicialPonteiro = null;
    this.idPonteiro = null;
  }

  redimensionarPeloTeclado(
    event: KeyboardEvent,
    alturaAtual: number,
  ): void {
    let novaAltura: number;

    switch (event.key) {
      case 'ArrowUp':
        novaAltura = alturaAtual - 16;
        break;
      case 'ArrowDown':
        novaAltura = alturaAtual + 16;
        break;
      case 'Home':
        novaAltura = this.alturaMinimaPedidos;
        break;
      case 'End':
        novaAltura = this.alturaMaximaGridPedidos();
        break;
      default:
        return;
    }

    event.preventDefault();
    this.alturaGridPedidos.set(
      Math.max(
        this.alturaMinimaPedidos,
        Math.min(this.alturaMaximaGridPedidos(), novaAltura),
      ),
    );
  }

  async salvarPedido(
    pedidoSelecionado: Pedido | null,
    pedidoEditavel: boolean,
  ): Promise<Pedido | null> {
    if (!pedidoEditavel) {
      this.erroPersistencia.set(
        'Pedidos em análise ou em etapas posteriores não podem ser alterados.',
      );
      return null;
    }

    if (this.pedidoForm.invalid) {
      this.pedidoForm.markAllAsTouched();
      this.clienteVinculado.set(null);
      return null;
    }

    const dataEmis = converterDataHoraLocal(
      this.pedidoForm.controls.dataEmis.value,
    );

    if (!dataEmis) {
      this.pedidoForm.controls.dataEmis.setErrors({ invalidDate: true });
      this.pedidoForm.markAllAsTouched();
      return null;
    }

    const clienteId = this.pedidoForm.controls.clienteId.value;
    const cliente = this.catalogoClientes.clientes().find(
      (item) => item.id === clienteId,
    );

    if (!cliente) {
      this.pedidoForm.controls.clienteId.setErrors({ invalidClient: true });
      this.pedidoForm.markAllAsTouched();
      this.clienteVinculado.set(null);
      return null;
    }

    this.clienteVinculado.set(cliente);
    const pedido = new Pedido(
      pedidoSelecionado?.id ?? 0,
      cliente.id,
      this.pedidoForm.controls.valorPedido.value,
      dataEmis,
      pedidoSelecionado?.formapgto ?? 0,
      pedidoSelecionado?.tipoPedido ?? 0,
    );

    this.erroPersistencia.set('');

    try {
      return await this.catalogoPedidos.salvarPedido(pedido);
    } catch (error: unknown) {
      this.erroPersistencia.set(firebaseErrorMessage(error));
      return null;
    }
  }
}
