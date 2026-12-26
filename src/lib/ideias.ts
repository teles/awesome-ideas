import readme from '../../lista/README.md?raw';
import autores from '../data/autores.json';
import dados from '../data/ideias.json';
import { montarPaleta, type EscolhaWada, type Paleta } from './cores';
import { contarIdeias, lerReadme } from './readme';

export type Idioma = 'pt' | 'en';
export type Status = 'aberta' | 'existe' | 'arquivada';
export type Tipo = 'app' | 'site' | 'bookmarklet' | 'extensao' | 'jogo' | 'bot' | 'dispositivo';

/** Tempo até a primeira versão: 1 fim de semana, 2 algumas semanas, 3 projeto grande. */
export type Tamanho = 1 | 2 | 3;
export const TAMANHOS: Tamanho[] = [1, 2, 3];

export interface Autor { nome: string; link?: string }

interface Registro {
  slug: string; numero: number; nome: string; tipo: Tipo; tamanho: Tamanho; status: Status;
  resumo?: string; discussao?: number; projeto?: string; motivo?: Record<Idioma, string>;
  wada?: EscolhaWada; en: { slug: string; nome: string; descricao: string };
}
export interface Texto { slug: string; nome: string; descricao: string }
export interface Ideia {
  id: string; numero: number; tipo: Tipo; tamanho: Tamanho; status: Status; projeto?: string; autor: Autor; discussao?: number;
  motivo?: Record<Idioma, string>; paleta: Paleta; doodle: string; textos: Record<Idioma, Texto>;
}

const TELES: Autor = { nome: 'Teles', link: 'https://github.com/teles' };
/** Quem escreveu a ideia. O que não está em autores.json é do Teles. */
export const autorDe = (nome: string): Autor => (autores as Record<string, Autor>)[nome] ?? TELES;

const doReadme = lerReadme(readme);
export const totalDaLista = contarIdeias(readme);
export const META = 501;
const doodles = import.meta.glob<string>('../doodles/*.svg', { query: '?raw', import: 'default', eager: true });

export const ideias: Ideia[] = (dados as Registro[]).map((r) => {
  const original = doReadme.get(r.nome);
  if (!original) throw new Error(`"${r.nome}" não está no README`);
  const doodle = doodles[`../doodles/${r.slug}.svg`];
  if (!doodle) throw new Error(`Falta o doodle src/doodles/${r.slug}.svg`);
  return {
    id: r.slug, numero: r.numero, tipo: r.tipo, tamanho: r.tamanho, status: r.status, projeto: r.projeto, autor: autorDe(r.nome), discussao: r.discussao, motivo: r.motivo,
    paleta: montarPaleta(r.wada), doodle,
    textos: { pt: { slug: r.slug, nome: r.nome, descricao: r.resumo ?? original }, en: r.en },
  };
});

export const porNumero = [...ideias].sort((a, b) => a.numero - b.numero);

export function parecidas(ideia: Ideia, quantidade = 3) {
  const outras = ideias.filter((i) => i.id !== ideia.id && i.status !== 'arquivada');
  return [...outras.filter((i) => i.tipo === ideia.tipo), ...outras.filter((i) => i.tipo !== ideia.tipo)].slice(0, quantidade);
}
