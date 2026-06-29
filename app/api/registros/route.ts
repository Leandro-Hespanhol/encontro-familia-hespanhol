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
