/** Depois de cada publicação, avisa na conversa que a ideia está no ar. O GitHub manda o aviso a quem a enviou.
 *  Pode ser repetido: quem já recebeu não recebe de novo, e quem ficou para trás recebe na próxima. */
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { lerIdeias } from '../lista/montar.ts';

export const MARCA = '<!-- no-ar -->';
/** As conversas anteriores a esta entraram antes de o aviso existir. */
const PRIMEIRA = 319;

export const paraAvisar = (ideias: ItemDaLista[]) => ideias.filter((i) => (i.discussao ?? 0) >= PRIMEIRA).slice(0, 20);
const semMarcacao = (t: string) => t.replace(/[\\[\]*_`<>@#]/g, (c) => (c === '@' || c === '<' ? '' : `\\${c}`));
export const montarRecado = ({ slug, pt, en }: ItemDaLista) =>
  `${MARCA}\nSua ideia está no ar: [${semMarcacao(pt.nome)}](${SITE}/pt-br/ideas/${slug}/). Obrigado!\n\nYour idea is live: [${semMarcacao(en.nome)}](${SITE}/ideas/${slug}/). Thank you!`;

if (import.meta.main) {
  const { GH_TOKEN, GITHUB_REPOSITORY = 'teles/awesome-ideas' } = process.env;
  if (!GH_TOKEN) throw new Error('Falta GH_TOKEN');
  const [dono, nome] = GITHUB_REPOSITORY.split('/');
  const pedir = async (query: string, variables: Record<string, unknown>) => {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${GH_TOKEN}`, 'User-Agent': 'awesome-ideas' }, body: JSON.stringify({ query, variables }) });
    const { data, errors } = (await r.json()) as { data?: any; errors?: { message: string }[] };
    if (!data || errors?.length) throw new Error(errors?.[0].message ?? `GitHub respondeu ${r.status}`);
    return data;
  };
  for (const ideia of paraAvisar(lerIdeias())) {
    try {
      const { repository: { discussion: d } } = await pedir('query($dono: String!, $nome: String!, $numero: Int!) { repository(owner: $dono, name: $nome) { discussion(number: $numero) { id comments(first: 100) { nodes { body author { login } } } } } }', { dono, nome, numero: ideia.discussao });
      if (d.comments.nodes.some((c: { body: string; author: { login: string } | null }) => c.author?.login === 'github-actions' && c.body.startsWith(MARCA))) continue;
      await pedir('mutation($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }', { id: d.id, texto: montarRecado(ideia) });
      console.log(`#${ideia.discussao}: avisei que está no ar.`);
    } catch (e) { console.log(`::warning::#${ideia.discussao}: não deu para avisar: ${(e as Error).message}`); }
  }
}
