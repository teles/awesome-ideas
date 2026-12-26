import dados from '../src/data/ideias.json';
import { acharParecidas, decodificar, MODELO, prepararTexto, type Base } from '../src/lib/semelhanca';

export interface EnvIA {
  AI?: { run(modelo: string, entrada: { text: string[] }): Promise<unknown> };
  /** Os arquivos do próprio site. */
  ASSETS?: { fetch(url: URL): Promise<Response> };
}
export const ARQUIVO = '/similar.bin';
const POR_HORA = 60;

let base: Promise<Base | null> | undefined;
export const esquecerBase = () => { base = undefined; usos.clear(); };
async function carregar(env: EnvIA, site: string) {
  const r = await env.ASSETS!.fetch(new URL(ARQUIVO, site));
  // Sem o arquivo, a Cloudflare responde com a página de erro.
  return r.ok && !r.headers.get('Content-Type')?.includes('html') ? decodificar(await r.arrayBuffer()) : null;
}

/** Um limite simples por pessoa, em cada servidor: basta para ninguém gastar a cota sem querer. */
const usos = new Map<string, { hora: number; vezes: number }>();
export function passouDoLimite(login: string) {
  const hora = Math.floor(Date.now() / 3_600_000);
  const atual = usos.get(login);
  const vezes = atual?.hora === hora ? atual.vezes + 1 : 1;
  if (usos.size > 5000) usos.clear();
  usos.set(login, { hora, vezes });
  return vezes > POR_HORA;
}

/** O endereço das ideias parecidas com o texto. Sem a IA ou sem o arquivo, nenhuma: o aviso é uma ajuda, não uma barreira. */
export async function parecidasCom(env: EnvIA, site: string, nome: string, descricao: string): Promise<string[]> {
  if (!env.AI || !env.ASSETS) return [];
  try {
    base ??= carregar(env, site).catch(() => null);
    const achada = await base;
    if (!achada) { base = undefined; return []; }
    const { data } = (await env.AI.run(MODELO, { text: [prepararTexto(nome, descricao)] })) as { data: number[][] };
    const arquivadas = new Set(dados.filter((d) => d.status === 'arquivada').map((d) => d.slug));
    return acharParecidas(data, achada, { quantas: 10 }).filter((slug) => !arquivadas.has(slug)).slice(0, 3);
  } catch (e) {
    console.error('parecidas', e);
    return [];
  }
}
