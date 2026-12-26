/** Cria a conversa de cada ideia que ainda não tem uma, da mais antiga para a mais nova, e anota o número em lista/ideias.json.
 *  Anota a cada conversa criada e reaproveita as que este mesmo usuário já abriu, então pode ser interrompido e repetido.
 *  Passe quantas podem ser criadas: `npm run conversas -- 263`. Sem o número, para se faltarem mais de 10. */
import { gravar, lerIdeias } from '../lista/montar.ts';
import { corpoDaConversa } from './corpo.ts';

const [repo, token] = [process.env.GITHUB_REPOSITORY ?? 'teles/awesome-ideas', process.env.GH_TOKEN];
const [dono, nome] = repo.split('/');
if (!token) throw new Error('Falta GH_TOKEN');

async function pedir(query: string, variables: Record<string, unknown>) {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
  const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
  if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
  return data;
}

const ideias = lerIdeias();
const faltam = ideias.filter((i) => !i.discussao).reverse();
const limite = Number(process.argv[2] ?? 10);
if (faltam.length > limite && process.argv[2] === undefined) throw new Error(`Faltam ${faltam.length} conversas. Para criar tantas, rode "npm run conversas -- ${faltam.length}".`);

if (faltam.length) {
  const { repository } = await pedir('query($dono: String!, $nome: String!) { repository(owner: $dono, name: $nome) { id discussionCategories(first: 25) { nodes { id slug } } } }', { dono, nome });
  const categoria = repository.discussionCategories.nodes.find((c: { slug: string }) => c.slug === 'ideas')?.id;
  if (!categoria) throw new Error('Ative as Discussions e crie a categoria "Ideas" (formato Open-ended discussion).');

  const usados = new Set(ideias.map((i) => i.discussao));
  const prontas = new Map<string, number>();
  let cursor: string | null = null;
  do {
    const { discussions }: { discussions: any } = (await pedir('query($dono: String!, $nome: String!, $categoria: ID!, $cursor: String) { repository(owner: $dono, name: $nome) { discussions(first: 100, after: $cursor, categoryId: $categoria) { pageInfo { hasNextPage endCursor } nodes { number title viewerDidAuthor } } } }', { dono, nome, categoria, cursor })).repository;
    for (const d of discussions.nodes) if (d.viewerDidAuthor && !usados.has(d.number)) prontas.set(d.title, d.number);
    cursor = discussions.pageInfo.hasNextPage ? discussions.pageInfo.endCursor : null;
  } while (cursor);

  for (const i of faltam.slice(0, limite)) {
    const pronta = prontas.get(i.pt.nome);
    i.discussao = pronta ?? (await pedir('mutation($repo: ID!, $categoria: ID!, $titulo: String!, $corpo: String!) { createDiscussion(input: { repositoryId: $repo, categoryId: $categoria, title: $titulo, body: $corpo }) { discussion { number } } }',
      { repo: repository.id, categoria, titulo: i.pt.nome, corpo: corpoDaConversa(i) })).createDiscussion.discussion.number;
    gravar(ideias);
    console.log(`#${i.discussao} ${i.pt.nome}${pronta ? ' (já existia)' : ''}`);
    if (!pronta) await new Promise((ok) => setTimeout(ok, 8000)); // o GitHub aceita até 500 criações por hora
  }
}
