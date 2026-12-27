/** O que os robôs da publicação usam para falar com o GitHub. */
import type { ConversaAprovada } from './aprovacao.ts';

export type Pedir = (query: string, variables: Record<string, unknown>) => Promise<any>;
export type Conversa = ConversaAprovada & { id: string; closed: boolean; category: { slug: string }; labels: { nodes: { id: string; name: string }[] } | null };

export function conectar() {
  const { GH_TOKEN, GITHUB_REPOSITORY = 'teles/awesome-ideas' } = process.env;
  if (!GH_TOKEN) throw new Error('Falta GH_TOKEN');
  const [dono, nome] = GITHUB_REPOSITORY.split('/');
  const pedir: Pedir = async (query, variables) => {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
    const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
    if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
    return data;
  };
  return { dono, nome, pedir };
}

/** Todas as conversas da categoria "Ideas". */
export async function lerConversas(pedir: Pedir, dono: string, nome: string): Promise<Conversa[]> {
  const conversas: Conversa[] = [];
  let cursor: string | null = null;
  do {
    const { discussions: d }: { discussions: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Conversa[] } } = (await pedir(
      'query($dono: String!, $nome: String!, $cursor: String) { repository(owner: $dono, name: $nome) { discussions(first: 100, after: $cursor) { pageInfo { hasNextPage endCursor } nodes { id number title body closed author { login } category { slug } labels(first: 20) { nodes { id name } } } } } }', { dono, nome, cursor })).repository;
    conversas.push(...d.nodes.filter((c) => c.category.slug === 'ideas'));
    cursor = d.pageInfo.hasNextPage ? d.pageInfo.endCursor : null;
  } while (cursor);
  return conversas;
}

export const tem = (c: Conversa, etiqueta: string) => !!c.labels?.nodes.some((l) => l.name === etiqueta);
/** Fechada quer dizer recusada, mesmo que tenha ficado com a etiqueta. */
export const podeEntrar = (c: Conversa) => !c.closed && tem(c, 'approved');
/** Tira a etiqueta e comenta na conversa. */
export const tirarEtiqueta = (pedir: Pedir, c: Conversa, etiqueta: string, texto: string) =>
  pedir('mutation($id: ID!, $etiquetas: [ID!]!, $texto: String!) { removeLabelsFromLabelable(input: { labelableId: $id, labelIds: $etiquetas }) { clientMutationId } addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }',
    { id: c.id, etiquetas: c.labels!.nodes.filter((l) => l.name === etiqueta).map((l) => l.id), texto });
