/** Calcula as ideias mais parecidas de cada ideia, pelo significado, e guarda em lista/parecidas.json. Só recalcula quando algum texto muda. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { lerIdeias } from './montar.ts';

export interface Parecidas { versao: string; parecidas: Record<string, string[]> }
export type Vetorizar = (textos: string[]) => Promise<number[][]>;
export const MODELO = '@cf/baai/bge-m3';
/** Mais do que o site mostra, porque as arquivadas saem depois. */
const QUANTAS = 8;

/** Sem o tipo no texto, "Bookmarklet que..." não deixa todos os bookmarklets parecidos. */
const FORMATO = /(?<!\p{L})(?:(?:uma?|an?|the) )?(?:bookmarklets?|sites?|websites?|aplicativos?|apps?|plugins?|extens(?:ão|ões|ions?)|addons?|bots?|plataforma|platform|web|chrome)(?: (?:que|para|de|that|for|to|where|em que))?(?!\p{L})/giu;
export const prepararTexto = (nome: string, texto: string) => `${nome}: ${texto.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')}`.replace(FORMATO, ' ').replace(/\s+/g, ' ').trim();

const textosDe = (ideias: ItemDaLista[]) => (['pt', 'en'] as const).map((l) => ideias.map((i) => prepararTexto(i[l].nome, i[l].texto)));
const versaoDe = (ideias: ItemDaLista[]) => createHash('sha256').update(JSON.stringify([MODELO, QUANTAS, ideias.map((i) => i.slug), textosDe(ideias)])).digest('hex').slice(0, 16);

const normalizar = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
export const semelhanca = (a: number[], b: number[]) => a.reduce((soma, x, i) => soma + x * b[i], 0);

export async function calcular(ideias: ItemDaLista[], vetorizar: Vetorizar): Promise<Parecidas> {
  const vetores: number[][][] = [];
  for (const textos of textosDe(ideias)) {
    const v = await vetorizar(textos);
    if (v.length !== ideias.length) throw new Error(`A IA devolveu ${v.length} vetores para ${ideias.length} ideias.`);
    vetores.push(v.map(normalizar));
  }
  const parecidas = Object.fromEntries(ideias.map((ideia, i) => [ideia.slug, ideias
    .map((outra, j) => ({ slug: outra.slug, nota: i === j ? -Infinity : vetores.reduce((soma, v) => soma + semelhanca(v[i], v[j]), 0) }))
    .filter((o) => o.slug !== ideia.slug).sort((a, b) => b.nota - a.nota).slice(0, QUANTAS).map((o) => o.slug)]));
  return { versao: versaoDe(ideias), parecidas };
}

/** Sem a IA, o último resultado continua valendo e a publicação segue. */
export async function atualizar(vetorizar: Vetorizar, pasta = 'lista'): Promise<'igual' | 'nova' | 'falhou'> {
  const arquivo = join(pasta, 'parecidas.json');
  const ideias = lerIdeias(pasta);
  const antes = existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, 'utf8')) as Parecidas) : null;
  if (antes?.versao === versaoDe(ideias)) return 'igual';
  try {
    const { versao, parecidas } = await calcular(ideias, vetorizar);
    const linhas = Object.entries(parecidas).map(([slug, outras]) => `    ${JSON.stringify(slug)}: ${JSON.stringify(outras)}`);
    writeFileSync(arquivo, `{\n  "versao": "${versao}",\n  "parecidas": {\n${linhas.join(',\n')}\n  }\n}\n`);
    return 'nova';
  } catch (e) {
    console.warn(`Não deu para recalcular as parecidas: ${(e as Error).message}`);
    return 'falhou';
  }
}

export const pelaCloudflare = (conta: string, chave: string): Vetorizar => async (textos) => {
  const vetores: number[][] = [];
  for (let i = 0; i < textos.length; i += 50) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${conta}/ai/run/${MODELO}`, {
      method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: textos.slice(i, i + 50) }), signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) throw new Error(`a Cloudflare respondeu ${r.status}`);
    vetores.push(...((await r.json()) as { result: { data: number[][] } }).result.data);
  }
  return vetores;
};

if (import.meta.main) {
  const { CLOUDFLARE_ACCOUNT_ID: conta, CLOUDFLARE_API_TOKEN: chave } = process.env;
  if (!conta || !chave) throw new Error('Faltam CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.');
  console.log(`Ideias parecidas: ${await atualizar(pelaCloudflare(conta, chave))}.`);
}
