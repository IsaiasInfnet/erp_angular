# ErpCompany - Projeto de Avaliação de Angular : 
Aluno: Isaias Luiz Furtado Santos
E-mail: isaias.santos@al.infnet.edu.br
Professor: Kennedy Carvalho

git: https://github.com/IsaiasInfnet/erp_angular.git

Escola: Faculdade Infnet

Último Bloco do curso de Pós MIT Desenvolvimento Mobile	 
*Como finalização da Pós, houve a substituição da última matéria para:
Engenharia Front-end com Typescript e Angular [26E4-26E4]

Classe	: PGLLMO01C0-24-L1

Este projeto foi gerado utilizando o [Angular CLI](https://github.com/angular/angular-cli), versão 21.2.30.
## Configuração do Firebase
A aplicação utiliza o Firebase Web SDK, Firestore, Firebase Authentication (e-mail/senha)
e Cloud Storage para o armazenamento de imagens PNG enviadas. Antes de executar a aplicação conectada:

1. Criei o projeto no Firebase e registrei aplicativo Web.
2. Habilitei a opção E-mail/Senha em **Authentication**, criei um banco de dados Firestore e um bucket no Storage.
3. Copiei a configuração do aplicativo Web para o arquivo `src/environments/environment.ts`. que
   são identificadores públicos; 

A aplicação grava registros nas coleções `erp_clientes`, `erp_produtos`, `erp_pedidos`, `erp_itens_pedido`,
`erp_workflow_pedidos` e `erp_usuarios`. IDs numéricos de registros são alocados por meio de transações na
coleção `erp_sequences`, evitando colisões entre clientes simultâneos. 
Aprovações no fluxo de trabalho (workflow) reservam o estoque de produtos e a conclusão de um pedido abate a quantidade reservada. 

Imagens enviadas são armazenadas no Cloud Storage, e não no Firestore. As senhas são gerenciadas exclusivamente pelo Firebase Authentication
e nunca são gravadas na coleção `erp_usuarios`; os documentos de perfil utilizam o UID do Firebase Auth como seu identificador de documento.
