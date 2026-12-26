import type { Comentario, Conversa, Envio, Pessoa, Voto, Votos } from './participar';

export class ErroApi extends Error {
  constructor(public status: number) { super(`api: ${status}`); }
}
async function pedir<T>(caminho: string, method = 'GET', corpo?: unknown): Promise<T> {
  const r = await fetch(`/api/${caminho}`, { method, headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new ErroApi(r.status);
  return r.json();
}
const umaVez = <T>(buscar: () => Promise<T>) => { let resposta: Promise<T> | undefined; return () => (resposta ??= buscar()); };

/** Quem está usando o site, ou null. As partes da página dividem a mesma consulta. */
export const eu = umaVez(() => pedir<Pessoa | null>('eu').catch(() => null));
export const votos = umaVez(() => pedir<Votos>('votos'));
export const votar = (id: string, ativo: boolean) => pedir<Voto>(`votos/${id}`, 'PUT', { ativo });
export const lerConversa = (id: string) => pedir<Conversa>(`comentarios/${id}`);
export const comentar = (id: string, texto: string) => pedir<Comentario>(`comentarios/${id}`, 'POST', { texto });
export const enviarIdeia = (envio: Envio) => pedir<{ url: string }>('ideias', 'POST', envio);
export const sair = () => pedir<null>('sair', 'POST');

/** Leva ao GitHub e volta para esta mesma página. */
export const entrar = () => { location.href = `/api/entrar?voltar=${encodeURIComponent(location.pathname + location.search)}`; };

/** Guarda o que a pessoa estava fazendo, para continuar depois do login. */
export const guardar = (chave: string, valor: unknown) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ } };
export function retomar<T>(chave: string): T | null {
  try {
    const valor = sessionStorage.getItem(chave);
    sessionStorage.removeItem(chave);
    return valor && JSON.parse(valor);
  } catch { return null; }
}

export function recado(texto: string) {
  const alvo = document.querySelector<HTMLElement>('[data-recado]')!;
  alvo.textContent = texto;
  setTimeout(() => { if (alvo.textContent === texto) alvo.textContent = ''; }, 6000);
}
