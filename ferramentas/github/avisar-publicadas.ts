/** Depois de cada publicação, avisa na conversa que a ideia está no ar ou foi atualizada. O GitHub manda o aviso a quem a enviou.
 *  Pode ser repetido: quem já recebeu não recebe de novo, e quem ficou para trás recebe na próxima. */
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import type { Registro } from '../desenhar/registros.ts';
import { lerIdeias } from '../lista/montar.ts';
import { atualizada } from './aprovacao.ts';
import { conectar, lerConversas, tem, tirarEtiqueta } from './pedir.ts';

export const MARCA = '<!-- no-ar -->';
/** As conversas anteriores a esta entraram antes de o aviso existir. */
const PRIMEIRA = 319;

/** As mais novas. Cabem todas as que uma publicação consegue aprovar de uma vez, e a pergunta ao GitHub é uma só. */
export const paraAvisar = (ideias: ItemDaLista[]) => ideias.filter((i) => (i.discussao ?? 0) >= PRIMEIRA).slice(0, 50);
const semMarcacao = (t: string) => t.replace(/[\\[\]*_`<>@#]/g, (c) => (c === '@' || c === '<' ? '' : `\\${c}`));
export const montarRecado = ({ slug, pt, en }: ItemDaLista) =>
  `${MARCA}\nSua ideia está no ar: [${semMarcacao(pt.nome)}](${SITE}/pt-br/ideas/${slug}/). Obrigado!\n\nYour idea is live: [${semMarcacao(en.nome)}](${SITE}/ideas/${slug}/). Thank you!`;

/** O card usa um resumo escrito à parte, que pode ficar para trás quando o texto muda. */
export function montarAtualizada({ slug, pt }: ItemDaLista, resumo?: { pt?: string; en?: string }) {
  const frases = [resumo?.pt, resumo?.en].filter((t) => t !== undefined).map((t) => `> ${semMarcacao(t)}`);
  return `A lista e o site já têm o texto novo: [${semMarcacao(pt.nome)}](${SITE}/pt-br/ideas/${slug}/). / The list and the site now have the new text.${frases.length ? `\n\nO card usa este resumo, que não muda sozinho. Se ele ficou desatualizado, corrija em \`src/data/apresentacao.json\`, na branch \`site\`:\n\n${frases.join('\n>\n')}` : ''}`;
}

if (import.meta.main) {
  const { dono, nome, pedir } = conectar();
  const ideias = lerIdeias();
  const novas = paraAvisar(ideias);
  type Lida = { id: string; comments: { nodes: { body: string; author: { login: string } | null }[] } } | null;
  let lidas: Record<string, Lida> = {};
  try {
    if (novas.length) lidas = (await pedir(`query($dono: String!, $nome: String!) { repository(owner: $dono, name: $nome) { ${novas.map((i) => `d${i.discussao}: discussion(number: ${i.discussao}) { id comments(first: 100) { nodes { body author { login } } } }`).join(' ')} } }`, { dono, nome })).repository;
  } catch (e) { console.log(`::warning::não deu para ler as conversas das ideias novas: ${(e as Error).message}`); }
  for (const ideia of novas) {
    const d = lidas[`d${ideia.discussao}`];
    if (!d || d.comments.nodes.some((c) => c.author?.login === 'github-actions' && c.body.startsWith(MARCA))) continue;
    try {
      await pedir('mutation($id: ID!, $texto: String!) { addDiscussionComment(input: { discussionId: $id, body: $texto }) { clientMutationId } }', { id: d.id, texto: montarRecado(ideia) });
      console.log(`#${ideia.discussao}: avisei que está no ar.`);
    } catch (e) { console.log(`::warning::#${ideia.discussao}: não deu para avisar: ${(e as Error).message}`); }
  }

  const resumos = JSON.parse(readFileSync('src/data/apresentacao.json', 'utf8')) as Registro[];
  for (const c of (await lerConversas(pedir, dono, nome)).filter((c) => tem(c, 'update'))) {
    const ideia = ideias.find((i) => i.discussao === c.number);
    try {
      // Mudou de novo durante a publicação: fica com a etiqueta, e a próxima publicação decide.
      if (!ideia || !isDeepStrictEqual(atualizada(c, ideia, dono), ideia)) continue;
      await tirarEtiqueta(pedir, c, 'update', montarAtualizada(ideia, resumos.find((r) => r.slug === ideia.slug)?.resumo));
      console.log(`#${c.number}: avisei que foi atualizada.`);
    } catch (e) { console.log(`::warning::#${c.number}: não deu para avisar da atualização: ${(e as Error).message}`); }
  }
}
