import dados from '../data/ideias.json';
import { montarPaleta, type EscolhaWada, type Paleta } from './cores';
import { lista, type Autor } from './lista';

export type Idioma = 'pt' | 'en';
export type Status = 'aberta' | 'existe' | 'arquivada';
export type Tipo = 'app' | 'site' | 'bookmarklet' | 'extensao' | 'jogo' | 'bot' | 'dispositivo';

/** Tempo até a primeira versão: 1 fim de semana, 2 algumas semanas, 3 projeto grande. */
export type Tamanho = 1 | 2 | 3;
export const TAMANHOS: Tamanho[] = [1, 2, 3];

interface Registro {
  slug: string; tipo: Tipo; tamanho: Tamanho; status: Status;
  /** Texto mais curto que o da lista, só para o site. */
  resumo?: Partial<Record<Idioma, string>>; projeto?: string; motivo?: Record<Idioma, string>; wada?: EscolhaWada;
}
export interface Texto { nome: string; descricao: string }
export interface Ideia {
  id: string; tipo: Tipo; tamanho: Tamanho; status: Status; projeto?: string; autor: Autor; discussao?: number;
  motivo?: Record<Idioma, string>; paleta: Paleta; doodle: string; textos: Record<Idioma, Texto>;
}

const TELES: Autor = { nome: 'Teles', link: 'https://github.com/teles' };
export const totalDaLista = lista.length;
export const META = 501;
const doodles = import.meta.glob<string>('../doodles/*.svg', { query: '?raw', import: 'default', eager: true });

export const ideias: Ideia[] = (dados as Registro[]).map((r) => {
  const item = lista.find((i) => i.slug === r.slug);
  if (!item) throw new Error(`"${r.slug}" não está em lista/ideias.json`);
  const doodle = doodles[`../doodles/${r.slug}.svg`];
  if (!doodle) throw new Error(`Falta o doodle src/doodles/${r.slug}.svg`);
  return {
    id: r.slug, tipo: r.tipo, tamanho: r.tamanho, status: r.status, projeto: r.projeto, autor: item.autor ?? TELES, discussao: item.discussao, motivo: r.motivo,
    paleta: montarPaleta(r.wada), doodle,
    textos: { pt: { nome: item.pt.nome, descricao: r.resumo?.pt ?? item.pt.texto }, en: { nome: item.en.nome, descricao: r.resumo?.en ?? item.en.texto } },
  };
});

/** Da mais nova para a mais antiga, como na lista. */
export const recentes = lista.flatMap((i) => ideias.find((x) => x.id === i.slug) ?? []);

export function parecidas(ideia: Ideia, quantidade = 3) {
  const outras = ideias.filter((i) => i.id !== ideia.id && i.status !== 'arquivada');
  return [...outras.filter((i) => i.tipo === ideia.tipo), ...outras.filter((i) => i.tipo !== ideia.tipo)].slice(0, quantidade);
}
