/** Põe na lista as conversas da categoria "Ideas" que têm a etiqueta "approved" e ainda não estão nela.
 *  Relê as que já estão na lista e têm a etiqueta "update".
 *  Depois, põe no site os desenhos com a etiqueta "approved-drawing" das ideias que já estão na lista.
 *  Se algo não puder entrar, tira a etiqueta e explica o motivo na própria conversa. Pode ser repetido. */
import { readFileSync, writeFileSync } from 'node:fs';
import type { EscolhaWada } from '../../src/lib/cores.ts';
import { proximaEstreia } from '../../src/lib/dia.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { Motivo } from '../../src/lib/motivo.ts';
import { escreverIdeias, type Registro } from '../desenhar/registros.ts';
import { gravar, lerIdeias } from '../lista/montar.ts';
import { atualizada, paraALista, podeLer, type Disparo } from './aprovacao.ts';
import { paraOSite } from './desenhos.ts';
import { conectar, lerConversas, montarRecusa, podeEntrar, tem, tirarEtiqueta, type Conversa } from './pedir.ts';

export interface Mundo {
  conversas: Conversa[]; ideias: ItemDaLista[]; registros: Registro[]; paletas: EscolhaWada[]; dono: string;
  /** A conversa que recebeu a etiqueta, como estava naquela hora. Só existe quando foi uma etiqueta que disparou a publicação. */
  disparo: Disparo | null; deEtiqueta: boolean;
  gravarLista(ideias: ItemDaLista[]): void;
  gravarDesenho(slug: string, svg: string, registros: Registro[]): void;
  recusar(c: Conversa, etiqueta: string, recado: string): Promise<unknown>;
  dizer(texto: string): void;
}

const ABERTURAS: Record<string, [string, string]> = {
  approved: ['Esta ideia ainda não entrou na lista', 'This idea is not on the list yet'],
  update: ['Não deu para atualizar a ideia no site', 'The idea could not be updated on the site'],
  'approved-drawing': ['O desenho ainda não entrou no site', 'The drawing is not on the site yet'],
};

/** Uma conversa com problema é recusada sozinha: as outras entram e a publicação segue. */
export async function aprovar({ conversas, ideias, registros, paletas, dono, disparo, deEtiqueta, gravarLista, gravarDesenho, recusar, dizer }: Mundo) {
  const naLista = new Set(ideias.map((i) => i.discussao));
  /** Faz uma tentativa. Se ela lançar um motivo, tira a etiqueta e explica. */
  const tentar = async (c: Conversa, etiqueta: string, fazer: () => void) => {
    try {
      if (!podeLer(c, dono, disparo, deEtiqueta)) return dizer(`#${c.number}: espera a publicação que a etiqueta \`${etiqueta}\` disparou.`);
      fazer();
    } catch (e) {
      dizer(`::warning::#${c.number} (${etiqueta}) ficou de fora: ${(e as Error).message}`);
      await recusar(c, etiqueta, montarRecusa(etiqueta, ABERTURAS[etiqueta], e));
    }
  };

  const novas = conversas.filter((c) => !naLista.has(c.number) && podeEntrar(c)).sort((a, b) => a.number - b.number);
  for (const c of novas) await tentar(c, 'approved', () => {
    const item = paraALista(c, ideias, dono);
    gravarLista([item, ...ideias]);
    ideias.unshift(item);
    dizer(`#${c.number} entrou na lista: ${item.pt.nome}`);
  });
  if (!novas.length) dizer('Nenhuma ideia nova aprovada.');

  // A etiqueta só sai depois de o site ser publicado (avisar-publicadas.ts). Até lá, repetir não muda nada.
  for (const c of conversas.filter((c) => tem(c, 'update'))) await tentar(c, 'update', () => {
    const n = ideias.findIndex((i) => i.discussao === c.number);
    if (n < 0) throw new Motivo('ela ainda não está na lista e precisa antes da etiqueta `approved`', 'it is not on the list yet and needs the `approved` label first');
    const novas = ideias.with(n, atualizada(c, ideias[n], dono));
    gravarLista(novas);
    ideias[n] = novas[n];
    dizer(`#${c.number} atualizada: ${ideias[n].pt.nome}`);
  });

  for (const c of conversas.filter((c) => tem(c, 'approved-drawing')).sort((a, b) => a.number - b.number)) {
    const slug = ideias.find((i) => i.discussao === c.number)?.slug;
    if (!slug) { dizer(`#${c.number}: o desenho espera a ideia entrar na lista.`); continue; }
    if (registros.some((r) => r.slug === slug)) continue; // já tem desenho
    await tentar(c, 'approved-drawing', () => {
      const { registro, svg } = paraOSite(c, slug, dono, paletas);
      const novos = [...registros, { ...registro, estreia: proximaEstreia(registros) }];
      gravarDesenho(slug, svg, novos);
      registros.push(novos.at(-1)!);
      dizer(`#${c.number}: desenho de ${slug} no site.`);
    });
  }
}

/** O GitHub entrega o aviso que disparou a publicação em um arquivo. Só interessa o de uma etiqueta posta em uma conversa. */
export function lerDisparo(nome = process.env.GITHUB_EVENT_NAME, arquivo = process.env.GITHUB_EVENT_PATH): Disparo | null {
  if (nome !== 'discussion' || !arquivo) return null;
  try {
    const { action, discussion: d } = JSON.parse(readFileSync(arquivo, 'utf8'));
    return action === 'labeled' && Number.isInteger(d?.number) && typeof d.title === 'string' && typeof d.body === 'string' ? { number: d.number, title: d.title, body: d.body } : null;
  } catch { return null; }
}

if (import.meta.main) {
  const { dono, nome, pedir } = conectar();
  const DADOS = 'src/data/apresentacao.json';
  await aprovar({
    conversas: await lerConversas(pedir, dono, nome), ideias: lerIdeias(), dono,
    registros: JSON.parse(readFileSync(DADOS, 'utf8')), paletas: JSON.parse(readFileSync('src/data/paletas.json', 'utf8')),
    disparo: lerDisparo(), deEtiqueta: process.env.GITHUB_EVENT_NAME === 'discussion',
    gravarLista: gravar,
    gravarDesenho: (slug, svg, registros) => { writeFileSync(`src/doodles/${slug}.svg`, svg); writeFileSync(DADOS, escreverIdeias(registros)); },
    recusar: (c, etiqueta, recado) => tirarEtiqueta(pedir, c, etiqueta, recado),
    dizer: (texto) => console.log(texto),
  });
}
