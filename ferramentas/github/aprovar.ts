/** Põe na lista as conversas da categoria "Ideas" que têm a etiqueta "approved" e ainda não estão nela.
 *  Depois, põe no site os desenhos com a etiqueta "approved-drawing" das ideias que já estão na lista.
 *  Se algo não puder entrar, tira a etiqueta e explica o motivo na própria conversa. Pode ser repetido. */
import { readFileSync, writeFileSync } from 'node:fs';
import { escreverIdeias, type Registro } from '../desenhar/registros.ts';
import { gravar, lerIdeias } from '../lista/montar.ts';
import { paraALista, type ConversaAprovada } from './aprovacao.ts';
import { paraOSite } from './desenhos.ts';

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
const conversas: Conversa[] = [];
const tem = (c: Conversa, etiqueta: string) => !!c.labels?.nodes.some((l) => l.name === etiqueta);
let cursor: string | null = null;
do {
  const { discussions: d }: { discussions: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Conversa[] } } = (await pedir(
    'query($dono: String!, $nome: String!, $cursor: String) { repository(owner: $dono, name: $nome) { discussions(first: 100, after: $cursor) { pageInfo { hasNextPage endCursor } nodes { id number title body author { login } category { slug } labels(first: 20) { nodes { id name } } } } } }', { dono, nome, cursor })).repository;
  conversas.push(...d.nodes.filter((c) => c.category.slug === 'ideas'));
  cursor = d.pageInfo.hasNextPage ? d.pageInfo.endCursor : null;
} while (cursor);

const recusar = (c: Conversa, etiqueta: string, texto: string) =>
  pedir('mutation($id: ID!, $etiquetas: [ID!]!, $texto: String!) { removeLabelsFromLabelable(input: { labelableId: $id, labelIds: $etiquetas }) { clientMutationId } addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }',
    { id: c.id, etiquetas: c.labels!.nodes.filter((l) => l.name === etiqueta).map((l) => l.id), texto: `${texto} Corrija o texto e ponha a etiqueta \`${etiqueta}\` de novo.` });

const novas = conversas.filter((c) => !naLista.has(c.number) && tem(c, 'approved')).sort((a, b) => a.number - b.number);
for (const c of novas) {
  try {
    const item = paraALista(c, ideias, dono);
    gravar([item, ...ideias]);
    ideias.unshift(item);
    console.log(`#${c.number} entrou na lista: ${item.pt.nome}`);
  } catch (e) {
    const motivo = (e as Error).message;
    console.log(`::warning::#${c.number} não entrou: ${motivo}`);
    await recusar(c, 'approved', `Esta ideia ainda não entrou na lista: ${motivo}.`);
  }
}
if (!novas.length) console.log('Nenhuma ideia nova aprovada.');

const DADOS = 'src/data/ideias.json';
const registros: Registro[] = JSON.parse(readFileSync(DADOS, 'utf8'));
const paletas = JSON.parse(readFileSync('src/data/paletas.json', 'utf8'));
for (const c of conversas.filter((c) => tem(c, 'approved-drawing')).sort((a, b) => a.number - b.number)) {
  const slug = ideias.find((i) => i.discussao === c.number)?.slug;
  if (!slug) { console.log(`#${c.number}: o desenho espera a ideia entrar na lista.`); continue; }
  if (registros.some((r) => r.slug === slug)) continue; // já tem desenho
  try {
    const { registro, svg } = paraOSite(c, slug, dono, paletas);
    writeFileSync(`src/doodles/${slug}.svg`, svg);
    registros.push(registro);
    writeFileSync(DADOS, escreverIdeias(registros));
    console.log(`#${c.number}: desenho de ${slug} no site.`);
  } catch (e) {
    const motivo = (e as Error).message;
    console.log(`::warning::#${c.number}: o desenho não entrou: ${motivo}`);
    await recusar(c, 'approved-drawing', `O desenho ainda não entrou no site: ${motivo}.`);
  }
}
