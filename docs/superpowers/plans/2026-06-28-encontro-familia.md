# Encontro da Família — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App Next.js (deploy na Vercel) onde a família registra nome, data de chegada e nº de pessoas; todos podem editar/excluir; dados persistidos como `data.json` num repo do GitHub separado (cada operação = 1 commit).

**Architecture:** Página única (client) conversa só com rotas de API internas. As rotas usam um módulo isolado de acesso ao GitHub (Contents API + token via env var, somente servidor) para ler/gravar `data.json`. Escrita usa o `sha` do arquivo e faz retry automático em caso de conflito (409/422), evitando sobrescrita silenciosa e garantindo histórico via commits.

**Tech Stack:** Next.js (App Router) + TypeScript, fetch nativo para a GitHub Contents API, Vitest para testes.

## Global Constraints

- Token do GitHub é lido SOMENTE no servidor (rotas de API / módulo `lib/github.ts`). Nunca exposto ao navegador.
- UI em português (pt-BR), responsiva (prioridade celular).
- Campos do registro: `nome` (string não vazia), `dataChegada` (`YYYY-MM-DD`), `pessoas` (inteiro >= 1). Nenhum campo além desses.
- Qualquer pessoa pode adicionar, editar e excluir qualquer registro (sem autenticação).
- Env vars: `GITHUB_TOKEN`, `GITHUB_DATA_REPO` (`owner/repo`), `GITHUB_DATA_PATH` (ex: `data.json`), `GITHUB_DATA_BRANCH` (ex: `main`).
- Cada operação de escrita gera um commit no repo de dados.

---

### Task 1: Scaffold do projeto + tipos + validação

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.mjs`
- Create: `vitest.config.ts`
- Create: `next-env.d.ts`
- Create: `lib/types.ts`
- Create: `lib/validacao.ts`
- Test: `lib/validacao.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `type Registro = { id: string; nome: string; dataChegada: string; pessoas: number }`
  - `type EntradaRegistro = { nome: string; dataChegada: string; pessoas: number }`
  - `function validarEntrada(input: unknown): { ok: true; valor: EntradaRegistro } | { ok: false; erro: string }`

- [ ] **Step 1: Criar `package.json`**

```json
{
  "name": "encontro-familia",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "14.2.5",
    "react": "18.3.1",
    "react-dom": "18.3.1"
  },
  "devDependencies": {
    "@types/node": "20.14.0",
    "@types/react": "18.3.3",
    "@types/react-dom": "18.3.0",
    "typescript": "5.4.5",
    "vitest": "1.6.0"
  }
}
```

- [ ] **Step 2: Criar `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Criar `next.config.mjs`, `next-env.d.ts`, `vitest.config.ts`**

`next.config.mjs`:
```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

`next-env.d.ts`:
```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
  },
  resolve: {
    alias: { "@": new URL(".", import.meta.url).pathname },
  },
});
```

- [ ] **Step 4: Instalar dependências**

Run: `cd /Users/lhespanhol/familia-encontro && npm install`
Expected: cria `node_modules` e `package-lock.json` sem erros.

- [ ] **Step 5: Criar `lib/types.ts`**

```ts
export type Registro = {
  id: string;
  nome: string;
  dataChegada: string; // YYYY-MM-DD
  pessoas: number; // inteiro >= 1
};

export type EntradaRegistro = {
  nome: string;
  dataChegada: string;
  pessoas: number;
};
```

- [ ] **Step 6: Escrever o teste que falha `lib/validacao.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { validarEntrada } from "@/lib/validacao";

describe("validarEntrada", () => {
  it("aceita entrada válida e normaliza nome", () => {
    const r = validarEntrada({ nome: "  Tia Maria ", dataChegada: "2026-12-24", pessoas: 3 });
    expect(r).toEqual({ ok: true, valor: { nome: "Tia Maria", dataChegada: "2026-12-24", pessoas: 3 } });
  });

  it("rejeita nome vazio", () => {
    const r = validarEntrada({ nome: "   ", dataChegada: "2026-12-24", pessoas: 1 });
    expect(r.ok).toBe(false);
  });

  it("rejeita data em formato inválido", () => {
    const r = validarEntrada({ nome: "Ana", dataChegada: "24/12/2026", pessoas: 1 });
    expect(r.ok).toBe(false);
  });

  it("rejeita data inexistente no calendário", () => {
    const r = validarEntrada({ nome: "Ana", dataChegada: "2026-02-30", pessoas: 1 });
    expect(r.ok).toBe(false);
  });

  it("rejeita pessoas menor que 1", () => {
    const r = validarEntrada({ nome: "Ana", dataChegada: "2026-12-24", pessoas: 0 });
    expect(r.ok).toBe(false);
  });

  it("rejeita pessoas não inteiro", () => {
    const r = validarEntrada({ nome: "Ana", dataChegada: "2026-12-24", pessoas: 2.5 });
    expect(r.ok).toBe(false);
  });

  it("rejeita objeto sem campos", () => {
    const r = validarEntrada(null);
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 7: Rodar o teste e ver falhar**

Run: `npm run test -- lib/validacao.test.ts`
Expected: FAIL (módulo `@/lib/validacao` não existe).

- [ ] **Step 8: Implementar `lib/validacao.ts`**

```ts
import type { EntradaRegistro } from "@/lib/types";

type Resultado =
  | { ok: true; valor: EntradaRegistro }
  | { ok: false; erro: string };

function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [ano, mes, dia] = s.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    d.getUTCFullYear() === ano &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia
  );
}

export function validarEntrada(input: unknown): Resultado {
  if (typeof input !== "object" || input === null) {
    return { ok: false, erro: "Dados inválidos." };
  }
  const obj = input as Record<string, unknown>;

  const nome = typeof obj.nome === "string" ? obj.nome.trim() : "";
  if (nome.length === 0) return { ok: false, erro: "O nome é obrigatório." };

  const dataChegada = typeof obj.dataChegada === "string" ? obj.dataChegada : "";
  if (!dataValida(dataChegada)) {
    return { ok: false, erro: "Data de chegada inválida (use o seletor de data)." };
  }

  const pessoas = obj.pessoas;
  if (typeof pessoas !== "number" || !Number.isInteger(pessoas) || pessoas < 1) {
    return { ok: false, erro: "Número de pessoas deve ser um inteiro maior ou igual a 1." };
  }

  return { ok: true, valor: { nome, dataChegada, pessoas } };
}
```

- [ ] **Step 9: Rodar o teste e ver passar**

Run: `npm run test -- lib/validacao.test.ts`
Expected: PASS (todos os casos).

- [ ] **Step 10: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.mjs next-env.d.ts vitest.config.ts lib/types.ts lib/validacao.ts lib/validacao.test.ts
git commit -m "feat: scaffold do projeto, tipos e validacao de entrada"
```

---

### Task 2: Módulo de acesso ao GitHub (leitura, escrita, retry de conflito)

**Files:**
- Create: `lib/github.ts`
- Test: `lib/github.test.ts`

**Interfaces:**
- Consumes: `Registro` de `@/lib/types`.
- Produces:
  - `function buscarRegistros(): Promise<{ registros: Registro[]; sha: string | null }>`
  - `function atualizarRegistros(mutador: (atual: Registro[]) => Registro[], mensagemCommit: string): Promise<Registro[]>` — lê, aplica `mutador`, grava com o `sha`; em conflito (409/422) relê e tenta de novo até 3 vezes.

- [ ] **Step 1: Escrever o teste que falha `lib/github.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const env = {
  GITHUB_TOKEN: "tok",
  GITHUB_DATA_REPO: "fam/dados",
  GITHUB_DATA_PATH: "data.json",
  GITHUB_DATA_BRANCH: "main",
};

function b64(obj: unknown) {
  return Buffer.from(JSON.stringify(obj), "utf-8").toString("base64");
}

describe("github data module", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("buscarRegistros retorna lista vazia e sha null quando arquivo não existe (404)", async () => {
    (fetch as any).mockResolvedValueOnce({ status: 404, ok: false, json: async () => ({}) });
    const { buscarRegistros } = await import("@/lib/github");
    const r = await buscarRegistros();
    expect(r).toEqual({ registros: [], sha: null });
  });

  it("buscarRegistros decodifica o conteúdo base64 e retorna o sha", async () => {
    const registros = [{ id: "a1", nome: "Ana", dataChegada: "2026-12-24", pessoas: 2 }];
    (fetch as any).mockResolvedValueOnce({
      status: 200, ok: true,
      json: async () => ({ content: b64(registros), sha: "sha-1" }),
    });
    const { buscarRegistros } = await import("@/lib/github");
    const r = await buscarRegistros();
    expect(r).toEqual({ registros, sha: "sha-1" });
  });

  it("atualizarRegistros grava o resultado do mutador com o sha atual", async () => {
    (fetch as any)
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ content: b64([]), sha: "sha-1" }) })
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({}) });
    const { atualizarRegistros } = await import("@/lib/github");
    const novo = { id: "x", nome: "Bia", dataChegada: "2026-12-25", pessoas: 1 };
    const res = await atualizarRegistros((atual) => [...atual, novo], "add Bia");
    expect(res).toEqual([novo]);
    const putCall = (fetch as any).mock.calls[1];
    expect(putCall[1].method).toBe("PUT");
    const body = JSON.parse(putCall[1].body);
    expect(body.sha).toBe("sha-1");
    expect(body.branch).toBe("main");
    expect(JSON.parse(Buffer.from(body.content, "base64").toString("utf-8"))).toEqual([novo]);
  });

  it("atualizarRegistros faz retry quando a gravação retorna 409", async () => {
    (fetch as any)
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ content: b64([]), sha: "sha-1" }) })
      .mockResolvedValueOnce({ status: 409, ok: false, json: async () => ({ message: "conflict" }) })
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ content: b64([]), sha: "sha-2" }) })
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({}) });
    const { atualizarRegistros } = await import("@/lib/github");
    const res = await atualizarRegistros((atual) => [...atual, { id: "x", nome: "C", dataChegada: "2026-12-26", pessoas: 1 }], "add");
    expect(res.length).toBe(1);
    const segundoPut = JSON.parse((fetch as any).mock.calls[3][1].body);
    expect(segundoPut.sha).toBe("sha-2");
  });
});
```

- [ ] **Step 2: Rodar o teste e ver falhar**

Run: `npm run test -- lib/github.test.ts`
Expected: FAIL (módulo `@/lib/github` não existe).

- [ ] **Step 3: Implementar `lib/github.ts`**

```ts
import type { Registro } from "@/lib/types";

function config() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_DATA_REPO;
  const path = process.env.GITHUB_DATA_PATH;
  const branch = process.env.GITHUB_DATA_BRANCH;
  if (!token || !repo || !path || !branch) {
    throw new Error("Configuração do GitHub ausente (verifique as variáveis de ambiente).");
  }
  return { token, repo, path, branch };
}

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

export async function buscarRegistros(): Promise<{ registros: Registro[]; sha: string | null }> {
  const { token, repo, path, branch } = config();
  const url = `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path)}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: headers(token), cache: "no-store" });
  if (res.status === 404) return { registros: [], sha: null };
  if (!res.ok) throw new Error(`Falha ao ler dados do GitHub (status ${res.status}).`);
  const json = await res.json();
  const texto = Buffer.from(json.content ?? "", "base64").toString("utf-8").trim();
  const registros: Registro[] = texto ? JSON.parse(texto) : [];
  return { registros, sha: json.sha ?? null };
}

async function gravar(registros: Registro[], sha: string | null, mensagem: string): Promise<number> {
  const { token, repo, path, branch } = config();
  const url = `https://api.github.com/repos/${repo}/contents/${encodeURIComponent(path)}`;
  const content = Buffer.from(JSON.stringify(registros, null, 2), "utf-8").toString("base64");
  const body: Record<string, unknown> = { message: mensagem, content, branch };
  if (sha) body.sha = sha;
  const res = await fetch(url, { method: "PUT", headers: headers(token), body: JSON.stringify(body) });
  return res.status;
}

export async function atualizarRegistros(
  mutador: (atual: Registro[]) => Registro[],
  mensagemCommit: string,
): Promise<Registro[]> {
  const MAX = 3;
  let ultimoStatus = 0;
  for (let tentativa = 0; tentativa < MAX; tentativa++) {
    const { registros, sha } = await buscarRegistros();
    const novos = mutador(registros);
    const status = await gravar(novos, sha, mensagemCommit);
    if (status >= 200 && status < 300) return novos;
    ultimoStatus = status;
    if (status !== 409 && status !== 422) {
      throw new Error(`Falha ao gravar dados no GitHub (status ${status}).`);
    }
  }
  throw new Error(`Conflito persistente ao gravar dados (status ${ultimoStatus}). Tente novamente.`);
}
```

- [ ] **Step 4: Rodar o teste e ver passar**

Run: `npm run test -- lib/github.test.ts`
Expected: PASS (todos os casos, incluindo o retry de 409).

- [ ] **Step 5: Commit**

```bash
git add lib/github.ts lib/github.test.ts
git commit -m "feat: modulo de acesso ao GitHub com retry de conflito"
```

---

### Task 3: Rotas de API (`GET`/`POST`/`PUT`/`DELETE`)

**Files:**
- Create: `app/api/registros/route.ts`
- Test: `app/api/registros/route.test.ts`

**Interfaces:**
- Consumes: `buscarRegistros`, `atualizarRegistros` de `@/lib/github`; `validarEntrada` de `@/lib/validacao`; `Registro` de `@/lib/types`.
- Produces: handlers `GET`, `POST`, `PUT`, `DELETE` (Next.js Route Handlers).
  - `GET` → `200 { registros }`
  - `POST` body `{ nome, dataChegada, pessoas }` → `201 { registro }` ou `400 { erro }`
  - `PUT` body `{ id, nome, dataChegada, pessoas }` → `200 { registro }` / `400` / `404 { erro }`
  - `DELETE` body `{ id }` → `200 { ok: true }` / `404 { erro }`

- [ ] **Step 1: Escrever o teste que falha `app/api/registros/route.test.ts`**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Registro } from "@/lib/types";

const estado = { registros: [] as Registro[] };

vi.mock("@/lib/github", () => ({
  buscarRegistros: vi.fn(async () => ({ registros: estado.registros, sha: "s" })),
  atualizarRegistros: vi.fn(async (mutador: (a: Registro[]) => Registro[]) => {
    estado.registros = mutador(estado.registros);
    return estado.registros;
  }),
}));

function req(body: unknown) {
  return new Request("http://t/api/registros", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("API /api/registros", () => {
  beforeEach(() => { estado.registros = []; });

  it("POST cria registro e gera id", async () => {
    const { POST } = await import("@/app/api/registros/route");
    const res = await POST(req({ nome: "Ana", dataChegada: "2026-12-24", pessoas: 2 }));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.registro.id).toBeTruthy();
    expect(json.registro.nome).toBe("Ana");
    expect(estado.registros.length).toBe(1);
  });

  it("POST rejeita entrada inválida com 400", async () => {
    const { POST } = await import("@/app/api/registros/route");
    const res = await POST(req({ nome: "", dataChegada: "x", pessoas: 0 }));
    expect(res.status).toBe(400);
  });

  it("GET retorna a lista", async () => {
    estado.registros = [{ id: "a", nome: "Ana", dataChegada: "2026-12-24", pessoas: 1 }];
    const { GET } = await import("@/app/api/registros/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect((await res.json()).registros.length).toBe(1);
  });

  it("PUT edita registro existente", async () => {
    estado.registros = [{ id: "a", nome: "Ana", dataChegada: "2026-12-24", pessoas: 1 }];
    const { PUT } = await import("@/app/api/registros/route");
    const r = new Request("http://t", { method: "PUT", body: JSON.stringify({ id: "a", nome: "Ana Paula", dataChegada: "2026-12-25", pessoas: 4 }) });
    const res = await PUT(r);
    expect(res.status).toBe(200);
    expect(estado.registros[0].nome).toBe("Ana Paula");
    expect(estado.registros[0].pessoas).toBe(4);
  });

  it("PUT em id inexistente retorna 404", async () => {
    const { PUT } = await import("@/app/api/registros/route");
    const r = new Request("http://t", { method: "PUT", body: JSON.stringify({ id: "zzz", nome: "X", dataChegada: "2026-12-25", pessoas: 1 }) });
    const res = await PUT(r);
    expect(res.status).toBe(404);
  });

  it("DELETE remove registro", async () => {
    estado.registros = [{ id: "a", nome: "Ana", dataChegada: "2026-12-24", pessoas: 1 }];
    const { DELETE } = await import("@/app/api/registros/route");
    const r = new Request("http://t", { method: "DELETE", body: JSON.stringify({ id: "a" }) });
    const res = await DELETE(r);
    expect(res.status).toBe(200);
    expect(estado.registros.length).toBe(0);
  });

  it("DELETE em id inexistente retorna 404", async () => {
    const { DELETE } = await import("@/app/api/registros/route");
    const r = new Request("http://t", { method: "DELETE", body: JSON.stringify({ id: "zzz" }) });
    const res = await DELETE(r);
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: Rodar o teste e ver falhar**

Run: `npm run test -- app/api/registros/route.test.ts`
Expected: FAIL (módulo da rota não existe).

- [ ] **Step 3: Implementar `app/api/registros/route.ts`**

```ts
import { NextResponse } from "next/server";
import { buscarRegistros, atualizarRegistros } from "@/lib/github";
import { validarEntrada } from "@/lib/validacao";
import type { Registro } from "@/lib/types";

export const dynamic = "force-dynamic";

function novoId(): string {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

function erro(mensagem: string, status: number) {
  return NextResponse.json({ erro: mensagem }, { status });
}

export async function GET() {
  try {
    const { registros } = await buscarRegistros();
    return NextResponse.json({ registros });
  } catch (e) {
    return erro("Não foi possível carregar os registros.", 502);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return erro("JSON inválido.", 400); }
  const v = validarEntrada(body);
  if (!v.ok) return erro(v.erro, 400);
  const registro: Registro = { id: novoId(), ...v.valor };
  try {
    await atualizarRegistros((atual) => [...atual, registro], `Adiciona registro de ${registro.nome}`);
    return NextResponse.json({ registro }, { status: 201 });
  } catch (e) {
    return erro("Não foi possível salvar o registro. Tente novamente.", 502);
  }
}

export async function PUT(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return erro("JSON inválido.", 400); }
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return erro("id é obrigatório.", 400);
  const v = validarEntrada(body);
  if (!v.ok) return erro(v.erro, 400);

  const atualizado: Registro = { id, ...v.valor };
  let encontrado = false;
  try {
    await atualizarRegistros((atual) => {
      encontrado = atual.some((r) => r.id === id);
      return atual.map((r) => (r.id === id ? atualizado : r));
    }, `Edita registro de ${atualizado.nome}`);
  } catch (e) {
    return erro("Não foi possível salvar a edição. Tente novamente.", 502);
  }
  if (!encontrado) return erro("Registro não encontrado.", 404);
  return NextResponse.json({ registro: atualizado });
}

export async function DELETE(request: Request) {
  let body: any;
  try { body = await request.json(); } catch { return erro("JSON inválido.", 400); }
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return erro("id é obrigatório.", 400);

  let encontrado = false;
  try {
    await atualizarRegistros((atual) => {
      encontrado = atual.some((r) => r.id === id);
      return atual.filter((r) => r.id !== id);
    }, `Remove registro ${id}`);
  } catch (e) {
    return erro("Não foi possível excluir o registro. Tente novamente.", 502);
  }
  if (!encontrado) return erro("Registro não encontrado.", 404);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Rodar o teste e ver passar**

Run: `npm run test -- app/api/registros/route.test.ts`
Expected: PASS (todos os casos).

- [ ] **Step 5: Commit**

```bash
git add app/api/registros/route.ts app/api/registros/route.test.ts
git commit -m "feat: rotas de API para registros (GET/POST/PUT/DELETE)"
```

---

### Task 4: Frontend (layout + página única)

**Files:**
- Create: `app/layout.tsx`
- Create: `app/globals.css`
- Create: `app/page.tsx`

**Interfaces:**
- Consumes: rotas `/api/registros` (GET/POST/PUT/DELETE); tipo `Registro`.
- Produces: UI completa (sem export de funções para outras tasks).

- [ ] **Step 1: Criar `app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Encontro da Família",
  description: "Registre quando você vai chegar ao encontro da família.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Criar `app/globals.css`**

```css
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  background: #faf7f2;
  color: #2b2b2b;
}
.container { max-width: 720px; margin: 0 auto; padding: 24px 16px 64px; }
h1 { font-size: 1.6rem; margin: 0 0 4px; }
.sub { color: #6b6b6b; margin: 0 0 24px; }
.card { background: #fff; border: 1px solid #ece6dc; border-radius: 12px; padding: 16px; margin-bottom: 24px; }
label { display: block; font-size: 0.85rem; font-weight: 600; margin: 12px 0 4px; }
input { width: 100%; padding: 10px 12px; border: 1px solid #d6cfc2; border-radius: 8px; font-size: 1rem; }
button { cursor: pointer; border: none; border-radius: 8px; font-size: 0.95rem; padding: 10px 16px; }
.btn-primary { background: #c0392b; color: #fff; width: 100%; margin-top: 16px; font-weight: 600; }
.btn-primary:disabled { opacity: 0.6; cursor: default; }
.lista { list-style: none; padding: 0; margin: 0; }
.item { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid #ece6dc; border-radius: 10px; margin-bottom: 8px; background: #fff; }
.item .info { flex: 1; }
.item .nome { font-weight: 600; }
.item .meta { font-size: 0.85rem; color: #6b6b6b; }
.acoes button { background: transparent; color: #c0392b; padding: 6px 8px; font-size: 0.85rem; }
.erro { color: #c0392b; font-size: 0.9rem; margin-top: 8px; }
.vazio { color: #6b6b6b; text-align: center; padding: 24px 0; }
@media (max-width: 480px) { .item { flex-wrap: wrap; } }
```

- [ ] **Step 3: Criar `app/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import type { Registro } from "@/lib/types";

function formatarData(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export default function Home() {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [dataChegada, setDataChegada] = useState("");
  const [pessoas, setPessoas] = useState(1);

  async function carregar() {
    setCarregando(true);
    setErro("");
    try {
      const res = await fetch("/api/registros");
      if (!res.ok) throw new Error();
      const json = await res.json();
      setRegistros(json.registros);
    } catch {
      setErro("Não foi possível carregar a lista. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  function limpar() {
    setEditandoId(null);
    setNome("");
    setDataChegada("");
    setPessoas(1);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro("");
    const payload = { nome, dataChegada, pessoas, ...(editandoId ? { id: editandoId } : {}) };
    try {
      const res = await fetch("/api/registros", {
        method: editandoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.erro || "Não foi possível salvar.");
      }
      limpar();
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  function editar(r: Registro) {
    setEditandoId(r.id);
    setNome(r.nome);
    setDataChegada(r.dataChegada);
    setPessoas(r.pessoas);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function excluir(id: string) {
    if (!confirm("Excluir este registro?")) return;
    setErro("");
    try {
      const res = await fetch("/api/registros", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error();
      if (editandoId === id) limpar();
      await carregar();
    } catch {
      setErro("Não foi possível excluir. Tente novamente.");
    }
  }

  const ordenados = [...registros].sort((a, b) => a.dataChegada.localeCompare(b.dataChegada));

  return (
    <main className="container">
      <h1>Encontro da Família 🎉</h1>
      <p className="sub">Anote quando você vai chegar e quantas pessoas vêm com você.</p>

      <form className="card" onSubmit={salvar}>
        <label htmlFor="nome">Seu nome</label>
        <input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Tia Maria" required />

        <label htmlFor="data">Data de chegada</label>
        <input id="data" type="date" value={dataChegada} onChange={(e) => setDataChegada(e.target.value)} required />

        <label htmlFor="pessoas">Quantas pessoas vêm (incluindo você)</label>
        <input id="pessoas" type="number" min={1} value={pessoas} onChange={(e) => setPessoas(Number(e.target.value))} required />

        <button className="btn-primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : editandoId ? "Salvar alteração" : "Confirmar presença"}
        </button>
        {editandoId && (
          <button type="button" onClick={limpar} style={{ marginTop: 8, width: "100%", background: "#eee" }}>
            Cancelar edição
          </button>
        )}
        {erro && <p className="erro">{erro}</p>}
      </form>

      {carregando ? (
        <p className="vazio">Carregando...</p>
      ) : ordenados.length === 0 ? (
        <p className="vazio">Ninguém confirmou ainda. Seja o primeiro!</p>
      ) : (
        <ul className="lista">
          {ordenados.map((r) => (
            <li className="item" key={r.id}>
              <div className="info">
                <div className="nome">{r.nome}</div>
                <div className="meta">Chega em {formatarData(r.dataChegada)} · {r.pessoas} {r.pessoas === 1 ? "pessoa" : "pessoas"}</div>
              </div>
              <div className="acoes">
                <button onClick={() => editar(r)}>Editar</button>
                <button onClick={() => excluir(r.id)}>Excluir</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
```

- [ ] **Step 4: Verificar build**

Run: `npm run build`
Expected: build conclui sem erros de tipo (compila rota e página).

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx app/globals.css app/page.tsx
git commit -m "feat: pagina unica com formulario e lista de registros"
```

---

### Task 5: Documentação de deploy + arquivo de exemplo de env

**Files:**
- Create: `README.md`
- Create: `.env.local.example`

**Interfaces:**
- Consumes: nada. Documenta env vars e passos de deploy.
- Produces: instruções.

- [ ] **Step 1: Criar `.env.local.example`**

```bash
# Token fine-grained do GitHub com permissão de conteúdo (read/write) no repo de dados
GITHUB_TOKEN=
# Repositório de dados no formato owner/repo (separado do repo de deploy)
GITHUB_DATA_REPO=usuario/encontro-dados
# Caminho do arquivo de dados dentro do repo
GITHUB_DATA_PATH=data.json
# Branch onde o arquivo é gravado
GITHUB_DATA_BRANCH=main
```

- [ ] **Step 2: Criar `README.md`**

````markdown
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
````

- [ ] **Step 3: Commit**

```bash
git add README.md .env.local.example
git commit -m "docs: instrucoes de deploy e exemplo de variaveis de ambiente"
```

---

## Notas de cobertura (self-review)

- Persistência via commit no GitHub → Task 2 (`gravar`/`atualizarRegistros`) + Task 5 (docs).
- Concorrência/retry de conflito → Task 2 (`atualizarRegistros`, teste de 409).
- Token só no servidor → Task 2 (`config()` lê `process.env`); UI nunca recebe token.
- Campos nome/dataChegada/pessoas + validação → Task 1.
- Add/editar/excluir por qualquer um → Task 3 (rotas) + Task 4 (UI).
- Ordenação por data → Task 4 (`ordenados`).
- Resiliência de leitura/erros amigáveis → Task 3 (status 502) + Task 4 (mensagens).
- Deploy na Vercel + env vars → Task 5.
