/** O desenho que alguém fez no formulário. Só a lista de formas viaja: nenhum SVG de fora entra no site. */
import { type Forma, type NumeroCor } from './formas.ts';

export interface Desenho { combinacao: number; formas: Forma[] }
export const LIMITE_FORMAS = 150;
const LIMITE_TEXTO = 24_000;

const N = '-?\\d{1,3}(?:\\.\\d)?';
/** Exatamente o que `tracar` escreve. */
const CAMINHO = new RegExp(`^M${N} ${N}(?:C${N}(?: ${N}){5})+Z?$`);
export const cabe = (formas: Forma[]) => formas.length <= LIMITE_FORMAS && JSON.stringify(formas).length <= LIMITE_TEXTO;

function conferirForma(v: unknown): Forma {
  const f = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const numero = (n: unknown, de: number, ate: number) => {
    if (typeof n !== 'number' || !(n >= de && n <= ate)) throw new Error('o desenho tem uma medida inválida');
    return Math.round(n * 10) / 10;
  };
  if (f.cor !== undefined && ![1, 2, 3].includes(f.cor as number)) throw new Error('o desenho tem uma cor inválida');
  const cor = f.cor === undefined ? {} : { cor: f.cor as NumeroCor };
  if (f.tipo === 'ponto') return { tipo: 'ponto', ...cor, cx: numero(f.cx, 0, 200), cy: numero(f.cy, 0, 160), r: numero(f.r, 1, 20) };
  if (f.tipo !== 'traco' && f.tipo !== 'mancha') throw new Error('o desenho tem uma forma desconhecida');
  if (typeof f.d !== 'string' || f.d.length > LIMITE_TEXTO || !CAMINHO.test(f.d)) throw new Error('o desenho tem um traço inválido');
  return { tipo: f.tipo, ...cor, d: f.d, ...(f.tipo === 'traco' && f.espessura !== undefined && { espessura: numero(f.espessura, 1, 20) }) };
}
/** Refaz a lista só com o que conhece. Lança um erro, com o motivo, se algo não servir. */
export function conferirFormas(v: unknown): Forma[] {
  if (!Array.isArray(v) || !v.length) throw new Error('o desenho está vazio');
  if (v.length > LIMITE_FORMAS) throw new Error('o desenho é grande demais');
  const formas = v.map(conferirForma);
  if (!cabe(formas)) throw new Error('o desenho é grande demais');
  return formas;
}
export function conferirDesenho(v: unknown, combinacoes: number[]): Desenho {
  const { combinacao, formas } = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (!combinacoes.includes(combinacao as number)) throw new Error('o desenho usa cores desconhecidas');
  return { combinacao: combinacao as number, formas: conferirFormas(formas) };
}
/** Lê o desenho guardado na conversa. Qualquer pessoa pode editar a própria conversa, então ele é conferido de novo. */
export function lerDesenho(feito: { dados: string; aceite: boolean }, combinacoes: number[]): Desenho {
  if (!feito.aceite) throw new Error('a licença CC0 do desenho não está marcada');
  let dados: unknown;
  try { dados = JSON.parse(feito.dados); } catch { throw new Error('não consegui ler os dados do desenho'); }
  return conferirDesenho(dados, combinacoes);
}
