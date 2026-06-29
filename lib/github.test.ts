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
