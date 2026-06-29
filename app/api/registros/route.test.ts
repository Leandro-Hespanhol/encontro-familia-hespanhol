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
