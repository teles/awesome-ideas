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
export const eu = umaVez(() => pedir<Pessoa | null>('me').catch(() => null));
export const votos = umaVez(() => pedir<Votos>('likes'));
export const votar = (id: string, ativo: boolean) => pedir<Voto>(`likes/${id}`, 'PUT', { ativo });
export const lerConversa = (id: string) => pedir<Conversa>(`comments/${id}`);
export const comentar = (id: string, texto: string) => pedir<Comentario>(`comments/${id}`, 'POST', { texto });
export const enviarIdeia = (envio: Envio) => pedir<{ url: string }>('ideas', 'POST', envio);
export const sair = () => pedir<null>('logout', 'POST');

/** Leva ao GitHub e volta para esta mesma página. `avisar` mostra, na volta, com que conta a pessoa entrou. */
export const entrar = (avisar = true) => { if (avisar) guardar('entrou', true); location.href = `/api/login?return=${encodeURIComponent(location.pathname + location.search)}`; };

/** Guarda o que a pessoa estava fazendo, para continuar depois do login. */
export const guardar = (chave: string, valor: unknown) => { try { sessionStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ } };
export function retomar<T>(chave: string): T | null {
  try {
    const valor = sessionStorage.getItem(chave);
    sessionStorage.removeItem(chave);
    return valor && JSON.parse(valor);
  } catch { return null; }
}

let sumir: ReturnType<typeof setTimeout>;
function mostrarRecado(texto: string, deuCerto: boolean) {
  const alvo = document.querySelector<HTMLElement>('[data-recado]')!;
  clearTimeout(sumir);
  alvo.toggleAttribute('data-certo', deuCerto);
  alvo.textContent = texto;
  sumir = setTimeout(() => { alvo.textContent = ''; }, deuCerto ? 4000 : 6000);
}
/** Avisa que deu certo. Só para o que a pessoa não veria mudar na própria tela. */
export const confirmar = (texto: string) => mostrarRecado(texto, true);
export const avisarErro = (texto: string) => mostrarRecado(texto, false);
