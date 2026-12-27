/** O que o site e a API trocam entre si. Os campos e os valores são em inglês, com os mesmos nomes dos dados abertos. */
import type { DesenhoDaApi } from './desenho';

/** O idioma, como na API e nos dados abertos. */
export type Lingua = 'pt-BR' | 'en';
export const linguaDe = (idioma: 'pt' | 'en'): Lingua => (idioma === 'pt' ? 'pt-BR' : 'en');

export interface Pessoa { login: string; avatar: string }
export interface Votos { totals: Record<string, number>; mine: string[]; favorites: string[] }
export interface Voto { total: number; mine: boolean }
export interface Comentario { id: string; author: Pessoa | null; createdAt: string; text: string; url: string; replies: Comentario[] }
/** `author` é o login de quem teve a ideia; `pinned`, o comentário que essa pessoa pôs no topo; `following`, se quem entrou recebe os avisos do GitHub. */
export interface Conversa { url: string; following: boolean; total: number; author: string | null; pinned: string | null; comments: Comentario[] }
/** Uma ideia enviada que ainda não está no site. `note` é o último comentário de quem revisa. */
export interface Enviada { url: string; createdAt: string; status: 'pending' | 'approved' | 'declined'; texts: Partial<Record<Lingua, { name: string; description: string }>>; note?: string }
export interface Minhas { published: string[]; archived: string[]; submitted: Enviada[] }
/** `drawingIdea` descreve um desenho em palavras; `drawing` é o desenho feito no site. */
export interface Envio {
  language: Lingua; name: string; description: string; otherName?: string; otherDescription?: string; type: string; tags?: string[]; author?: string; link?: string; colors?: string;
  drawingIdea?: string; drawing?: DesenhoDaApi; acceptsLicense: boolean; acceptsDrawingLicense?: boolean;
}
/** Um desenho enviado que ainda não está no site. Só o Teles e quem o fez conseguem ver. */
export interface Pendente { number: number; url: string; name: string; description: string; type?: string; author: string; approved: boolean; ideaPublished: boolean; drawing: DesenhoDaApi }
export interface Pendentes { reviewer: boolean; drawings: Pendente[] }

export const LIMITES = { name: 60, description: 200, otherName: 60, otherDescription: 200, drawingIdea: 140, author: 60, link: 200, colors: 3, comment: 5000 } as const;

/** Separa os endereços do resto do texto, para virarem links sem usar HTML de terceiros. */
export function comLinks(texto: string): { texto: string; link?: string }[] {
  return texto.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'])/).map((parte, i) => (i % 2 ? { texto: parte, link: parte } : { texto: parte })).filter((p) => p.texto);
}
