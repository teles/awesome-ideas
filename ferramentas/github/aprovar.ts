/** Põe na lista as conversas da categoria "Ideas" que têm a etiqueta "approved" e ainda não estão nela.
 *  Se uma não puder entrar, tira a etiqueta e explica o motivo na própria conversa. Pode ser repetido. */
import { gravar, lerIdeias } from '../lista/montar.ts';
import { paraALista, type ConversaAprovada } from './aprovacao.ts';

const [repo, token] = [process.env.GITHUB_REPOSITORY ?? 'teles/awesome-ideas', process.env.GH_TOKEN];
const [dono, nome] = repo.split('/');
if (!token) throw new Error('Falta GH_TOKEN');

async function pedir(query: string, variables: Record<string, unknown>) {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
  const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
  if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
  return data;
}
type Conversa = ConversaAprovada & { id: string; category: { slug: string }; labels: { nodes: { id: string; name: string }[] } | null };

const ideias = lerIdeias();
const naLista = new Set(ideias.map((i) => i.discussao));
const novas: Conversa[] = [];
let cursor: string | null = null;
do {
  const { discussions: d }: { discussions: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Conversa[] } } = (await pedir(
    'query($dono: String!, $nome: String!, $cursor: String) { repository(owner: $dono, name: $nome) { discussions(first: 100, after: $cursor) { pageInfo { hasNextPage endCursor } nodes { id number title body author { login } category { slug } labels(first: 20) { nodes { id name } } } } } }', { dono, nome, cursor })).repository;
  novas.push(...d.nodes.filter((c) => c.category.slug === 'ideas' && !naLista.has(c.number) && c.labels?.nodes.some((l) => l.name === 'approved')));
  cursor = d.pageInfo.hasNextPage ? d.pageInfo.endCursor : null;
} while (cursor);

for (const c of novas.sort((a, b) => a.number - b.number)) {
  try {
    const item = paraALista(c, ideias, dono);
    gravar([item, ...ideias]);
    ideias.unshift(item);
    console.log(`#${c.number} entrou na lista: ${item.pt.nome}`);
  } catch (e) {
    const motivo = (e as Error).message;
    console.log(`::warning::#${c.number} não entrou: ${motivo}`);
    await pedir('mutation($id: ID!, $etiquetas: [ID!]!, $texto: String!) { removeLabelsFromLabelable(input: { labelableId: $id, labelIds: $etiquetas }) { clientMutationId } addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }',
      { id: c.id, etiquetas: c.labels!.nodes.filter((l) => l.name === 'approved').map((l) => l.id), texto: `Esta ideia ainda não entrou na lista: ${motivo}. Corrija o texto e ponha a etiqueta \`approved\` de novo.` });
  }
}
if (!novas.length) console.log('Nenhuma ideia nova aprovada.');
