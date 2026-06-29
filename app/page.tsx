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
