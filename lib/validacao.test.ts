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
