import type { Comentario, Conversa, Envio, Minhas, Pendentes, Pessoa, Voto, Votos } from './participar';

export class ErroApi extends Error {
  constructor(public status: number) { super(`api: ${status}`); }
}
async function pedir<T>(caminho: string, method = 'GET', corpo?: unknown): Promise<T> {
  const r = await fetch(`/api/${caminho}`, { method, headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new ErroApi(r.status);
  return r.json();
}
const umaVez = <T>(buscar: () => Promise<T>) => { let resposta: Promise<T> | undefined; return () => (resposta ??= buscar()); };

/** Última resposta da API, para a página já abrir como estava. A resposta nova sempre substitui. */
export function lembrado<T>(chave: string): T | null {
  try { return JSON.parse(localStorage.getItem(`ultimo:${chave}`) ?? 'null'); } catch { return null; }
}
export function lembrar(chave: string, valor: unknown) {
  try { if (valor) localStorage.setItem(`ultimo:${chave}`, JSON.stringify(valor)); else localStorage.removeItem(`ultimo:${chave}`); } catch { /* sem armazenamento */ }
}

/** Quem está usando o site, ou null. As partes da página dividem a mesma consulta. */
export const eu = umaVez(() => pedir<Pessoa | null>('me').then((p) => { lembrar('conta', p); return p; }).catch(() => null));
/** Quem navega de uma página a outra reaproveita a contagem por um minuto, em vez de perguntar de novo ao GitHub. */
const VALIDADE = 60_000;
type VotosGuardados = Votos & { em: number };
export const votos = umaVez(async (): Promise<Votos> => {
  const guardados = lembrado<VotosGuardados>('curtidas');
  if (guardados && Date.now() - guardados.em < VALIDADE) return guardados;
  const v = await pedir<Votos>('likes');
  lembrar('curtidas', { ...v, em: Date.now() });
  return v;
});
export const votar = async (id: string, ativo: boolean) => {
  const v = await pedir<Voto>(`likes/${id}`, 'PUT', { active: ativo });
  const { totals, mine, ...resto } = lembrado<VotosGuardados>('curtidas') ?? { totals: {}, mine: [], favorites: [], em: 0 };
  lembrar('curtidas', { ...resto, totals: { ...totals, [id]: v.total }, mine: [...mine.filter((m) => m !== id), ...(v.mine ? [id] : [])] });
  return v;
};
export const favoritar = async (id: string, ativo: boolean) => {
  await pedir<{ favorite: boolean }>(`favorites/${id}`, 'PUT', { active: ativo });
  const v = lembrado<VotosGuardados>('curtidas');
  if (v) lembrar('curtidas', { ...v, favorites: [...v.favorites.filter((f) => f !== id), ...(ativo ? [id] : [])] });
};
export const lerConversa = (id: string) => pedir<Conversa>(`comments/${id}`);
export const comentar = (id: string, texto: string) => pedir<Comentario>(`comments/${id}`, 'POST', { text: texto });
export const fixar = (id: string, comentario: string | null) => pedir<{ pinned: string | null }>(`pins/${id}`, 'PUT', { comment: comentario });
export const desenhosPendentes = () => pedir<Pendentes>('drawings');
export const minhas = () => pedir<Minhas>('mine');
export const parecidasCom = (nome: string, descricao: string) => pedir<{ similar: string[] }>('similar', 'POST', { name: nome, description: descricao }).then((r) => r.similar);
export const enviarIdeia = (envio: Envio) => pedir<{ url: string }>('ideas', 'POST', envio);
export const sair = () => pedir<null>('logout', 'POST').then(() => { lembrar('conta', null); lembrar('curtidas', null); lembrar('favoritas', null); });

/** Leva ao GitHub e volta para esta mesma página. `avisar` mostra, na volta, com que conta a pessoa entrou. */
export const entrar = (avisar = true) => { if (avisar) guardar('entrou', true); lembrar('curtidas', null); location.href = `/api/login?return=${encodeURIComponent(location.pathname + location.search)}`; };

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
  if (deuCerto) { sumir = setTimeout(() => { alvo.textContent = ''; }, 4000); return; }
  // Um erro fica até a pessoa fechar: quem lê devagar ou usa leitor de tela não o perde.
  const fechar = Object.assign(document.createElement('button'), { type: 'button', textContent: '×', ariaLabel: alvo.dataset.fechar ?? '' });
  fechar.addEventListener('click', () => { alvo.textContent = ''; });
  alvo.append(' ', fechar);
}
/** Avisa que deu certo. Só para o que a pessoa não veria mudar na própria tela. */
export const confirmar = (texto: string) => mostrarRecado(texto, true);
export const avisarErro = (texto: string) => mostrarRecado(texto, false);
