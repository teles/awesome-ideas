import type { Pessoa } from '../src/lib/participar';

export interface Sessao { token: string; eu: Pessoa; expira: number }
/** O token do GitHub vale 8 horas. Depois disso, a pessoa entra de novo com um clique. */
export const DURACAO = 8 * 60 * 60;

const texto = new TextEncoder();
export const base64url = (dados: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(dados))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deBase64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const sha256 = (s: string) => crypto.subtle.digest('SHA-256', texto.encode(s));
export const aleatorio = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

const chaveDe = async (segredo: string) => crypto.subtle.importKey('raw', await sha256(segredo), 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Cifra o conteúdo do cookie. O `uso` impede que um cookie sirva no lugar do outro. */
export async function fechar(dados: unknown, segredo: string, uso: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: texto.encode(uso) }, await chaveDe(segredo), texto.encode(JSON.stringify(dados)));
  return `${base64url(iv)}.${base64url(cifrado)}`;
}
export async function abrir<T>(cookie: string | undefined, segredo: string, uso: string): Promise<T | null> {
  try {
    const [iv, cifrado] = cookie!.split('.').map(deBase64url);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: texto.encode(uso) }, await chaveDe(segredo), cifrado)));
  } catch { return null; }
}

// Fora do HTTPS só existe o ambiente local, e nele nem todo navegador aceita cookie seguro.
const nomeDo = (req: Request, nome: string) => (new URL(req.url).protocol === 'https:' ? `__Host-${nome}` : nome);
export function lerCookie(req: Request, nome: string) {
  const inicio = `${nomeDo(req, nome)}=`;
  return req.headers.get('Cookie')?.split(/;\s*/).find((c) => c.startsWith(inicio))?.slice(inicio.length);
}
export function cookie(req: Request, nome: string, valor: string, duracao: number) {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${nomeDo(req, nome)}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${duracao}${seguro}`;
}
