/** Calcula as ideias mais parecidas de cada ideia, pelo significado e pelos assuntos, e guarda em lista/parecidas.json. Só recalcula quando algum texto ou assunto muda.
 *  Também põe em public/similar.bin os vetores que o formulário usa para avisar de ideia repetida. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { codificar, criarBase, MODELO, prepararTexto, type Vetorizar } from '../../src/lib/semelhanca.ts';
import { lerIdeias } from './montar.ts';

export interface Parecidas { versao: string; parecidas: Record<string, string[]> }
/** Mais do que o site mostra, porque as arquivadas saem depois. */
const QUANTAS = 8;
/** Quanto um assunto em comum aproxima duas ideias. Com 0,2, cerca de 70% das parecidas pelo texto continuam entre as três primeiras. */
export const PESO_DO_ASSUNTO = 0.2;

const textosDe = (ideias: ItemDaLista[]) => (['pt', 'en'] as const).map((l) => ideias.map((i) => prepararTexto(i[l].nome, i[l].texto)));
const versaoDe = (ideias: ItemDaLista[]) => createHash('sha256').update(JSON.stringify([MODELO, QUANTAS, PESO_DO_ASSUNTO, ideias.map((i) => [i.slug, i.assuntos ?? []]), textosDe(ideias)])).digest('hex').slice(0, 16);

const normalizar = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
export const semelhanca = (a: number[], b: number[]) => a.reduce((soma, x, i) => soma + x * b[i], 0);

/** Dividir um assunto raro, como Pomodoro, diz mais do que dividir um comum, como Programação. */
export function pontosPorAssunto(ideias: Pick<ItemDaLista, 'assuntos'>[]) {
  const usos = new Map<string, number>();
  for (const k of ideias.flatMap((i) => i.assuntos ?? [])) usos.set(k, (usos.get(k) ?? 0) + 1);
  const raridade = (k: string) => Math.log(ideias.length / usos.get(k)!) / Math.log(ideias.length);
  return (a: Pick<ItemDaLista, 'assuntos'>, b: Pick<ItemDaLista, 'assuntos'>) => (a.assuntos ?? []).filter((k) => b.assuntos?.includes(k)).reduce((soma, k) => soma + PESO_DO_ASSUNTO * raridade(k), 0);
}

/** Os vetores de cada idioma, na ordem da lista. */
export async function vetoresDaLista(ideias: ItemDaLista[], vetorizar: Vetorizar): Promise<number[][][]> {
  const vetores: number[][][] = [];
  for (const textos of textosDe(ideias)) {
    const v = await vetorizar(textos);
    if (v.length !== ideias.length) throw new Error(`A IA devolveu ${v.length} vetores para ${ideias.length} ideias.`);
    vetores.push(v);
  }
  return vetores;
}

export async function calcular(ideias: ItemDaLista[], vetorizar: Vetorizar): Promise<Parecidas> {
  const vetores = (await vetoresDaLista(ideias, vetorizar)).map((v) => v.map(normalizar));
  const pontos = pontosPorAssunto(ideias);
  const parecidas = Object.fromEntries(ideias.map((ideia, i) => [ideia.slug, ideias
    .map((outra, j) => ({ slug: outra.slug, nota: i === j ? -Infinity : vetores.reduce((soma, v) => soma + semelhanca(v[i], v[j]), pontos(ideia, outra)) }))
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
    console.log(`::warning::Não deu para recalcular as parecidas: ${(e as Error).message}`);
    return 'falhou';
  }
}

/** Na mesma execução, o mesmo texto não vai duas vezes à IA: a lista inteira é usada para as parecidas e para o aviso de repetida. */
export function comMemoria(vetorizar: Vetorizar): Vetorizar {
  const feitos = new Map<string, number[]>();
  return async (textos) => {
    const novos = [...new Set(textos.filter((t) => !feitos.has(t)))];
    const vetores = novos.length ? await vetorizar(novos) : [];
    if (vetores.length !== novos.length) throw new Error(`A IA devolveu ${vetores.length} vetores para ${novos.length} textos.`);
    novos.forEach((t, i) => feitos.set(t, vetores[i]));
    return textos.map((t) => feitos.get(t)!);
  };
}

/** Milissegundos antes de tentar de novo. Os testes zeram. */
export const tempos = { espera: 3000 };
export const pelaCloudflare = (conta: string, chave: string): Vetorizar => async (textos) => {
  const vetores: number[][] = [];
  for (let i = 0; i < textos.length; i += 50) {
    const pedir = () => fetch(`https://api.cloudflare.com/client/v4/accounts/${conta}/ai/run/${MODELO}`, {
      method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: textos.slice(i, i + 50) }), signal: AbortSignal.timeout(60_000),
    });
    let r = await pedir();
    // Ocupada ou com um erro passageiro: espera um pouco e tenta mais uma vez.
    if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, tempos.espera)); r = await pedir(); }
    if (!r.ok) throw new Error(`a Cloudflare respondeu ${r.status}`);
    vetores.push(...((await r.json()) as { result: { data: number[][] } }).result.data);
  }
  return vetores;
};

/** Refeito a cada publicação e fora do git. Sem ele, o site só deixa de avisar. */
export async function guardarVetores(vetorizar: Vetorizar, pasta = 'lista', destino = 'public/similar.bin') {
  try {
    const ideias = lerIdeias(pasta);
    writeFileSync(destino, codificar(criarBase(ideias.map((i) => i.slug), await vetoresDaLista(ideias, vetorizar))));
  } catch (e) { console.log(`::warning::O aviso de ideia repetida fica desligado até a próxima publicação: ${(e as Error).message}`); }
}

if (import.meta.main) {
  const { CLOUDFLARE_ACCOUNT_ID: conta, CLOUDFLARE_API_TOKEN: chave } = process.env;
  if (!conta || !chave) throw new Error('Faltam CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.');
  const vetorizar = comMemoria(pelaCloudflare(conta, chave));
  console.log(`Ideias parecidas: ${await atualizar(vetorizar)}.`);
  await guardarVetores(vetorizar);
}
