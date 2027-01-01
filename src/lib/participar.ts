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
export interface Pendente { number: number; url: string; name: string; description: string; type?: string; author: string; approved: boolean; ideaPublished: boolean; madeWithAI?: true; drawing: DesenhoDaApi }
export interface Pendentes { reviewer: boolean; drawings: Pendente[] }

export const LIMITES = { name: 60, description: 200, otherName: 60, otherDescription: 200, drawingIdea: 140, author: 60, link: 200, colors: 3, comment: 5000 } as const;

/** Separa os endereços do resto do texto, para virarem links sem usar HTML de terceiros. */
export function comLinks(texto: string): { texto: string; link?: string }[] {
  return texto.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]}'])/).map((parte, i) => (i % 2 ? { texto: parte, link: parte } : { texto: parte })).filter((p) => p.texto);
}

const mesmo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const MENCAO = /(?<![\w@/.-])@([a-z\d](?:[a-z\d-]*[a-z\d])?)(?![\w/-])/gi;
/** Como `comLinks`, e o @nome de quem está na conversa leva ao perfil. Os outros ficam como texto: `@media` ou um pacote do npm não são pessoas. */
export function comPessoas(texto: string, logins: string[]): { texto: string; link?: string }[] {
  return comLinks(texto).flatMap((parte) => {
    if (parte.link) return [parte];
    const pedacos: { texto: string; link?: string }[] = [];
    let fim = 0;
    for (const achado of parte.texto.matchAll(MENCAO)) {
      const login = logins.find((l) => mesmo(l, achado[1]));
      if (!login) continue;
      pedacos.push({ texto: parte.texto.slice(fim, achado.index) }, { texto: achado[0], link: `https://github.com/${login}` });
      fim = achado.index + achado[0].length;
    }
    return [...pedacos, { texto: parte.texto.slice(fim) }].filter((p) => p.texto);
  });
}

/** O @nome que está sendo escrito logo antes do cursor: onde começa e as letras que já tem. */
export function nomeEmCurso(texto: string, cursor: number): { inicio: number; letras: string } | null {
  const letras = texto.slice(0, cursor).match(/(?<![\w@/.-])@([a-z\d-]*)$/i)?.[1];
  return letras === undefined || /^[\w-]/.test(texto.slice(cursor)) ? null : { inicio: cursor - letras.length - 1, letras };
}

/** Quem dá para chamar numa conversa: quem teve a ideia e quem comentou, sem repetir e sem a própria pessoa. */
export function quemEstaNaConversa({ author, comments }: Pick<Conversa, 'author' | 'comments'>, eu?: string): { login: string; avatar?: string }[] {
  const pessoas = comments.flatMap((c) => [c, ...c.replies]).flatMap((c) => c.author ?? []);
  const autor = author ? [pessoas.find((p) => mesmo(p.login, author)) ?? { login: author }] : [];
  return [...autor, ...pessoas].filter((p, i, todas) => !(eu && mesmo(p.login, eu)) && todas.findIndex((outra) => mesmo(outra.login, p.login)) === i);
}
