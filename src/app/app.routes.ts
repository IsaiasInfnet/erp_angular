import { Routes } from '@angular/router';
import { firebaseAuthGuard } from './guards/firebase-auth.guard';

export const routes: Routes = [
    {
        path: 'clientes',
        title: 'Clientes',
        canActivate: [firebaseAuthGuard],
        loadComponent: () => import('./pages/clientes/clientes').then((module) => module.Clientes),
    },
    {
        path: 'pedidos/:pedidoId/faturamento',
        title: 'Faturamento do pedido',
        canActivate: [firebaseAuthGuard],
        loadComponent: () =>
            import('./pages/faturamento-pedido/faturamento-pedido')
                .then((module) => module.FaturamentoPedido),
    },
    {
        path: 'pedidos',
        title: 'Pedidos',
        canActivate: [firebaseAuthGuard],
        loadComponent: () => import('./pages/pedidos/pedidos').then((module) => module.Pedidos),
    },
    {
        path: 'erp_workflow',
        title: 'Workflow Pedidos',
        canActivate: [firebaseAuthGuard],
        loadComponent: () =>
            import('./pages/erp_workflow/erp_workflow').then((module) => module.ErpWorkflow),
    },
    {
        path: 'produtos',
        title: 'Produtos',
        canActivate: [firebaseAuthGuard],
        loadComponent: () => import('./pages/produtos/produtos').then((module) => module.Produtos),
    },
    {
        path: 'usuarios',
        title: 'Usuários',
        loadComponent: () => import('./pages/usuarios/usuarios').then((module) => module.UsuariosPage),
    },
    {
        path: 'dashboard',
        title: 'Dashboard',
        canActivate: [firebaseAuthGuard],
        loadComponent: () => import('./pages/dashboard/dashboard').then((module) => module.Dashboard),
    },
    {
        path: '',
        redirectTo: 'usuarios',
        pathMatch: 'full',
    }
];