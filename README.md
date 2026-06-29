# Encontro da Família

App simples onde a família registra nome, data de chegada e número de pessoas
para o encontro. Os dados são persistidos como `data.json` em um repositório do
GitHub separado — cada alteração vira um commit, garantindo histórico e zero
perda de dados em caso de queda/redeploy do servidor.

## Como funciona

- Frontend Next.js (página única) → rotas de API internas → GitHub Contents API.
- O token do GitHub fica apenas no servidor (variável de ambiente). O navegador
  nunca tem acesso a ele.
- Escrita usa o `sha` atual do arquivo com retry automático em caso de conflito,
  evitando que dois envios simultâneos se sobrescrevam.

## Pré-requisitos

1. Um **repositório de dados** no GitHub (pode ser privado), separado deste.
   Não precisa criar o `data.json` manualmente — a app cria no primeiro envio.
2. Um **token fine-grained** do GitHub com acesso ao repo de dados e permissão
   **Contents: Read and write**.

## Rodar localmente

```bash
cp .env.local.example .env.local   # preencha os valores
npm install
npm run dev
```

Acesse http://localhost:3000

## Testes

```bash
npm run test
```

## Deploy na Vercel

1. Suba este projeto para um repositório (o de deploy) e importe na Vercel.
2. Em **Settings → Environment Variables**, configure:
   - `GITHUB_TOKEN`
   - `GITHUB_DATA_REPO` (ex: `usuario/encontro-dados`)
   - `GITHUB_DATA_PATH` (ex: `data.json`)
   - `GITHUB_DATA_BRANCH` (ex: `main`)
3. Faça o deploy. Qualquer pessoa com o link poderá registrar presença.

## Recuperação de dados

Todo o histórico está no repo de dados: acesse o histórico de commits do
`data.json` no GitHub para ver ou restaurar qualquer versão anterior.
