/** Põe na lista as conversas da categoria "Ideas" que têm a etiqueta "approved" e ainda não estão nela.
 *  Relê as que já estão na lista e têm a etiqueta "update".
 *  Depois, põe no site os desenhos com a etiqueta "approved-drawing" das ideias que já estão na lista.
 *  Se algo não puder entrar, tira a etiqueta e explica o motivo na própria conversa. Pode ser repetido. */
import { readFileSync, writeFileSync } from 'node:fs';
import { proximaEstreia } from '../../src/lib/dia.ts';
import { escreverIdeias, type Registro } from '../desenhar/registros.ts';
import { gravar, lerIdeias } from '../lista/montar.ts';
import { atualizada, paraALista } from './aprovacao.ts';
import { paraOSite } from './desenhos.ts';
import { conectar, lerConversas, podeEntrar, tem, tirarEtiqueta, type Conversa } from './pedir.ts';

const { dono, nome, pedir } = conectar();
const ideias = lerIdeias();
const naLista = new Set(ideias.map((i) => i.discussao));
const conversas = await lerConversas(pedir, dono, nome);
const recusar = (c: Conversa, etiqueta: string, texto: string) => tirarEtiqueta(pedir, c, etiqueta, `${texto} Corrija o texto e ponha a etiqueta \`${etiqueta}\` de novo.`);

const novas = conversas.filter((c) => !naLista.has(c.number) && podeEntrar(c)).sort((a, b) => a.number - b.number);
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

// A etiqueta só sai depois de o site ser publicado (avisar-publicadas.ts). Até lá, repetir não muda nada.
for (const c of conversas.filter((c) => tem(c, 'update'))) {
  const n = ideias.findIndex((i) => i.discussao === c.number);
  try {
    if (n < 0) throw new Error('ela ainda não está na lista e precisa antes da etiqueta `approved`');
    const novas = ideias.with(n, atualizada(c, ideias[n], dono));
    gravar(novas);
    ideias[n] = novas[n];
    console.log(`#${c.number} atualizada: ${ideias[n].pt.nome}`);
  } catch (e) {
    const motivo = (e as Error).message;
    console.log(`::warning::#${c.number} não foi atualizada: ${motivo}`);
    await recusar(c, 'update', `Não deu para atualizar a ideia no site: ${motivo}.`);
  }
}

const DADOS = 'src/data/apresentacao.json';
const registros: Registro[] = JSON.parse(readFileSync(DADOS, 'utf8'));
const paletas = JSON.parse(readFileSync('src/data/paletas.json', 'utf8'));
for (const c of conversas.filter((c) => tem(c, 'approved-drawing')).sort((a, b) => a.number - b.number)) {
  const slug = ideias.find((i) => i.discussao === c.number)?.slug;
  if (!slug) { console.log(`#${c.number}: o desenho espera a ideia entrar na lista.`); continue; }
  if (registros.some((r) => r.slug === slug)) continue; // já tem desenho
  try {
    const { registro, svg } = paraOSite(c, slug, dono, paletas);
    writeFileSync(`src/doodles/${slug}.svg`, svg);
    registros.push({ ...registro, estreia: proximaEstreia(registros) });
    writeFileSync(DADOS, escreverIdeias(registros));
    console.log(`#${c.number}: desenho de ${slug} no site.`);
  } catch (e) {
    const motivo = (e as Error).message;
    console.log(`::warning::#${c.number}: o desenho não entrou: ${motivo}`);
    await recusar(c, 'approved-drawing', `O desenho ainda não entrou no site: ${motivo}.`);
  }
}
