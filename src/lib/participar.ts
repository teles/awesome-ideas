/** O que o site e a API trocam entre si. */
import type { Desenho } from './desenho';

export interface Pessoa { login: string; avatar: string }
export interface Votos { totais: Record<string, number>; meus: string[]; favoritas: string[] }
export interface Voto { total: number; meu: boolean }
export interface Comentario { id: string; autor: Pessoa | null; data: string; texto: string; url: string; respostas: Comentario[] }
/** `autor` é o login de quem teve a ideia; `fixado`, o comentário que essa pessoa pôs no topo; `acompanha`, se quem entrou recebe os avisos do GitHub. */
export interface Conversa { url: string; acompanha: boolean; total: number; autor: string | null; fixado: string | null; comentarios: Comentario[] }
/** Uma ideia enviada que ainda não está no site. `recado` é o último comentário de quem revisa. */
export interface Enviada { url: string; data: string; estado: 'analise' | 'aprovada' | 'recusada'; textos: Partial<Record<'pt' | 'en', { nome: string; texto: string }>>; recado?: string }
export interface Minhas { publicadas: string[]; arquivadas: string[]; enviadas: Enviada[] }
export interface Envio { idioma: 'pt' | 'en'; nome: string; descricao: string; outroNome?: string; outroDescricao?: string; tipo: string; autor?: string; link?: string; cores?: string; desenho?: string; feito?: Desenho; aceite: boolean; aceiteDesenho?: boolean }
/** Um desenho enviado que ainda não está no site. Só o Teles e quem o fez conseguem ver. */
export interface Pendente { numero: number; url: string; nome: string; texto: string; tipo?: string; autor: string; aprovado: boolean; ideiaNoAr: boolean; desenho: Desenho }
export interface Pendentes { revisa: boolean; desenhos: Pendente[] }

export const LIMITES = { nome: 60, descricao: 200, outroNome: 60, outroDescricao: 200, desenho: 140, autor: 60, link: 200, cores: 3, comentario: 5000 } as const;

/** Separa os endereços do resto do texto, para virarem links sem usar HTML de terceiros. */
export function comLinks(texto: string): { texto: string; link?: string }[] {
  return texto.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'])/).map((parte, i) => (i % 2 ? { texto: parte, link: parte } : { texto: parte })).filter((p) => p.texto);
}
