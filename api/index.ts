import dados from '../src/data/apresentacao.json';
import paletas from '../src/data/paletas.json';
import { TIPOS } from '../src/lib/conversa';
import { conferirDesenho, daApi } from '../src/lib/desenho';
import { doEndereco, paraEndereco } from '../src/lib/filtros';
import { lista } from '../src/lib/lista';
import { ASSUNTOS, MAXIMO_DE_ASSUNTOS } from '../src/lib/assuntos';
import { LIMITES, type Pessoa } from '../src/lib/participar';
import { comentar, enviarIdeia, enviouDemais, favoritar, fixar, lerConversa, lerDesenhos, lerMinhas, lerVotos, votar, type EnvioConferido, type Ideia } from './conversas';
import { ErroGithub, graphql, tokenDoApp, trocarCodigo, type ConfigGithub } from './github';
import { passouDoLimite } from './limite';
import { parecidasCom, type EnvIA } from './parecidas';
import { abrir, aleatorio, base64url, cookie, DURACAO, fechar, lerCookie, sha256, type Sessao } from './sessao';

export interface Env extends ConfigGithub, EnvIA {
  SESSAO_CHAVE: string;
  /** Só no ambiente local: a tela de login simulada. */
  GITHUB_AUTORIZAR?: string;
}
class Recusa extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

const situacoes = new Map(dados.map((d) => [d.slug, d.status]));
const ideias: Ideia[] = lista.map(({ slug, discussao, autor }) => ({ slug, discussao, autor, status: situacoes.get(slug) ?? 'aberta' }));
const combinacoes = paletas.map((p) => p.combinacao);
const comDesenho = new Set(dados.map((d) => d.slug));
/** Muda quando os campos mudam, para uma cópia antiga não chegar a uma página nova. */
const FORMATO = 2;
/** Segundos que as respostas ficam guardadas para quem não entrou. Cada resposta nova gasta a cota do site no GitHub, que é uma só para todos. */
const ESPERA = { votos: 60, comentarios: 600 };
/** Se o GitHub recusar, vale a última resposta que deu certo, por até um dia. */
const RESERVA = 86_400;
/** Segundos para ir ao GitHub e voltar do login. */
const ENTRADA = 600;

const json = (corpo: unknown, status = 200, extras: Record<string, string> = {}) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extras } });
function voltarPara(destino: string, cookies: string[]) {
  const headers = new Headers({ Location: destino, 'Cache-Control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}
/** Só aceita caminhos deste site, para o login não servir de atalho para outro. */
function caminhoSeguro(req: Request, destino: string | null) {
  try {
    const url = new URL(destino ?? '/', req.url);
    // "//outro.site" também leva para fora: o navegador lê as duas barras como o começo de outro endereço.
    if (url.origin === new URL(req.url).origin && !url.pathname.startsWith('/api') && !url.pathname.startsWith('//')) return url.pathname + url.search + url.hash;
  } catch { /* endereço inválido */ }
  return '/';
}

async function entrar(req: Request, env: Env) {
  const [estado, verificador] = [aleatorio(), aleatorio()];
  const url = new URL(env.GITHUB_AUTORIZAR ?? 'https://github.com/login/oauth/authorize');
  url.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID, redirect_uri: new URL('/api/callback', req.url).href, state: estado, scope: 'offline_access',
    code_challenge: base64url(await sha256(verificador)), code_challenge_method: 'S256',
  }).toString();
  const voltar = caminhoSeguro(req, new URL(req.url).searchParams.get('return'));
  return voltarPara(url.href, [cookie(req, 'entrada', await fechar({ estado, verificador, voltar, expira: Date.now() + ENTRADA * 1000 }, env.SESSAO_CHAVE, 'entrada'), ENTRADA)]);
}

async function voltar(req: Request, env: Env) {
  const q = new URL(req.url).searchParams;
  const lida = await abrir<{ estado: string; verificador: string; voltar: string; expira?: number }>(lerCookie(req, 'entrada'), env.SESSAO_CHAVE, 'entrada');
  // O navegador apaga o cookie em dez minutos, mas uma cópia guardada não pode valer para sempre.
  const entrada = lida && (lida.expira ?? 0) > Date.now() ? lida : null;
  const limpar = cookie(req, 'entrada', '', 0);
  const code = q.get('code');
  // Desistiu na tela do GitHub, demorou demais ou o pedido não saiu daqui: volta sem entrar.
  if (!entrada || !code || q.get('state') !== entrada.estado) return voltarPara(entrada?.voltar ?? '/', [limpar]);
  try {
    const token = await trocarCodigo(env, code, entrada.verificador, new URL('/api/callback', req.url).href);
    const { viewer } = await graphql<{ viewer: { login: string; avatarUrl: string } }>(token, 'query Eu { viewer { login avatarUrl(size: 80) } }');
    const sessao: Sessao = { token, eu: { login: viewer.login, avatar: viewer.avatarUrl }, expira: Date.now() + DURACAO * 1000 };
    return voltarPara(entrada.voltar, [limpar, cookie(req, 'sessao', await fechar(sessao, env.SESSAO_CHAVE, 'sessao'), DURACAO)]);
  } catch (e) {
    console.error('login', e);
    return voltarPara(entrada.voltar, [limpar]);
  }
}

async function lerSessao(req: Request, env: Env) {
  const s = await abrir<Sessao>(lerCookie(req, 'sessao'), env.SESSAO_CHAVE, 'sessao');
  return s && s.expira > Date.now() ? s : null;
}
/** Quem entrou vê o estado atual, com o próprio voto. Os demais recebem uma cópia de até um minuto. */
const copias = () => (globalThis as { caches?: { default?: Cache } }).caches?.default;
/** A cópia é guardada pelo nome da rota, e não pelo endereço que veio: assim uma barra a mais não cria outra cópia. */
const chaveDaCopia = (req: Request, nome: string, reserva = false) => new Request(new URL(`/api/${nome}?v=${FORMATO}${reserva ? '&reserva' : ''}`, req.url));

async function ler<T>(req: Request, env: Env, sessao: Sessao | null, nome: string, espera: number, buscar: (token: string) => Promise<T>) {
  if (sessao) return json(await buscar(sessao.token));
  const cache = copias();
  const guardada = await cache?.match(chaveDaCopia(req, nome));
  if (guardada) return json(await guardada.json());
  let dados: T;
  try {
    dados = await buscar(await tokenDoApp(env));
  } catch (e) {
    const antiga = await cache?.match(chaveDaCopia(req, nome, true));
    if (!antiga) throw e;
    console.error('github, com a resposta antiga', e);
    return json(await antiga.json());
  }
  // Só o servidor guarda as cópias. No navegador, elas reapareceriam depois de a pessoa entrar e curtir.
  const guardar = (reserva: boolean, segundos: number) => cache?.put(chaveDaCopia(req, nome, reserva), json(dados, 200, { 'Cache-Control': `public, max-age=${segundos}` }));
  await Promise.all([guardar(false, espera), guardar(true, RESERVA)]);
  return json(dados);
}
/** Depois de um comentário novo, quem não entrou não espera a cópia vencer. Só vale para o servidor que atendeu. */
const esquecerCopia = async (req: Request, nome: string) => { await copias()?.delete(chaveDaCopia(req, nome)); };

const acharIdeia = (slug: string) => {
  const ideia = ideias.find((i) => i.slug === slug);
  if (!ideia) throw new Recusa(404, 'unknown idea');
  return ideia;
};
const aberta = (ideia: Ideia) => { if (ideia.status === 'arquivada') throw new Recusa(409, 'archived idea'); return ideia; };
async function lerCorpo(req: Request) {
  const corpo = await req.json().catch(() => null);
  if (!corpo || typeof corpo !== 'object') throw new Recusa(400, 'invalid request');
  return corpo as Record<string, unknown>;
}
function validarEnvio(corpo: Record<string, unknown>): EnvioConferido {
  const campo = (nome: Exclude<keyof typeof LIMITES, 'comment'>, obrigatorio = false) => {
    const v = typeof corpo[nome] === 'string' ? corpo[nome].replace(/\s+/g, ' ').trim() : '';
    if ((obrigatorio && !v) || v.length > LIMITES[nome]) throw new Recusa(400, `invalid field: ${nome}`);
    return v || undefined;
  };
  const [link, colors, type] = [campo('link'), campo('colors'), doEndereco(String(corpo.type))];
  if (link && !/^https?:\/\/\S+$/.test(link)) throw new Recusa(400, 'invalid field: link');
  if (colors && !paletas.some((p) => String(p.combinacao) === colors)) throw new Recusa(400, 'invalid field: colors');
  if (!Object.hasOwn(TIPOS, type) || paraEndereco(type) !== corpo.type) throw new Recusa(400, 'invalid field: type');
  const { tags = [] } = corpo;
  if (!Array.isArray(tags) || tags.length > MAXIMO_DE_ASSUNTOS || new Set(tags).size < tags.length || !tags.every((k) => typeof k === 'string' && Object.hasOwn(ASSUNTOS, k))) throw new Recusa(400, 'invalid field: tags');
  if (corpo.acceptsLicense !== true) throw new Recusa(400, 'the license must be accepted');
  if (corpo.language !== 'pt-BR' && corpo.language !== 'en') throw new Recusa(400, 'invalid field: language');
  let feito: EnvioConferido['feito'];
  if (corpo.drawing !== undefined) {
    if (corpo.acceptsDrawingLicense !== true) throw new Recusa(400, 'the drawing license must be accepted');
    try { feito = conferirDesenho(daApi(corpo.drawing), combinacoes); } catch { throw new Recusa(400, 'invalid field: drawing'); }
  }
  return {
    language: corpo.language, name: campo('name', true)!, description: campo('description', true)!, otherName: campo('otherName'), otherDescription: campo('otherDescription'),
    type, tags, link, colors, drawingIdea: campo('drawingIdea'), feito, author: campo('author'), acceptsLicense: true,
  };
}

async function rotear(req: Request, env: Env, sessao: Sessao | null): Promise<Response> {
  const [recurso, slug, ...resto] = new URL(req.url).pathname.replace(/^\/api\/?|\/$/g, '').split('/');
  const rota = resto.length ? '' : `${req.method} ${recurso}${slug ? '/:ideia' : ''}`;
  const repo = env.GITHUB_REPO;
  if (rota === 'GET login') return entrar(req, env);
  if (rota === 'GET callback') return voltar(req, env);
  if (rota === 'GET me') return json(sessao?.eu ?? (null as Pessoa | null));
  if (rota === 'GET likes') return ler(req, env, sessao, 'likes', ESPERA.votos, (token) => lerVotos(token, repo, ideias));
  if (rota === 'GET comments/:ideia') { const ideia = acharIdeia(slug); return ler(req, env, sessao, `comments/${ideia.slug}`, ESPERA.comentarios, (token) => lerConversa(token, repo, ideia, !!sessao)); }

  if (rota === 'GET mine') {
    if (!sessao) throw new Recusa(401, 'sign in with GitHub');
    return json(await lerMinhas(sessao.token, repo, sessao.eu.login, ideias));
  }

  if (rota === 'GET drawings') {
    if (!sessao) throw new Recusa(401, 'sign in with GitHub');
    return json(await lerDesenhos(sessao.token, repo, sessao.eu.login, ideias, comDesenho, combinacoes));
  }

  const escritas = ['POST logout', 'PUT likes/:ideia', 'PUT favorites/:ideia', 'POST comments/:ideia', 'PUT pins/:ideia', 'POST similar', 'POST ideas'];
  if (!escritas.includes(rota)) throw new Recusa(404, 'not found');
  // Outro site aberto no navegador não consegue agir em nome da pessoa.
  if (req.headers.get('Origin') !== new URL(req.url).origin) throw new Recusa(403, 'origin not allowed');
  if (rota === 'POST logout') return json(null, 200, { 'Set-Cookie': cookie(req, 'sessao', '', 0) });
  if (!sessao) throw new Recusa(401, 'sign in with GitHub');

  if (rota === 'PUT likes/:ideia') {
    const ideia = aberta(acharIdeia(slug));
    const { active } = await lerCorpo(req);
    if (typeof active !== 'boolean') throw new Recusa(400, 'invalid request');
    return json(await votar(sessao.token, repo, ideia, active));
  }
  if (rota === 'PUT favorites/:ideia') { // vale também para as arquivadas
    const ideia = acharIdeia(slug);
    const { active } = await lerCorpo(req);
    if (typeof active !== 'boolean') throw new Recusa(400, 'invalid request');
    return json(await favoritar(sessao.token, repo, ideia, active));
  }
  if (rota === 'POST comments/:ideia') {
    const ideia = aberta(acharIdeia(slug));
    const { text } = await lerCorpo(req);
    if (typeof text !== 'string' || !text.trim() || text.length > LIMITES.comment) throw new Recusa(400, 'invalid field: text');
    if (passouDoLimite(sessao.eu.login, 'comentar')) throw new Recusa(429, 'too many requests');
    const feito = await comentar(sessao.token, repo, ideia, text.trim());
    await esquecerCopia(req, `comments/${ideia.slug}`);
    return json(feito, 201);
  }
  if (rota === 'PUT pins/:ideia') {
    const ideia = aberta(acharIdeia(slug));
    const { comment } = await lerCorpo(req);
    if (comment !== null && typeof comment !== 'string') throw new Recusa(400, 'invalid request');
    const feito = await fixar(sessao.token, repo, ideia, sessao.eu.login, comment);
    if (!feito) throw new Recusa(403, 'only the author of the idea can pin a comment on it');
    await esquecerCopia(req, `comments/${ideia.slug}`);
    return json(feito);
  }
  if (rota === 'POST similar') {
    const { name, description } = await lerCorpo(req);
    if (typeof name !== 'string' || typeof description !== 'string' || !name.trim() || !description.trim() || name.length > LIMITES.name || description.length > LIMITES.description) throw new Recusa(400, 'invalid request');
    if (passouDoLimite(sessao.eu.login, 'similar')) throw new Recusa(429, 'too many requests');
    return json({ similar: await parecidasCom(env, req.url, name, description) });
  }
  const envio = validarEnvio(await lerCorpo(req));
  if (await enviouDemais(sessao.token, repo, sessao.eu.login)) throw new Recusa(429, 'too many ideas in one day');
  return json(await enviarIdeia(sessao.token, repo, envio), 201);
}

export async function responder(req: Request, env: Env): Promise<Response> {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.GITHUB_PRIVATE_KEY || !env.SESSAO_CHAVE) return json({ error: 'sign-in is not configured yet' }, 503);
  const sessao = await lerSessao(req, env);
  try {
    return await rotear(req, env, sessao);
  } catch (e) {
    if (e instanceof Recusa) return json({ error: e.message }, e.status);
    // O GitHub não aceita mais o token: a pessoa saiu ou removeu o acesso por lá.
    if (e instanceof ErroGithub && e.status === 401 && sessao) return json({ error: 'sign in again' }, 401, { 'Set-Cookie': cookie(req, 'sessao', '', 0) });
    console.error(req.method, new URL(req.url).pathname, e);
    return json({ error: 'unexpected response from GitHub' }, e instanceof ErroGithub && [403, 429].includes(e.status) ? e.status : 502);
  }
}
