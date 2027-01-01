import dados from '../data/apresentacao.json';
import { montarPaleta, type EscolhaWada, type Paleta } from './cores';
import { escolherDoDia, hojeEmSaoPaulo } from './dia';
import { lista, type Autor } from './lista';

export type Idioma = 'pt' | 'en';
export type Status = 'aberta' | 'feita' | 'existe' | 'arquivada';
export const ESTADOS: Status[] = ['aberta', 'feita', 'existe', 'arquivada'];
export type Tipo = 'app' | 'site' | 'bookmarklet' | 'extensao' | 'jogo' | 'bot' | 'dispositivo' | 'ferramenta';

/** Tempo até a primeira versão: 1 fim de semana, 2 algumas semanas, 3 projeto grande. */
export type Tamanho = 1 | 2 | 3;
export const TAMANHOS: Tamanho[] = [1, 2, 3];

interface Registro {
  slug: string; tamanho?: Tamanho; status: Status;
  /** O dia em que ela sai como ideia do dia, na frente da fila. */
  estreia?: string;
  /** Texto mais curto que o da lista, só para o site. */
  resumo?: Partial<Record<Idioma, string>>; projeto?: string; motivo?: Record<Idioma, string>; wada?: EscolhaWada;
  /** Quem construiu, quando a ideia saiu do papel. Pode não ser quem teve a ideia. */
  feitoPor?: Autor;
  /** Quem fez o desenho, quando não foi o Teles. */
  desenhista?: Autor;
  /** O desenho saiu do robô da etiqueta "draw". */
  comIA?: boolean;
}
export interface Texto { nome: string; descricao: string }
/** As que ainda não têm desenho vêm sem `doodle` e sem `tamanho`. As desenhadas no formulário também podem estar sem `tamanho`. */
export interface Ideia {
  id: string; tipo: Tipo; tamanho?: Tamanho; status: Status; estreia?: string; projeto?: string; autor: Autor; discussao?: number;
  assuntos: string[]; motivo?: Record<Idioma, string>; paleta: Paleta; doodle?: string; desenhista?: Autor; comIA?: boolean; feitoPor?: Autor; textos: Record<Idioma, Texto>;
}

const TELES: Autor = { nome: 'Teles', link: 'https://github.com/teles' };
export const META = 501;
const doodles = import.meta.glob<string>('../doodles/*.svg', { query: '?raw', import: 'default', eager: true });

/** No README, um texto pode ter links em Markdown. No site, fica só a palavra. */
const semLinks = (texto: string) => texto.replace(/\[([^\]]+)\]\(https?:[^)]+\)/g, '$1');
const registros = new Map((dados as Registro[]).map((r) => [r.slug, r]));
for (const slug of registros.keys()) if (!lista.some((i) => i.slug === slug)) throw new Error(`"${slug}" não está em lista/ideias.json`);

/** Da mais nova para a mais antiga, como na lista. */
export const recentes: Ideia[] = lista.map((item) => {
  const r = registros.get(item.slug);
  const doodle = r && doodles[`../doodles/${item.slug}.svg`];
  if (r && !doodle) throw new Error(`Falta o doodle src/doodles/${item.slug}.svg`);
  return {
    id: item.slug, tipo: item.tipo as Tipo, tamanho: r?.tamanho, status: r?.status ?? 'aberta', estreia: r?.estreia, projeto: r?.projeto, autor: item.autor ?? TELES, discussao: item.discussao, assuntos: item.assuntos ?? [], motivo: r?.motivo,
    paleta: montarPaleta(r?.wada), doodle, desenhista: r?.desenhista, comIA: r?.comIA, feitoPor: r?.feitoPor,
    textos: { pt: { nome: item.pt.nome, descricao: r?.resumo?.pt ?? semLinks(item.pt.texto) }, en: { nome: item.en.nome, descricao: r?.resumo?.en ?? semLinks(item.en.texto) } },
  };
});
/** As arquivadas têm página, mas não contam. */
export const ativas = recentes.filter((i) => i.status !== 'arquivada');
export const totalDaLista = ativas.length;
export const temDesenho = (i: Ideia) => !!i.doodle;
/** As com desenho, na ordem em que foram desenhadas: é a fila da ideia do dia. Quem tem `estreia` passa na frente. */
export const desenhadas = [...registros.keys()].map((slug) => recentes.find((i) => i.id === slug)!);
/** A fila da ideia do dia: só as abertas. É a mesma na página inicial, no RSS e nos dados abertos. */
export const fila = desenhadas.filter((i) => i.status === 'aberta');
export const ideiaDoDia = (dia = hojeEmSaoPaulo()) => escolherDoDia(fila, dia);
/** Primeiro as com desenho: é a ordem em que as parecidas são procuradas. */
export const noMural = [...recentes.filter(temDesenho), ...recentes.filter((i) => !temDesenho(i))];

/** Calculadas na publicação por ferramentas/lista/parecidas.ts. Uma ideia que ainda não tem cálculo mostra outras do mesmo tipo. */
const [calculadas = {}] = Object.values(import.meta.glob<Record<string, string[]>>('../../lista/parecidas.json', { import: 'parecidas', eager: true }));
export function parecidas(ideia: Ideia, quantidade = 3) {
  const outras = noMural.filter((i) => i.id !== ideia.id && i.status !== 'arquivada');
  const proximas = (Object.hasOwn(calculadas, ideia.id) ? calculadas[ideia.id] : []).flatMap((slug) => outras.find((i) => i.id === slug) ?? []);
  return [...new Set([...proximas, ...outras.filter((i) => i.tipo === ideia.tipo), ...outras])].slice(0, quantidade);
}
