# Encontro da Família — Design

**Data:** 2026-06-28
**Status:** Aprovado

## Objetivo

App web simples onde membros de uma família registram quando vão chegar ao
encontro da família. Qualquer pessoa pode acessar a página, adicionar o próprio
registro (nome, data de chegada e quantas pessoas vêm junto) e editar ou excluir
qualquer registro. Será deployada na Vercel.

## Requisito central: persistência sem perda de dados

Os dados são gravados em um arquivo `data.json` em um **repositório do GitHub
separado** (não é o repositório de deploy), via GitHub Contents API, usando um
token de acesso guardado como variável de ambiente na Vercel. **Cada operação
(adicionar/editar/excluir) vira um commit**, garantindo histórico completo e
possibilidade de restaurar qualquer versão.

Motivação: na Vercel a aplicação roda em funções serverless com sistema de
arquivos efêmero, então não é possível gravar em arquivo local de forma
confiável. Gravar via GitHub atende ao requisito de "escrita na própria
aplicação" (arquivo versionado) e elimina a perda de dados em caso de queda ou
redeploy do servidor.

## Arquitetura

```
[Navegador da família]
        │  (HTTP)
        ▼
[App Next.js na Vercel]
   ├── Página única (UI em português, responsiva)
   └── Rotas de API (/api/registros)
            │  (GitHub Contents API + token, somente no servidor)
            ▼
[Repo de dados separado no GitHub]
   └── data.json  (cada alteração = 1 commit)
```

O navegador nunca tem acesso ao token. Ele conversa apenas com as rotas de API
da própria app; as rotas usam o token (env var) para ler/gravar o `data.json`.

## Stack

- **Next.js (React)** com App Router.
- Deploy na Vercel.
- UI em português, responsiva (prioridade para uso em celular).

## Modelo de dados (`data.json`)

Array de registros:

```json
[
  { "id": "a1b2", "nome": "Tia Maria", "dataChegada": "2026-12-24", "pessoas": 3 }
]
```

- `id`: string curta gerada automaticamente (identifica para editar/excluir).
- `nome`: string não vazia.
- `dataChegada`: data no formato `YYYY-MM-DD`.
- `pessoas`: inteiro >= 1 (total de pessoas, incluindo quem registra).

## Componentes e fluxo

### Página (`/`)
- Formulário: nome, data de chegada, número de pessoas.
- Lista/tabela de quem confirmou, **ordenada por `dataChegada`**, com botões
  **Editar** e **Excluir** em cada linha.
- Estados de carregando / erro / vazio com mensagens amigáveis.

### API `/api/registros`
- `GET` → lê `data.json` do GitHub e devolve a lista.
- `POST` → adiciona um registro (gera `id`).
- `PUT` → edita um registro pelo `id`.
- `DELETE` → remove um registro pelo `id`.

### Acesso ao GitHub (módulo isolado)
Um módulo único responsável por ler e gravar `data.json` via GitHub Contents
API. Expõe funções de alto nível (`lerRegistros`, `gravarRegistros`) e esconde
detalhes de `sha`, base64 e commits do resto da app.

## Estratégia anti-perda de dados (detalhe)

- **Histórico:** cada operação é um commit no repo de dados; qualquer versão
  pode ser restaurada pelo GitHub.
- **Concorrência segura:** a GitHub Contents API exige o `sha` atual do arquivo
  para gravar. Se duas pessoas salvarem ao mesmo tempo, a segunda recebe 409
  (conflito); a app relê o arquivo e tenta de novo (**retry automático, 2–3
  tentativas**). Evita sobrescrever silenciosamente o registro de outra pessoa.
- **Resiliência de leitura:** se o GitHub estiver indisponível, a UI mostra
  mensagem amigável e preserva o que foi digitado para nova tentativa.

## Tratamento de erros

- Token ausente/inválido → erro claro no log do servidor; não vaza ao usuário.
- Validação de entrada (servidor + formulário): nome não vazio, data válida,
  `pessoas >= 1`.
- Falha de rede → mensagem amigável + botão "tentar novamente".

## Testes

- Rotas de API com GitHub **mockado** (sem rede real): adicionar, editar,
  excluir, e cenário de **conflito 409 + retry**.
- Validação de entrada (casos inválidos rejeitados).

## Configuração de deploy (Vercel)

Variáveis de ambiente (somente servidor):
- `GITHUB_TOKEN` — fine-grained PAT com permissão de conteúdo (read/write) no
  repo de dados.
- `GITHUB_DATA_REPO` — `owner/repo` do repositório de dados.
- `GITHUB_DATA_PATH` — caminho do arquivo (ex: `data.json`).
- `GITHUB_DATA_BRANCH` — branch (ex: `main`).

## Fora de escopo (YAGNI)

- Autenticação / login de usuários.
- Edição/exclusão restrita ao dono do registro (qualquer um edita qualquer um).
- Campos além de nome, data de chegada e número de pessoas.
- Notificações.
