/** Busca e ordem da página com todas as ideias. */
const LETRAS = /[\p{L}\p{N}]+/gu;
export const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const palavras = (texto: string) => semAcento(texto).match(LETRAS) ?? [];

/** Tira plural, gênero e diminutivo, para "gato" achar "gatinhos". */
const raiz = (palavra: string) => [/(inh|it)[ao]s?$/, /[aoe]?s?$/].map((fim) => palavra.replace(fim, '')).find((r) => r.length > 2 && r !== palavra) ?? palavra;
const bate = (palavra: string, buscada: string) => palavra.startsWith(buscada) || raiz(palavra) === raiz(buscada);

/** Todas as palavras buscadas precisam aparecer. Basta o começo de cada uma. */
export const combina = (doTexto: string[], buscadas: string[]) => buscadas.every((b) => doTexto.some((p) => bate(p, b)));

/** Divide o texto para destacar as palavras encontradas, sem perder nenhum caractere. */
export function trechos(texto: string, buscadas: string[]): { texto: string; achou: boolean }[] {
  const partes: { texto: string; achou: boolean }[] = [];
  let fim = 0;
  for (const m of texto.normalize('NFC').matchAll(LETRAS)) {
    if (!buscadas.some((b) => bate(semAcento(m[0]), b))) continue;
    if (m.index > fim) partes.push({ texto: texto.normalize('NFC').slice(fim, m.index), achou: false });
    partes.push({ texto: m[0], achou: true });
    fim = m.index + m[0].length;
  }
  if (fim < texto.length) partes.push({ texto: texto.normalize('NFC').slice(fim), achou: false });
  return partes;
}

export const ORDENS = ['recentes', 'antigas', 'curtidas', 'menores', 'nome', 'acaso'] as const;
export type Ordem = (typeof ORDENS)[number];
export interface Ordenavel { id: string; nome: string; tamanho?: number }

/** A mesma semente dá sempre a mesma ordem, para as páginas e o botão voltar não embaralharem de novo. */
function sorteio(id: string, semente: number) {
  let h = semente ^ 0x9e3779b9;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Recebe a lista da mais nova para a mais antiga. Os empates seguem essa ordem. */
export function ordenar<T extends Ordenavel>(lista: T[], ordem: string, { totais = {}, semente = 0, lingua = 'pt-BR' }: { totais?: Record<string, number>; semente?: number; lingua?: string } = {}): T[] {
  const copia = [...lista];
  if (ordem === 'antigas') return copia.reverse();
  if (ordem === 'curtidas') return copia.sort((a, b) => (totais[b.id] ?? 0) - (totais[a.id] ?? 0));
  if (ordem === 'menores') return copia.sort((a, b) => (a.tamanho || 9) - (b.tamanho || 9));
  if (ordem === 'nome') return copia.sort((a, b) => a.nome.localeCompare(b.nome, lingua, { numeric: true }));
  if (ordem === 'acaso') return copia.sort((a, b) => sorteio(a.id, semente) - sorteio(b.id, semente));
  return copia;
}
