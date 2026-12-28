/** Quando chega uma ideia nova, comenta na conversa quais ideias da lista se parecem com ela, antes de o Teles decidir.
 *  Se ela veio sem assunto, sugere os das ideias mais próximas. */
import { lerConversa, secaoDeAssuntos } from '../../src/lib/conversa.ts';
import { MAXIMO_DE_ASSUNTOS } from '../../src/lib/assuntos.ts';
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { acharParecidas, criarBase, prepararTexto, type Vetorizar } from '../../src/lib/semelhanca.ts';
import { lerIdeias } from '../lista/montar.ts';
import { pelaCloudflare, vetoresDaLista } from '../lista/parecidas.ts';

const MARCA = '<!-- parecidas -->';
/** O nome de uma ideia vai dentro de um link: sem isto, ele poderia fechar o link, abrir outro ou chamar alguém. */
const semMarcacao = (t: string) => t.replace(/[\\[\]()*_`<>@#|~!]/g, (c) => (c === '@' || c === '<' ? '' : `\\${c}`));

/** Os assuntos que mais aparecem nas ideias vizinhas. Na lista atual, 6 em cada 10 sugestões com três votos acertam: é uma ajuda, não uma decisão. */
export function sugerirAssuntos(vizinhas: ItemDaLista[], votos = 3): string[] {
  const contagem = new Map<string, number>();
  for (const k of vizinhas.flatMap((i) => i.assuntos ?? [])) contagem.set(k, (contagem.get(k) ?? 0) + 1);
  return [...contagem].filter(([, n]) => n >= votos).sort((a, b) => b[1] - a[1]).slice(0, MAXIMO_DE_ASSUNTOS).map(([k]) => k);
}

export async function montarAviso(titulo: string, corpo: string, ideias: ItemDaLista[], vetorizar: Vetorizar): Promise<string | null> {
  const { pt, en, assuntos, desconhecidos } = lerConversa(titulo, corpo);
  const textos = [pt, en].flatMap((t) => (t ? [prepararTexto(t.nome.slice(0, 80), t.texto.slice(0, 500))] : []));
  if (!textos.length) return null;
  const [consultas, base] = [await vetorizar(textos), criarBase(ideias.map((i) => i.slug), await vetoresDaLista(ideias, vetorizar))];
  const slugs = acharParecidas(consultas, base);
  const sugeridos = assuntos?.length ? [] : sugerirAssuntos(acharParecidas(consultas, base, { corte: -1, folga: Infinity, quantas: 8 }).map((s) => ideias.find((i) => i.slug === s)!));
  const linhas = slugs.map((slug) => ideias.find((i) => i.slug === slug)!).map((i) => `- [${semMarcacao(i.pt.nome)}](${SITE}/pt-br/ideas/${i.slug}/)${i.en.nome === i.pt.nome ? '' : ` / [${semMarcacao(i.en.nome)}](${SITE}/ideas/${i.slug}/)`}`);
  // O que a pessoa escreveu vai como código, para não virar link nem chamar ninguém.
  const partes = [
    slugs.length && `Estas ideias da lista se parecem com esta: / These ideas on the list look similar:\n\n${linhas.join('\n')}`,
    desconhecidos.length && `Estes assuntos não existem no site e ficam de fora: / These topics do not exist on the site and will be ignored: ${desconhecidos.map((d) => `\`${d.replaceAll('`', '').slice(0, 60)}\``).join(', ')}.`,
    sugeridos.length && `Sugestão de assuntos. Para usar, copie para o texto da ideia: / Suggested topics. To use them, copy this into the idea:\n\n\`\`\`\n${secaoDeAssuntos(sugeridos)}\n\`\`\``,
  ].filter(Boolean);
  return partes.length ? `${MARCA}\n${partes.join('\n\n')}\n\nÉ um aviso automático. Ele não impede a aprovação. / This is an automatic note. It does not block approval.` : null;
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
  const { repository: { discussion: d } } = await pedir('query($dono: String!, $nome: String!, $numero: Int!) { repository(owner: $dono, name: $nome) { discussion(number: $numero) { id title body category { slug } comments(first: 50) { nodes { body author { login } } } } } }', { dono, nome, numero: Number(NUMERO) });
  const ideias = lerIdeias();
  const pular = d.category.slug !== 'ideas' || ideias.some((i) => i.discussao === Number(NUMERO)) || d.comments.nodes.some((c: { body: string; author: { login: string } | null }) => c.author?.login === 'github-actions' && c.body.startsWith(MARCA));
  const aviso = pular ? null : await montarAviso(d.title, d.body, ideias, pelaCloudflare(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN));
  if (aviso) await pedir('mutation($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }', { id: d.id, texto: aviso });
  console.log(aviso ? `#${NUMERO}: comentei as parecidas.` : `#${NUMERO}: nada a comentar.`);
}
