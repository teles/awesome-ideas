/** Monta o README.md e o README-en.md a partir de lista/ideias.json. O que vem antes da lista é escrito à mão e não muda. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIPOS } from '../../src/lib/conversa.ts';
import { ASSUNTOS, MAXIMO_DE_ASSUNTOS } from '../../src/lib/assuntos.ts';
import { SITE } from '../../src/lib/endereco.ts';
import type { ItemDaLista } from '../../src/lib/lista.ts';
import { reservado } from '../desenhar/lista.ts';

export const ARQUIVOS = { pt: 'README.md', en: 'README-en.md' } as const;
/** O começo do aviso acha a lista no README; o resto pode mudar, como o endereço do site. */
const COMECO = '<!-- Montado a partir de ideias.json';
export const AVISO = `${COMECO}: o que for escrito daqui para baixo é refeito. Para mandar uma ideia: ${SITE}/pt-br/submit/ -->`;

export function montarLinha(i: ItemDaLista, idioma: 'pt' | 'en', repo: string) {
  const { nome, texto } = i[idioma];
  return `- ${i.discussao ? `[#${i.discussao}](https://github.com/${repo}/discussions/${i.discussao}) - ` : ''}${nome} - ${texto}`;
}

export function montarReadme(atual: string, ideias: ItemDaLista[], idioma: 'pt' | 'en', repo = 'teles/awesome-ideas') {
  if (!atual.includes(COMECO)) throw new Error('O README perdeu o aviso que marca o começo da lista.');
  return `${atual.split(COMECO)[0]}${AVISO}\n\n${ideias.map((i) => montarLinha(i, idioma, repo)).join('\n')}\n`;
}

export function conferir(ideias: ItemDaLista[]) {
  const vistos = new Set<string | number>();
  for (const i of ideias) {
    const onde = `Ideia "${i.pt?.nome ?? i.slug}"`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug ?? '') || reservado(i.slug)) throw new Error(`${onde}: slug inválido.`);
    for (const t of [i.pt?.nome, i.pt?.texto, i.en?.nome, i.en?.texto])
      if (typeof t !== 'string' || !t.trim() || t.includes('\n')) throw new Error(`${onde}: falta nome ou texto em um dos idiomas, ou há quebra de linha.`);
    if (!Object.hasOwn(TIPOS, i.tipo ?? '')) throw new Error(`${onde}: tipo desconhecido.`);
    const assuntos = i.assuntos ?? [];
    if (assuntos.length > MAXIMO_DE_ASSUNTOS || new Set(assuntos).size < assuntos.length || assuntos.some((k) => !Object.hasOwn(ASSUNTOS, k))) throw new Error(`${onde}: assunto desconhecido, repetido ou acima de ${MAXIMO_DE_ASSUNTOS}.`);
    if (i.discussao !== undefined && !(Number.isInteger(i.discussao) && i.discussao > 0)) throw new Error(`${onde}: número de conversa inválido.`);
    for (const chave of [i.slug, i.discussao]) {
      if (chave !== undefined && vistos.has(chave)) throw new Error(`${onde}: "${chave}" já é de outra ideia.`);
      if (chave !== undefined) vistos.add(chave);
    }
  }
}

export const lerIdeias = (pasta = 'lista') => JSON.parse(readFileSync(join(pasta, 'ideias.json'), 'utf8')) as ItemDaLista[];

export function gravar(ideias: ItemDaLista[], pasta = 'lista') {
  conferir(ideias);
  const novos = Object.entries(ARQUIVOS).map(([idioma, arquivo]) => [arquivo, montarReadme(readFileSync(join(pasta, arquivo), 'utf8'), ideias, idioma as 'pt' | 'en')]);
  writeFileSync(join(pasta, 'ideias.json'), `${JSON.stringify(ideias, null, 2)}\n`);
  for (const [arquivo, texto] of novos) writeFileSync(join(pasta, arquivo), texto);
}

if (import.meta.main) { gravar(lerIdeias()); console.log('README.md e README-en.md montados.'); }
