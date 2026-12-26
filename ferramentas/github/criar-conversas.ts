/** Garante que cada ideia do site tenha a sua conversa na categoria "Published ideas". Roda antes de publicar e pode ser repetido.
 *  Para criar só algumas, passe os números: `npm run conversas -- 59`. */
import { readFileSync } from 'node:fs';

const [repo, token] = [process.env.GITHUB_REPOSITORY ?? 'teles/awesome-ideas', process.env.GH_TOKEN];
const [dono, nome] = repo.split('/');
if (!token) throw new Error('Falta GH_TOKEN');

async function pedir(query: string, variables: Record<string, unknown>) {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
  const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
  if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
  return data;
}

const { repository } = await pedir('query($dono: String!, $nome: String!) { repository(owner: $dono, name: $nome) { id discussionCategories(first: 25) { nodes { id slug } } } }', { dono, nome });
const categoria = repository.discussionCategories.nodes.find((c: { slug: string }) => c.slug === 'published-ideas')?.id;
if (!categoria) throw new Error('Ative as Discussions e crie a categoria "Published ideas" (formato Announcement).');

const prontas = new Set<number>();
let cursor: string | null = null;
do {
  const { discussions }: { discussions: any } = (await pedir('query($dono: String!, $nome: String!, $categoria: ID!, $cursor: String) { repository(owner: $dono, name: $nome) { discussions(first: 100, after: $cursor, categoryId: $categoria) { pageInfo { hasNextPage endCursor } nodes { title } } } }', { dono, nome, categoria, cursor })).repository;
  for (const { title } of discussions.nodes) prontas.add(Number(title.match(/^Ideia nº (\d+)\b/)?.[1]));
  cursor = discussions.pageInfo.hasNextPage ? discussions.pageInfo.endCursor : null;
} while (cursor);

const site = process.env.SITE ?? 'https://awesome-ideas.pages.dev';
const ideias = JSON.parse(readFileSync(new URL('../../src/data/ideias.json', import.meta.url), 'utf8')) as { slug: string; numero: number; nome: string; discussao?: number }[];
const so = process.argv.slice(2).map(Number);
for (const i of ideias.filter((x) => (!so.length || so.includes(x.numero)) && !x.discussao && !prontas.has(x.numero))) {
  await pedir('mutation($repo: ID!, $categoria: ID!, $titulo: String!, $corpo: String!) { createDiscussion(input: { repositoryId: $repo, categoryId: $categoria, title: $titulo, body: $corpo }) { discussion { number } } }',
    { repo: repository.id, categoria, titulo: `Ideia nº ${i.numero}: ${i.nome}`, corpo: `Likes and comments for this idea: ${site}/ideas/${i.slug}/\n\nJoinhas e comentários desta ideia: ${site}/pt-br/ideas/${i.slug}/` });
  console.log(`Conversa criada: ${i.nome}`);
  await new Promise((ok) => setTimeout(ok, 1500)); // o GitHub pede calma ao criar conteúdo
}
