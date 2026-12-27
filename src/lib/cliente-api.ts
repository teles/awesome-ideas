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
  const guardados = lembrado<VotosGuardados>('votos');
  if (guardados && Date.now() - guardados.em < VALIDADE) return guardados;
  const v = await pedir<Votos>('likes');
  lembrar('votos', { ...v, em: Date.now() });
  return v;
});
export const votar = async (id: string, ativo: boolean) => {
  const v = await pedir<Voto>(`likes/${id}`, 'PUT', { ativo });
  const { totais, meus, ...resto } = lembrado<VotosGuardados>('votos') ?? { totais: {}, meus: [], favoritas: [], em: 0 };
  lembrar('votos', { ...resto, totais: { ...totais, [id]: v.total }, meus: [...meus.filter((m) => m !== id), ...(v.meu ? [id] : [])] });
  return v;
};
export const favoritar = async (id: string, ativo: boolean) => {
  await pedir<{ favorita: boolean }>(`favorites/${id}`, 'PUT', { ativo });
  const v = lembrado<VotosGuardados>('votos');
  if (v) lembrar('votos', { ...v, favoritas: [...(v.favoritas ?? []).filter((f) => f !== id), ...(ativo ? [id] : [])] });
};
export const lerConversa = (id: string) => pedir<Conversa>(`comments/${id}`);
export const comentar = (id: string, texto: string) => pedir<Comentario>(`comments/${id}`, 'POST', { texto });
export const fixar = (id: string, comentario: string | null) => pedir<{ fixado: string | null }>(`pins/${id}`, 'PUT', { comentario });
export const desenhosPendentes = () => pedir<Pendentes>('drawings');
export const minhas = () => pedir<Minhas>('mine');
export const parecidasCom = (nome: string, descricao: string) => pedir<{ parecidas: string[] }>('similar', 'POST', { nome, descricao }).then((r) => r.parecidas);
export const enviarIdeia = (envio: Envio) => pedir<{ url: string }>('ideas', 'POST', envio);
export const sair = () => pedir<null>('logout', 'POST').then(() => { lembrar('conta', null); lembrar('votos', null); lembrar('favoritas', null); });

/** Leva ao GitHub e volta para esta mesma página. `avisar` mostra, na volta, com que conta a pessoa entrou. */
export const entrar = (avisar = true) => { if (avisar) guardar('entrou', true); lembrar('votos', null); location.href = `/api/login?return=${encodeURIComponent(location.pathname + location.search)}`; };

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
