/** O que o site e a API trocam entre si. */
export interface Pessoa { login: string; avatar: string }
export interface Votos { totais: Record<string, number>; meus: string[] }
export interface Voto { total: number; meu: boolean }
export interface Comentario { id: string; autor: Pessoa | null; data: string; texto: string; url: string; respostas: Comentario[] }
export interface Conversa { url: string; total: number; comentarios: Comentario[] }
export interface Envio { idioma: 'pt' | 'en'; nome: string; descricao: string; outroNome?: string; outroDescricao?: string; tipo: string; autor?: string; link?: string; cores?: string; desenho?: string; aceite: boolean }

export const LIMITES = { nome: 60, descricao: 200, outroNome: 60, outroDescricao: 200, desenho: 140, autor: 60, link: 200, cores: 3, comentario: 5000 } as const;

/** Com poucos votos, a ordem "Mais curtidas" não diria nada. */
export const temRanking = (totais: Record<string, number>) => Object.values(totais).filter((n) => n >= 3).length >= 10;

/** Separa os endereços do resto do texto, para virarem links sem usar HTML de terceiros. */
export function comLinks(texto: string): { texto: string; link?: string }[] {
  return texto.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'])/).map((parte, i) => (i % 2 ? { texto: parte, link: parte } : { texto: parte })).filter((p) => p.texto);
}
