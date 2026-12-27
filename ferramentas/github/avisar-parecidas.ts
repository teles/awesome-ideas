/** Quando chega uma ideia nova, comenta na conversa quais ideias da lista se parecem com ela, antes de o Teles decidir. */
import { lerConversa } from '../../src/lib/conversa.ts';
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { acharParecidas, criarBase, prepararTexto, type Vetorizar } from '../../src/lib/semelhanca.ts';
import { lerIdeias } from '../lista/montar.ts';
import { pelaCloudflare, vetoresDaLista } from '../lista/parecidas.ts';

const MARCA = '<!-- parecidas -->';

export async function montarAviso(titulo: string, corpo: string, ideias: ItemDaLista[], vetorizar: Vetorizar): Promise<string | null> {
  const { pt, en } = lerConversa(titulo, corpo);
  const textos = [pt, en].flatMap((t) => (t ? [prepararTexto(t.nome.slice(0, 80), t.texto.slice(0, 500))] : []));
  if (!textos.length) return null;
  const slugs = acharParecidas(await vetorizar(textos), criarBase(ideias.map((i) => i.slug), await vetoresDaLista(ideias, vetorizar)));
  if (!slugs.length) return null;
  const linhas = slugs.map((slug) => ideias.find((i) => i.slug === slug)!).map((i) => `- [${i.pt.nome}](${SITE}/pt-br/ideas/${i.slug}/)${i.en.nome === i.pt.nome ? '' : ` / [${i.en.nome}](${SITE}/ideas/${i.slug}/)`}`);
  return `${MARCA}\nEstas ideias da lista se parecem com esta: / These ideas on the list look similar:\n\n${linhas.join('\n')}\n\nÉ um aviso automático. Ele não impede a aprovação. / This is an automatic note. It does not block approval.`;
}

if (import.meta.main) {
  const { GH_TOKEN, GITHUB_REPOSITORY = 'teles/awesome-ideas', NUMERO, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN } = process.env;
  if (!GH_TOKEN || !CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) throw new Error('Faltam GH_TOKEN, CLOUDFLARE_ACCOUNT_ID ou CLOUDFLARE_API_TOKEN.');
  const [dono, nome] = GITHUB_REPOSITORY.split('/');
  const pedir = async (query: string, variables: Record<string, unknown>) => {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
    const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
    if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
    return data;
  };
  const { repository: { discussion: d } } = await pedir('query($dono: String!, $nome: String!, $numero: Int!) { repository(owner: $dono, name: $nome) { discussion(number: $numero) { id title body category { slug } comments(first: 50) { nodes { body } } } } }', { dono, nome, numero: Number(NUMERO) });
  const ideias = lerIdeias();
  const pular = d.category.slug !== 'ideas' || ideias.some((i) => i.discussao === Number(NUMERO)) || d.comments.nodes.some((c: { body: string }) => c.body.startsWith(MARCA));
  const aviso = pular ? null : await montarAviso(d.title, d.body, ideias, pelaCloudflare(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN));
  if (aviso) await pedir('mutation($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }', { id: d.id, texto: aviso });
  console.log(aviso ? `#${NUMERO}: comentei as parecidas.` : `#${NUMERO}: nada a comentar.`);
}
