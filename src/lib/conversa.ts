/** O texto da conversa de uma ideia no GitHub: é igual para todas, venham do site, do formulário do GitHub ou da lista antiga. */
import { escreverAssuntos, lerAssuntos } from './assuntos.ts';
import { SITE } from './endereco.ts';
import { Motivo } from './motivo.ts';

export type IdiomaDaIdeia = 'pt' | 'en';
export interface NomeETexto { nome: string; texto: string }
export interface Credito { nome: string; link?: string }
export interface DadosDaIdeia {
  pt?: NomeETexto; en?: NomeETexto; tipo?: string; assuntos?: string[]; autor?: Credito; cores?: string; desenho?: string; aceite?: boolean;
  /** O desenho feito no site: os dados em JSON e o aceite da licença dele. Com `ia`, é um rascunho do robô. */
  feito?: { dados: string; aceite: boolean; ia?: true };
}

export const TIPOS: Record<string, [pt: string, en: string]> = {
  app: ['App', 'App'], site: ['Site', 'Website'], bookmarklet: ['Bookmarklet', 'Bookmarklet'], extensao: ['Extensão', 'Extension'],
  jogo: ['Jogo', 'Game'], bot: ['Bot', 'Bot'], dispositivo: ['Dispositivo', 'Device'], ferramenta: ['Ferramenta', 'Tool'],
};
const TITULOS = { pt: 'Português', en: 'English', tipo: 'Tipo / Type', assuntos: 'Assuntos / Topics', autor: 'Crédito / Credit', cores: 'Cores / Colors', desenho: 'Desenho / Drawing', feito: 'Desenho feito no site / Drawing made on the site', licenca: 'Licença / License' };
const LICENCA = '- [x] O texto é meu e eu o libero em [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br). / I wrote this text and release it under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).';

const DESENHOS = `${SITE}/pending-drawings/`;
const POR_IA = 'Rascunho feito com IA, livre em CC0. / Draft made with AI, free under CC0.';
const escreverFeito = ({ dados, aceite, ia }: NonNullable<DadosDaIdeia['feito']>) =>
  `[Ver o desenho / See the drawing](${DESENHOS})\n\n- [${aceite ? 'x' : ' '}] ${ia ? POR_IA : 'Eu fiz este desenho e o libero em CC0. / I made this drawing and release it under CC0.'}\n\n<details><summary>Dados do desenho / Drawing data</summary>\n\n\`\`\`json\n${dados}\n\`\`\`\n\n</details>`;

export function escreverConversa(d: DadosDaIdeia) {
  const texto = (t?: NomeETexto) => t && `**${t.nome}**\n\n${t.texto}`;
  const tipo = d.tipo && TIPOS[d.tipo];
  const partes: [string, string | false | 0 | undefined][] = [
    [TITULOS.pt, texto(d.pt)], [TITULOS.en, texto(d.en)], [TITULOS.tipo, tipo && [...new Set(tipo)].join(' / ')], [TITULOS.assuntos, d.assuntos?.length && escreverAssuntos(d.assuntos)],
    [TITULOS.autor, d.autor && (d.autor.link ? `[${d.autor.nome}](${d.autor.link})` : d.autor.nome)],
    [TITULOS.cores, d.cores], [TITULOS.desenho, d.desenho], [TITULOS.feito, d.feito && escreverFeito(d.feito)], [TITULOS.licenca, d.aceite && LICENCA],
  ];
  return partes.filter(([, v]) => v).map(([titulo, v]) => `### ${titulo}\n\n${v}`).join('\n\n');
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** O GitHub aceita até três espaços antes do título. */
const SECAO = /^ {0,3}### +(.*)$/gm;
const umaLinha = (t: string) => t.replace(/\s+/g, ' ').trim();

/** O crédito é uma linha curta. O corte evita gastar tempo com um texto enorme posto ali de propósito. */
function lerCredito(t = ''): Credito | undefined {
  t = t.slice(0, 400);
  const link = t.match(/https?:\/\/[^\s)<>"]+/)?.[0];
  const nome = umaLinha(t.match(/^\[([^\]]+)\]\(/)?.[1] ?? t.replace(link ?? '', '').replace(/[\s,;:|<>()-]+$/, ''));
  return nome ? { nome, ...(link && { link }) } : undefined;
}

const DESENHO_GUARDADO = /<details><summary>Dados do desenho \/ Drawing data<\/summary>\n\n```json\n.*\n```\n\n<\/details>/;
/** Letras que não aparecem na tela ou que mudam a ordem do que se lê. O "junta" dos emojis (U+200D) fica de fora. */
const INVISIVEIS = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/;

/** Quem aprova lê a conversa como o GitHub a mostra, e o robô publica o que está escrito. Aqui o robô acha o que o GitHub esconderia.
 *  Devolve o motivo, ou null se a conversa pode ser lida com segurança. */
export function conferirCorpo(corpo: string): Motivo | null {
  const texto = corpo.replace(/\r/g, '');
  // O único bloco recolhido que vale é o do desenho, que o próprio site escreve.
  const visivel = texto.replace(DESENHO_GUARDADO, '');
  if (visivel.includes('<!--')) return new Motivo('o texto tem um comentário escondido (`<!-- -->`)', 'the text has a hidden comment (`<!-- -->`)');
  const marca = visivel.match(/<\/?[a-zA-Z][^>\n]*>/)?.[0];
  if (marca) return new Motivo(`o texto tem \`${marca.replaceAll('`', '')}\`, que o GitHub lê como marcação e não mostra`, `the text has \`${marca.replaceAll('`', '')}\`, which GitHub reads as markup and does not show`);
  if (/^ {0,3}\[[^\]\n]+\]:/m.test(visivel)) return new Motivo('o texto tem uma referência de link, que o GitHub esconde', 'the text has a link reference, which GitHub hides');
  if (INVISIVEIS.test(visivel)) return new Motivo('o texto tem caracteres invisíveis', 'the text has invisible characters');
  const titulos = [...texto.matchAll(SECAO)].map((t) => t[1].trim());
  const repetido = titulos.find((t, n) => titulos.findIndex((outro) => semAcento(outro) === semAcento(t)) !== n);
  return repetido ? new Motivo(`a seção "${repetido}" aparece mais de uma vez`, `the "${repetido}" section appears more than once`) : null;
}

/** Põe o rascunho da IA no fim da conversa, no lugar do anterior se houver. O resto do texto fica como a pessoa escreveu. */
export function guardarRascunho(corpo: string, dados: string): string {
  const secoes = corpo.replace(/\r/g, '').split(/(?=^ {0,3}### )/m).filter((s) => semAcento(s.split('\n')[0].replace(/^ {0,3}### +/, '')) !== semAcento(TITULOS.feito));
  return `${secoes.join('').trimEnd()}\n\n### ${TITULOS.feito}\n\n${escreverFeito({ dados, aceite: true, ia: true })}`;
}

export const secaoDeAssuntos = (chaves: string[]) => `### ${TITULOS.assuntos}\n\n${escreverAssuntos(chaves)}`;

/** O formulário do GitHub não põe o nome no texto: nesse caso ele vem do título, que muda sem deixar registro de edição. */
export const usaOTitulo = (corpo: string) => { const { pt, en } = lerConversa('\u0000', corpo); return [pt, en].some((t) => t?.nome === '\u0000'); };

/** Lê de volta o que `escreverConversa` e o formulário do GitHub escrevem. O título da conversa é o nome quando o texto não traz outro. */
export function lerConversa(titulo: string, corpo: string): DadosDaIdeia & { desconhecidos: string[] } {
  const secoes = new Map(corpo.replace(/\r/g, '').split(/^ {0,3}### +/m).slice(1).map((s) => {
    const [cabeca, ...resto] = s.split('\n');
    const valor = resto.join('\n').trim();
    return [semAcento(cabeca), valor === '_No response_' ? '' : valor];
  }));
  const secao = (nome: keyof typeof TITULOS) => secoes.get(semAcento(TITULOS[nome])) || undefined;
  const texto = (idioma: IdiomaDaIdeia): NomeETexto | undefined => {
    const [, nome, resto] = secao(idioma)?.match(/^(?:\*\*(.+?)\*\*[ \t]*(?:\n|$))?([\s\S]*)$/) ?? [];
    return resto?.trim() ? { nome: umaLinha(nome ?? titulo), texto: umaLinha(resto) } : undefined;
  };
  const feito = secao('feito');
  const dados = feito?.match(/^```json\n(.*)\n```$/m)?.[1];
  const tipo = semAcento(secao('tipo') ?? '').split('/')[0].trim();
  return {
    pt: texto('pt'), en: texto('en'), autor: lerCredito(secao('autor')), cores: secao('cores'), desenho: secao('desenho'), aceite: /- \[x\]/i.test(secao('licenca') ?? ''),
    ...lerAssuntos(secao('assuntos')),
    ...(dados && { feito: { dados, aceite: /^- \[x\]/im.test(feito!), ...(feito!.includes(POR_IA) && { ia: true as const }) } }),
    tipo: Object.keys(TIPOS).find((k) => TIPOS[k].some((n) => semAcento(n) === tipo)),
  };
}
