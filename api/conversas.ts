import type { Comentario, Conversa, Envio, Pessoa, Voto, Votos } from '../src/lib/participar';
import { ErroGithub, graphql } from './github';

export interface Ideia { slug: string; status: string; discussao?: number }
interface Grupo { content: string; viewerHasReacted: boolean; reactors: { totalCount: number } }
interface Discussao { id: string; reactionGroups: Grupo[] }
interface NoComentario { id: string; url: string; createdAt: string; bodyText: string; isMinimized: boolean; author: { login: string; avatarUrl: string } | null; replies?: { nodes: NoComentario[] } }

const DISCUSSAO = 'id reactionGroups { content viewerHasReacted reactors { totalCount } }';
const COMENTARIO = 'id url createdAt bodyText isMinimized author { login avatarUrl(size: 80) }';

const partes = (repo: string) => { const [dono, nome] = repo.split('/'); return { dono, nome }; };
const votoDe = (grupos: Grupo[]): Voto => {
  const joinha = grupos.find((g) => g.content === 'THUMBS_UP');
  return { total: joinha?.reactors.totalCount ?? 0, meu: joinha?.viewerHasReacted ?? false };
};
const pessoa = (a: NoComentario['author']): Pessoa | null => a && { login: a.login, avatar: a.avatarUrl };
// O que o dono do repositório escondeu no GitHub também não aparece aqui.
const comentario = (c: NoComentario): Comentario => ({
  id: c.id, autor: pessoa(c.author), data: c.createdAt, texto: c.bodyText, url: c.url, respostas: (c.replies?.nodes ?? []).filter((r) => !r.isMinimized).map(comentario),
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
  const votos: Votos = { totais: {}, meus: [] };
  for (const [slug, d] of await listar(token, repo, ideias)) {
    const { total, meu } = votoDe(d.reactionGroups);
    if (total) votos.totais[slug] = total;
    if (meu) votos.meus.push(slug);
  }
  return votos;
}

export async function votar(token: string, repo: string, ideia: Ideia, ativo: boolean): Promise<Voto> {
  const id = await achar(token, repo, ideia);
  const acao = ativo ? 'addReaction' : 'removeReaction';
  const r = await graphql<Record<string, { subject: { reactionGroups: Grupo[] } }>>(token,
    `mutation Votar($id: ID!) { ${acao}(input: { subjectId: $id, content: THUMBS_UP }) { subject { reactionGroups { content viewerHasReacted reactors { totalCount } } } } }`, { id });
  return votoDe(r[acao].subject.reactionGroups);
}

export async function lerConversa(token: string, repo: string, ideia: Ideia): Promise<Conversa> {
  const { repository: { discussion: d } } = await graphql<{ repository: { discussion: { url: string; comments: { totalCount: number; nodes: NoComentario[] } } } }>(token,
    `query Conversa($dono: String!, $nome: String!, $numero: Int!) { repository(owner: $dono, name: $nome) { discussion(number: $numero) { url comments(last: 50) { totalCount nodes { ${COMENTARIO} replies(first: 20) { nodes { ${COMENTARIO} } } } } } } }`,
    { ...partes(repo), numero: numeroDe(ideia) });
  return { url: d.url, total: d.comments.totalCount, comentarios: d.comments.nodes.filter((c) => !c.isMinimized).map(comentario) };
}

export async function comentar(token: string, repo: string, ideia: Ideia, texto: string): Promise<Comentario> {
  const id = await achar(token, repo, ideia);
  const r = await graphql<{ addDiscussionComment: { comment: NoComentario } }>(token,
    `mutation Comentar($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { comment { ${COMENTARIO} } } }`, { id, texto });
  return comentario(r.addDiscussionComment.comment);
}

export function corpoDoEnvio(e: Envio) {
  const campos: [string, string | undefined][] = [['O que ela faz', e.descricao], ['Tipo', e.tipo], ['Cores (combinação de Sanzo Wada)', e.cores], ['Como imagino o desenho', e.desenho], ['Nome para o crédito', e.autor], ['Link para o crédito', e.link]];
  const licenca = 'O texto é meu e eu o libero em [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br).';
  return [...campos.filter(([, v]) => v).map(([nome, v]) => `### ${nome}\n\n${v}`), `### Licença\n\n- [x] ${licenca}`].join('\n\n');
}
export async function enviarIdeia(token: string, repo: string, envio: Envio): Promise<{ url: string }> {
  const { repositorio, categoria } = await lugar(token, repo, 'ideas');
  const r = await graphql<{ createDiscussion: { discussion: { url: string } } }>(token,
    'mutation Enviar($repositorio: ID!, $categoria: ID!, $titulo: String!, $corpo: String!) { createDiscussion(input: { repositoryId: $repositorio, categoryId: $categoria, title: $titulo, body: $corpo }) { discussion { url } } }',
    { repositorio, categoria, titulo: envio.nome, corpo: corpoDoEnvio(envio) });
  return r.createDiscussion.discussion;
}
