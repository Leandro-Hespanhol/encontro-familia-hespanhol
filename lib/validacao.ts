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
