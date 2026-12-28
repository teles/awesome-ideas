/** O desenho que alguém fez no formulário. Só a lista de formas viaja: nenhum SVG de fora entra no site. */
import { type Forma, type NumeroCor } from './formas.ts';
import { Motivo } from './motivo.ts';

export interface Desenho { combinacao: number; formas: Forma[] }
export const LIMITE_FORMAS = 150;
const LIMITE_TEXTO = 24_000;

const N = '-?\\d{1,3}(?:\\.\\d)?';
/** O que `tracar` escreve e o que as peças prontas têm: curvas e retas, em uma ou mais partes. */
const CAMINHO = new RegExp(`^(?:M${N} ${N}(?:C${N}(?: ${N}){5}|L${N} ${N})+Z?)+$`);
/** O quadro é de 200 por 160. As curvas podem passar um pouco da borda, mas não cobrir o resto da página. */
const FOLGA = 20;
const dentroDoQuadro = (d: string) => d.match(/-?\d+(?:\.\d)?/g)!.every((n, i) => Number(n) >= -FOLGA && Number(n) <= (i % 2 ? 160 : 200) + FOLGA);
export const cabe = (formas: Forma[]) => formas.length <= LIMITE_FORMAS && JSON.stringify(formas).length <= LIMITE_TEXTO;

function conferirForma(v: unknown): Forma {
  const f = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const numero = (n: unknown, de: number, ate: number) => {
    if (typeof n !== 'number' || !(n >= de && n <= ate)) throw new Motivo('o desenho tem uma medida inválida', 'the drawing has an invalid measurement');
    return Math.round(n * 10) / 10;
  };
  if (f.cor !== undefined && ![1, 2, 3].includes(f.cor as number)) throw new Motivo('o desenho tem uma cor inválida', 'the drawing has an invalid color');
  const cor = f.cor === undefined ? {} : { cor: f.cor as NumeroCor };
  if (f.tipo === 'ponto') return { tipo: 'ponto', ...cor, cx: numero(f.cx, 0, 200), cy: numero(f.cy, 0, 160), r: numero(f.r, 1, 20) };
  if (f.tipo !== 'traco' && f.tipo !== 'mancha') throw new Motivo('o desenho tem uma forma desconhecida', 'the drawing has an unknown shape');
  if (typeof f.d !== 'string' || f.d.length > LIMITE_TEXTO || !CAMINHO.test(f.d)) throw new Motivo('o desenho tem um traço inválido', 'the drawing has an invalid stroke');
  if (!dentroDoQuadro(f.d)) throw new Motivo('o desenho sai do quadro', 'the drawing goes outside the frame');
  return { tipo: f.tipo, ...cor, d: f.d, ...(f.tipo === 'traco' && f.espessura !== undefined && { espessura: numero(f.espessura, 1, 20) }) };
}
/** Se a forma passa na conferência. O formulário usa para não deixar montar o que depois seria recusado. */
export const formaValida = (f: Forma) => { try { conferirForma(f); return true; } catch { return false; } };
/** Refaz a lista só com o que conhece. Lança um erro, com o motivo, se algo não servir. */
export function conferirFormas(v: unknown): Forma[] {
  if (!Array.isArray(v) || !v.length) throw new Motivo('o desenho está vazio', 'the drawing is empty');
  if (v.length > LIMITE_FORMAS) throw new Motivo('o desenho é grande demais', 'the drawing is too large');
  const formas = v.map(conferirForma);
  if (!cabe(formas)) throw new Motivo('o desenho é grande demais', 'the drawing is too large');
  return formas;
}
export function conferirDesenho(v: unknown, combinacoes: number[]): Desenho {
  const { combinacao, formas } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (!combinacoes.includes(combinacao as number)) throw new Motivo('o desenho usa cores desconhecidas', 'the drawing uses unknown colors');
  return { combinacao: combinacao as number, formas: conferirFormas(formas) };
}
/** Lê o desenho guardado na conversa. Qualquer pessoa pode editar a própria conversa, então ele é conferido de novo. */
export function lerDesenho(feito: { dados: string; aceite: boolean }, combinacoes: number[]): Desenho {
  if (!feito.aceite) throw new Motivo('a licença CC0 do desenho não está marcada', 'the CC0 license of the drawing is not checked');
  let dados: unknown;
  try { dados = JSON.parse(feito.dados); } catch { throw new Motivo('não consegui ler os dados do desenho', 'the drawing data could not be read'); }
  return conferirDesenho(dados, combinacoes);
}

/** O mesmo desenho com os nomes em inglês da API. Nas conversas e nos arquivos ele continua como sempre foi. */
const FORMAS = { traco: 'stroke', mancha: 'fill', ponto: 'dot', circulo: 'circle' } as const;
export type FormaDaApi = { color?: NumeroCor } & ({ type: 'stroke' | 'fill'; d: string; width?: number } | { type: 'dot' | 'circle'; cx: number; cy: number; r: number });
export interface DesenhoDaApi { combination: number; shapes: FormaDaApi[] }
export const paraApi = ({ combinacao, formas }: Desenho): DesenhoDaApi => ({
  combination: combinacao,
  shapes: formas.map((f) => {
    const color = f.cor && { color: f.cor };
    if ('d' in f) return { type: FORMAS[f.tipo], ...color, d: f.d, ...(f.espessura !== undefined && { width: f.espessura }) };
    return { type: FORMAS[f.tipo], ...color, cx: f.cx, cy: f.cy, r: f.r };
  }),
});
/** Só troca os nomes: quem confere é `conferirDesenho`. */
export function daApi(v: unknown): unknown {
  const { combination, shapes } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    combinacao: combination,
    formas: Array.isArray(shapes) ? shapes.map((s) => {
      const { type, color, width, ...medidas } = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return { ...medidas, tipo: Object.entries(FORMAS).find(([, nome]) => nome === type)?.[0], cor: color, espessura: width };
    }) : shapes,
  };
}
