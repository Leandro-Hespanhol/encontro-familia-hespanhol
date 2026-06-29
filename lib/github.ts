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
