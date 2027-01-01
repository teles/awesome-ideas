import { escreverConversa, lerConversa as lerTexto, type NomeETexto } from '../src/lib/conversa';
import { lerDesenho, type Desenho, paraApi } from '../src/lib/desenho';
import { paraEndereco } from '../src/lib/filtros';
import type { Autor } from '../src/lib/lista';
import type { Comentario, Conversa, Enviada, Envio, Minhas, Pendente, Pendentes, Pessoa, Voto, Votos } from '../src/lib/participar';
import { ErroGithub, graphql } from './github';

export interface Ideia { slug: string; status: string; discussao?: number; autor?: Autor }
interface Grupo { content: string; viewerHasReacted: boolean; reactors: { totalCount: number } }
interface Discussao { id: string; reactionGroups: Grupo[] }
interface NoComentario { id: string; url: string; createdAt: string; bodyText: string; isMinimized: boolean; author: { login: string; avatarUrl: string } | null; reactions?: { nodes: { createdAt: string; user: { login: string } | null }[] }; replies?: { nodes: NoComentario[] } }

const DISCUSSAO = 'id reactionGroups { content viewerHasReacted reactors { totalCount } }';
const COMENTARIO = 'id url createdAt bodyText isMinimized author { login avatarUrl(size: 80) }';

const partes = (repo: string) => { const [dono, nome] = repo.split('/'); return { dono, nome }; };
const votoDe = (grupos: Grupo[]): Voto => {
  const joinha = grupos.find((g) => g.content === 'THUMBS_UP');
  return { total: joinha?.reactors.totalCount ?? 0, mine: joinha?.viewerHasReacted ?? false };
};
const temCoracao = (grupos: Grupo[]) => !!grupos.find((g) => g.content === 'HEART')?.viewerHasReacted;
const pessoa = (a: NoComentario['author']): Pessoa | null => a && { login: a.login, avatar: a.avatarUrl };
// O que o dono do repositório escondeu no GitHub também não aparece aqui.
const comentario = (c: NoComentario): Comentario => ({
  id: c.id, author: pessoa(c.author), createdAt: c.createdAt, text: c.bodyText, url: c.url, replies: (c.replies?.nodes ?? []).filter((r) => !r.isMinimized).map(comentario),
});

const lugares = new Map<string, { id: string; categorias: Record<string, string> }>();
async function lugar(token: string, repo: string, categoria: string) {
  let achado = lugares.get(repo);
  if (!achado?.categorias[categoria]) {
    const { repository: r } = await graphql<{ repository: { id: string; discussionCategories: { nodes: { id: string; slug: string }[] } } }>(token,
      'query Lugar($dono: String!, $nome: String!) { repository(owner: $dono, name: $nome) { id discussionCategories(first: 25) { nodes { id slug } } } }', partes(repo));
    achado = { id: r.id, categorias: Object.fromEntries(r.discussionCategories.nodes.map((c) => [c.slug, c.id])) };
    lugares.set(repo, achado);
  }
  if (!achado.categorias[categoria]) throw new ErroGithub(503, `falta a categoria "${categoria}" nas Discussions`);
  return { repositorio: achado.id, categoria: achado.categorias[categoria] };
}

const LOTE = 100;
/** As conversas das ideias, pelo endereço da ideia no site. As que foram apagadas no GitHub ficam de fora. */
async function listar(token: string, repo: string, ideias: Ideia[]) {
  const comConversa = ideias.filter((i) => i.discussao);
  const lotes = Array.from({ length: Math.ceil(comConversa.length / LOTE) }, (_, n) => comConversa.slice(n * LOTE, (n + 1) * LOTE));
  const respostas = await Promise.all(lotes.map((lote) => graphql<{ repository: Record<string, Discussao | null> }>(token,
    `query Conversas($dono: String!, $nome: String!) { repository(owner: $dono, name: $nome) { ${lote.map((i) => `d${Number(i.discussao)}: discussion(number: ${Number(i.discussao)}) { ${DISCUSSAO} }`).join(' ')} } }`, partes(repo), true)));
  const achadas: Record<string, Discussao | null> = Object.assign({}, ...respostas.map((r) => r.repository));
  return new Map(comConversa.flatMap((i) => { const d = achadas[`d${i.discussao}`]; return d ? [[i.slug, d] as const] : []; }));
}

const conhecidas = new Map<number, string>();
export const esquecerConversas = () => { conhecidas.clear(); lugares.clear(); };
const numeroDe = (ideia: Ideia) => { if (!ideia.discussao) throw new ErroGithub(503, `a ideia "${ideia.slug}" ainda não tem conversa no GitHub`); return ideia.discussao; };
async function achar(token: string, repo: string, ideia: Ideia) {
  const numero = numeroDe(ideia);
  if (!conhecidas.has(numero)) {
    const d = (await listar(token, repo, [ideia])).get(ideia.slug);
    if (!d) throw new ErroGithub(503, `a conversa ${numero} não existe mais no GitHub`);
    conhecidas.set(numero, d.id);
  }
  return conhecidas.get(numero)!;
}

export async function lerVotos(token: string, repo: string, ideias: Ideia[]): Promise<Votos> {
  const votos: Votos = { totals: {}, mine: [], favorites: [] };
  for (const [slug, d] of await listar(token, repo, ideias)) {
    const { total, mine } = votoDe(d.reactionGroups);
    if (total) votos.totals[slug] = total;
    if (mine) votos.mine.push(slug);
    if (temCoracao(d.reactionGroups)) votos.favorites.push(slug);
  }
  return votos;
}

async function reagir(token: string, repo: string, ideia: Ideia, reacao: 'THUMBS_UP' | 'HEART', ativo: boolean) {
  const id = await achar(token, repo, ideia);
  const acao = ativo ? 'addReaction' : 'removeReaction';
  const r = await graphql<Record<string, { subject: { reactionGroups: Grupo[] } }>>(token,
    `mutation Reagir($id: ID!) { ${acao}(input: { subjectId: $id, content: ${reacao} }) { subject { reactionGroups { content viewerHasReacted reactors { totalCount } } } } }`, { id });
  return r[acao].subject.reactionGroups;
}
/** Curtir é um joinha na conversa; favoritar é um coração. */
export const votar = async (token: string, repo: string, ideia: Ideia, ativo: boolean): Promise<Voto> => votoDe(await reagir(token, repo, ideia, 'THUMBS_UP', ativo));
export const favoritar = async (token: string, repo: string, ideia: Ideia, ativo: boolean) => ({ favorite: temCoracao(await reagir(token, repo, ideia, 'HEART', ativo)) });

const ROBO = 'github-actions';
const mesmo = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const loginDe = (link?: string) => link?.match(/^https:\/\/github\.com\/([\w-]+)\/?$/i)?.[1] ?? null;
/** Quem teve a ideia: quem abriu a conversa. As antigas foram abertas pelo dono do repositório, e nelas vale o crédito da lista. */
function autorDa(ideia: Ideia, abriu: string | null, dono: string) {
  if (abriu && !mesmo(abriu, dono)) return abriu;
  return ideia.autor ? loginDe(ideia.autor.link) : dono;
}

/** O GitHub não fixa comentários em Discussions. Aqui, vale o último em que o autor da ideia pôs um foguete. */
const FIXAR = 'ROCKET';
async function buscarConversa(token: string, repo: string, ideia: Ideia, entrou = false) {
  const { repository: { discussion: d } } = await graphql<{ repository: { discussion: { url: string; viewerSubscription?: 'SUBSCRIBED' | 'UNSUBSCRIBED' | 'IGNORED' | null; author: { login: string } | null; comments: { totalCount: number; nodes: NoComentario[] } } } }>(token,
    `query Conversa($dono: String!, $nome: String!, $numero: Int!, $entrou: Boolean!) { repository(owner: $dono, name: $nome) { discussion(number: $numero) { url viewerSubscription @include(if: $entrou) author { login } comments(last: 50) { totalCount nodes { ${COMENTARIO} reactions(first: 50, content: ${FIXAR}, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt user { login } } } replies(first: 20) { nodes { ${COMENTARIO} } } } } } } }`,
    { ...partes(repo), numero: numeroDe(ideia), entrou });
  const autor = autorDa(ideia, d.author?.login ?? null, partes(repo).dono);
  // Os avisos do robô interessam a quem mandou e a quem revisa, não a quem lê a ideia.
  const visiveis = d.comments.nodes.filter((c) => !c.isMinimized && c.author?.login !== ROBO);
  const fixados = visiveis.flatMap((c) => (c.reactions?.nodes ?? []).filter((r) => mesmo(r.user?.login, autor)).map((r) => ({ id: c.id, em: r.createdAt }))).sort((a, b) => b.em.localeCompare(a.em)).map((f) => f.id);
  return { d, autor, visiveis, fixados };
}
export async function lerConversa(token: string, repo: string, ideia: Ideia, entrou: boolean): Promise<Conversa> {
  const { d, autor, visiveis, fixados } = await buscarConversa(token, repo, ideia, entrou);
  return { url: d.url, following: d.viewerSubscription === 'SUBSCRIBED', total: d.comments.totalCount, author: autor, pinned: fixados[0] ?? null, comments: visiveis.map(comentario) };
}

/** Fixa um comentário no lugar do anterior, ou só solta o anterior quando `id` é null. Devolve `null` se a pessoa não for a autora ou o comentário não for desta ideia. */
export async function fixar(token: string, repo: string, ideia: Ideia, eu: string, id: string | null): Promise<{ pinned: string | null } | null> {
  const { autor, visiveis, fixados } = await buscarConversa(token, repo, ideia);
  if (!mesmo(autor, eu) || (id && !visiveis.some((c) => c.id === id))) return null;
  const reagir = (acao: 'addReaction' | 'removeReaction', alvo: string) => graphql(token, `mutation Fixar($id: ID!) { ${acao}(input: { subjectId: $id, content: ${FIXAR} }) { clientMutationId } }`, { id: alvo });
  if (id && !fixados.includes(id)) await reagir('addReaction', id);
  for (const antigo of fixados) if (antigo !== id) await reagir('removeReaction', antigo);
  return { pinned: id };
}

const emIngles = (t: NomeETexto) => ({ name: t.nome, description: t.texto });
interface NoEnviada {
  number: number; title: string; body: string; url: string; createdAt: string; closed: boolean; category: { slug: string }; labels: { nodes: { name: string }[] } | null;
  comments: { nodes: { bodyText: string; isMinimized: boolean; author: { login: string } | null }[] };
}
/** As ideias da pessoa: as que estão no site, pelo endereço, e as enviadas que ainda não estão. */
export async function lerMinhas(token: string, repo: string, eu: string, ideias: Ideia[]): Promise<Minhas> {
  const { dono } = partes(repo);
  const { repositorio } = await lugar(token, repo, 'ideas');
  const { viewer } = await graphql<{ viewer: { repositoryDiscussions: { nodes: NoEnviada[] } } }>(token,
    'query Minhas($repositorio: ID!) { viewer { repositoryDiscussions(first: 50, repositoryId: $repositorio, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number title body url createdAt closed category { slug } labels(first: 10) { nodes { name } } comments(last: 20) { nodes { bodyText isMinimized author { login } } } } } } }', { repositorio });
  const abertas = viewer.repositoryDiscussions.nodes.filter((d) => d.category.slug === 'ideas');
  const numeros = new Set(abertas.map((d) => d.number));
  const dela = ideias.filter((i) => mesmo(autorDa(i, numeros.has(i.discussao ?? 0) ? eu : null, dono), eu));
  const [published, archived] = [false, true].map((sim) => dela.filter((i) => (i.status === 'arquivada') === sim).map((i) => i.slug));
  const submitted = abertas.filter((d) => !ideias.some((i) => i.discussao === d.number)).map((d): Enviada => {
    const { pt, en } = lerTexto(d.title, d.body);
    const note = d.comments.nodes.findLast((c) => !c.isMinimized && [dono, ROBO].some((quem) => mesmo(c.author?.login, quem)))?.bodyText;
    return {
      url: d.url, createdAt: d.createdAt, status: d.closed ? 'declined' : d.labels?.nodes.some((l) => l.name === 'approved') ? 'approved' : 'pending',
      texts: pt || en ? { ...(pt && { 'pt-BR': emIngles(pt) }), ...(en && { en: emIngles(en) }) } : { 'pt-BR': { name: d.title, description: '' } }, ...(note && { note }),
    };
  });
  return { published, archived, submitted };
}

interface NoPendente { number: number; title: string; body: string; url: string; closed: boolean; author: { login: string } | null; labels: { nodes: { name: string }[] } | null }
/** Os desenhos enviados que ainda não estão no site: todos para o dono do repositório, só os próprios para as outras pessoas. */
export async function lerDesenhos(token: string, repo: string, eu: string, ideias: Ideia[], comDesenho: Set<string>, combinacoes: number[]): Promise<Pendentes> {
  const { categoria } = await lugar(token, repo, 'ideas');
  const { repository } = await graphql<{ repository: { discussions: { nodes: NoPendente[] } } }>(token,
    'query Pendentes($dono: String!, $nome: String!, $categoria: ID!) { repository(owner: $dono, name: $nome) { discussions(first: 100, categoryId: $categoria, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number title body url closed author { login } labels(first: 10) { nodes { name } } } } } }', { ...partes(repo), categoria });
  const reviewer = mesmo(eu, partes(repo).dono);
  const drawings = repository.discussions.nodes.flatMap((d): Pendente[] => {
    if (d.closed || !(reviewer || mesmo(d.author?.login, eu))) return [];
    const ideia = ideias.find((i) => i.discussao === d.number);
    const { pt, en, tipo, autor, feito } = lerTexto(d.title, d.body);
    if (!feito || (ideia && comDesenho.has(ideia.slug))) return [];
    try {
      return [{ number: d.number, url: d.url, name: (pt ?? en)?.nome ?? d.title, description: (pt ?? en)?.texto ?? '', ...(tipo && { type: paraEndereco(tipo) }), author: autor?.nome ?? d.author?.login ?? '',
        approved: !!d.labels?.nodes.some((l) => l.name === 'approved-drawing'), ideaPublished: !!ideia, ...(feito.ia && { madeWithAI: true }), drawing: paraApi(lerDesenho(feito, combinacoes)) }];
    } catch { return []; }
  });
  return { reviewer, drawings };
}

export async function comentar(token: string, repo: string, ideia: Ideia, texto: string): Promise<Comentario> {
  const id = await achar(token, repo, ideia);
  const r = await graphql<{ addDiscussionComment: { comment: NoComentario } }>(token,
    `mutation Comentar($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { comment { ${COMENTARIO} } } }`, { id, texto });
  return comentario(r.addDiscussionComment.comment);
}

/** O envio já conferido, com o tipo e o desenho como ficam guardados na conversa. */
export type EnvioConferido = Omit<Envio, 'drawing'> & { feito?: Desenho };
export function corpoDoEnvio(e: EnvioConferido) {
  const outro = e.otherDescription && { nome: e.otherName ?? e.name, texto: e.otherDescription };
  const [este, aquele] = e.language === 'pt-BR' ? (['pt', 'en'] as const) : (['en', 'pt'] as const);
  return escreverConversa({
    [este]: { nome: e.name, texto: e.description }, ...(outro && { [aquele]: outro }), tipo: e.type, assuntos: e.tags, cores: e.colors, desenho: e.drawingIdea, feito: e.feito && { dados: JSON.stringify(e.feito), aceite: true },
    autor: e.author ? { nome: e.author, link: e.link } : undefined, aceite: true,
  });
}
/** Quem não é o dono manda até 10 ideias em 24 horas. A conta vem do GitHub, então vale em qualquer servidor. */
const POR_DIA = 10;
export async function enviouDemais(token: string, repo: string, eu: string) {
  if (mesmo(eu, partes(repo).dono)) return false;
  const { repositorio } = await lugar(token, repo, 'ideas');
  const { viewer } = await graphql<{ viewer: { repositoryDiscussions: { nodes: { createdAt: string }[] } } }>(token,
    `query Recentes($repositorio: ID!) { viewer { repositoryDiscussions(first: ${POR_DIA}, repositoryId: $repositorio, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } } } }`, { repositorio });
  const { nodes } = viewer.repositoryDiscussions;
  return nodes.length === POR_DIA && Date.now() - Date.parse(nodes[POR_DIA - 1].createdAt) < 86_400_000;
}

export async function enviarIdeia(token: string, repo: string, envio: EnvioConferido): Promise<{ url: string }> {
  const { repositorio, categoria } = await lugar(token, repo, 'ideas');
  const r = await graphql<{ createDiscussion: { discussion: { url: string } } }>(token,
    'mutation Enviar($repositorio: ID!, $categoria: ID!, $titulo: String!, $corpo: String!) { createDiscussion(input: { repositoryId: $repositorio, categoryId: $categoria, title: $titulo, body: $corpo }) { discussion { url } } }',
    { repositorio, categoria, titulo: envio.name, corpo: corpoDoEnvio(envio) });
  return r.createDiscussion.discussion;
}
