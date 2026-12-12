# ErpCompany

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.30.

## Firebase setup

The application uses the Firebase Web SDK, Firestore, Firebase Authentication (email/password),
and Cloud Storage for uploaded PNG images. Before running the connected application:

1. Create a Firebase project and register a Web app.
2. Enable Email/Password in **Authentication** and create a Firestore database and a Storage bucket.
3. Copy the Web app configuration into `src/environments/environment.ts`. These Web configuration
   values are public identifiers; never put a Firebase service-account key in this application.
4. Install and authenticate the Firebase CLI, select the project with `firebase use --add`, then
   deploy the included rules with `firebase deploy --only firestore:rules,storage`.

The app writes records to `erp_clientes`, `erp_produtos`, `erp_pedidos`, `erp_itens_pedido`,
`erp_workflow_pedidos`, and `erp_usuarios`. Numeric record IDs are allocated with transactions in
`erp_sequences` to avoid collisions between concurrent clients. Workflow approvals reserve product
stock, and order completion deducts the reserved quantity. Uploaded images go to Cloud Storage
rather than Firestore. Passwords are handled only by Firebase Authentication and are never written
to `erp_usuarios`; profile documents use the Firebase Auth UID as their document ID.

The order billing page is a review screen only. Fiscal issuance and marking an order as invoiced
remain unavailable until a fiscal provider is configured.

Firestore rules allow the selected policy of authenticated ERP users sharing business data.
Each user can access only their own profile document. Review the rules before deployment if the
organization's access policy changes.

## Decisões técnicas e boas práticas

- **Componentes standalone e rotas lazy:** reduzem acoplamento e carregam cada tela sob demanda.
- **Signals, RxJS e injeção de dependência:** mantêm a UI reativa e isolam serviços para facilitar testes.
- **Firestore com transações:** gera IDs sem colisões em cadastros simultâneos; imagens ficam no Storage.
- **HttpClient com `provideHttpClient(withFetch())`:** usa a integração HTTP do Angular e oferece suporte a SSR.
- **IA como apoio:** sugestões são verificadas contra código e testes; IA pode errar e não substitui revisão humana.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
