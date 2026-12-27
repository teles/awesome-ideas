/** Sem login, as favoritas ficam neste navegador. Com login, cada uma é um ❤️ na conversa da ideia. */
import { avisarErro, confirmar, entrar, ErroApi, eu, favoritar, guardar, lembrado, lembrar, retomar, votos } from './cliente-api';

const DAQUI = 'favoritos';
const ADIADAS = 'favoritas-adiadas';
const AVISADO = 'favoritas-avisado';
const memoria: Record<string, string[]> = {};
function ler(chave: string): string[] {
  try {
    const lista = JSON.parse(localStorage.getItem(chave) ?? '[]');
    return Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : [];
  } catch { return memoria[chave] ?? []; }
}
function gravar(chave: string, lista: string[]) {
  memoria[chave] = lista;
  try { localStorage.setItem(chave, JSON.stringify(lista)); } catch { /* vale só até fechar a página */ }
}
const trocar = (lista: string[], id: string, ativo: boolean) => [...lista.filter((outro) => outro !== id), ...(ativo ? [id] : [])];

/** Cópia do que está na conta. Continua aqui quando o login vence, para nada sumir; só sai quando a pessoa sai da conta. */
const daConta = () => lembrado<string[]>('favoritas') ?? [];
const naConta = (id: string, ativo: boolean) => lembrar('favoritas', trocar(daConta(), id, ativo));
/** O que foi clicado nesta página vale mais do que uma resposta que ainda estava a caminho. */
const mexidas = new Map<string, boolean>();
/** `conta` diz que a lista chegou da conta, e não de um clique: quem filtra por favoritas precisa filtrar de novo. */
const avisar = (conta = false) => dispatchEvent(new CustomEvent('favoritos', { detail: { conta } }));
/** Um pedido por vez, para dois cliques seguidos não chegarem fora de ordem. */
let fila: Promise<unknown> = Promise.resolve();

export function favoritos(): string[] {
  let todas = [...new Set([...ler(DAQUI), ...daConta()])];
  for (const [id, ativo] of mexidas) todas = trocar(todas, id, ativo);
  return todas;
}

interface Textos { erro: string; publica: string }
export function alternarFavorito(id: string, textos: Textos, ativo = !favoritos().includes(id)) {
  mexidas.set(id, ativo);
  avisar();
  return (fila = fila.then(() => salvar(id, textos, ativo)));
}
async function salvar(id: string, textos: Textos, ativo: boolean) {
  const estavaAqui = ler(DAQUI).includes(id);
  const estavaNaConta = daConta().includes(id);
  const irEntrar = () => { guardar('favoritar', { id, ativo }); entrar(false); };
  if (!(await eu())) {
    if (!ativo && estavaNaConta) return irEntrar();
    return gravar(DAQUI, trocar(ler(DAQUI), id, ativo));
  }
  try {
    if (ativo || estavaNaConta || !estavaAqui) await favoritar(id, ativo);
    naConta(id, ativo);
    gravar(DAQUI, trocar(ler(DAQUI), id, false));
    if (ativo && !ler(AVISADO).length) { gravar(AVISADO, ['sim']); confirmar(textos.publica); }
  } catch (e) {
    mexidas.delete(id);
    naConta(id, estavaNaConta);
    avisar();
    if (e instanceof ErroApi && e.status === 401) return irEntrar();
    avisarErro(textos.erro);
  }
}

/** Traz as favoritas da conta e termina o que ficou esperando o login. */
export async function buscarDaConta(textos: Textos) {
  if (!(await eu())) return;
  try {
    lembrar('favoritas', (await votos()).favoritas ?? []);
    for (const [id, ativo] of mexidas) if (!ler(DAQUI).includes(id)) naConta(id, ativo);
    avisar(true);
  } catch { /* vale a cópia */ }
  const pendente = retomar<{ id: string; ativo: boolean }>('favoritar');
  if (pendente) alternarFavorito(pendente.id, textos, pendente.ativo);
}

/** As que ainda estão só neste navegador e que a pessoa não pediu para deixar assim. */
export const paraSalvar = () => { const adiadas = ler(ADIADAS); return ler(DAQUI).some((id) => !adiadas.includes(id)) ? ler(DAQUI) : []; };
export const deixarParaDepois = () => gravar(ADIADAS, ler(DAQUI));
/** Uma de cada vez: se parar no meio, as que faltam continuam no navegador. */
export async function salvarNaConta() {
  gravar(AVISADO, ['sim']); // o convite já disse que fica público
  for (const id of ler(DAQUI)) {
    try { await favoritar(id, true); naConta(id, true); } catch (e) { if (!(e instanceof ErroApi && e.status === 404)) throw e; } // a ideia não existe mais
    gravar(DAQUI, trocar(ler(DAQUI), id, false));
  }
  avisar(true);
}
