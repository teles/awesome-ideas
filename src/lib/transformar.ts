/** Mover, aumentar, girar e espelhar formas. A espessura do traço não muda, para todas as partes do desenho terem o mesmo peso. */
import type { Forma } from './formas';
import type { Ponto } from './traco';

/** x' = a·x + c·y + e; y' = b·x + d·y + f, como no SVG. */
export type Matriz = [a: number, b: number, c: number, d: number, e: number, f: number];
/** As formas de uma peça pronta andam juntas. O número só existe na ferramenta: não vai para o arquivo. */
export type Peca = Forma & { grupo?: number };
export interface Caixa { x: number; y: number; l: number; a: number }
export type Alca = 'no' | 'n' | 'ne' | 'l' | 'se' | 's' | 'so' | 'o';

const redondo = (n: number) => Math.round(n * 10) / 10 || 0;
export const mover = (dx: number, dy: number): Matriz => [1, 0, 0, 1, dx, dy];
const escalar = (sx: number, sy: number, x: number, y: number): Matriz => [sx, 0, 0, sy, x - sx * x, y - sy * y];
export const espelhar = ({ x, l }: Caixa) => escalar(-1, 1, x + l / 2, 0);
export const centro = ({ x, y, l, a }: Caixa): [number, number] => [x + l / 2, y + a / 2];

/** Os caminhos do site só têm M, L, C e Z absolutos: basta mudar cada par de números. */
export function transformar<T extends Forma>(f: T, [a, b, c, d, e, g]: Matriz): T {
  const levar = (x: number, y: number) => [redondo(a * x + c * y + e), redondo(b * x + d * y + g)];
  if ('d' in f) {
    if (/[^MLCZ\d\s,.-]/.test(f.d)) throw new Error('caminho com comando desconhecido');
    return { ...f, d: f.d.replace(/(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g, (_, x, y) => levar(Number(x), Number(y)).join(' ')) };
  }
  const [cx, cy] = levar(f.cx, f.cy);
  return { ...f, cx, cy, r: Math.min(20, Math.max(1, redondo(f.r * Math.sqrt(Math.abs(a * d - b * c))))) };
}

/** O espaço que as formas ocupam, sem precisar de uma tela. As curvas são medidas em alguns pontos. */
export function limites(formas: Forma[]): Caixa {
  const pontos: Ponto[] = [];
  for (const f of formas) {
    if (!('d' in f)) { pontos.push([f.cx - f.r, f.cy - f.r], [f.cx + f.r, f.cy + f.r]); continue; }
    let de: Ponto = [0, 0];
    for (const [, comando, numeros] of f.d.matchAll(/([MLC])([^MLCZ]*)/g)) {
      const n = numeros.match(/-?[\d.]+/g)!.map(Number);
      const p = n.flatMap((x, i): Ponto[] => (i % 2 ? [] : [[x, n[i + 1]]]));
      if (comando === 'C') for (let i = 0; i < p.length; i += 3) {
        const [a, b, c] = p.slice(i, i + 3);
        for (let t = 0.1; t < 1; t += 0.1) pontos.push([0, 1].map((e) => (1 - t) ** 3 * de[e] + 3 * (1 - t) ** 2 * t * a[e] + 3 * (1 - t) * t * t * b[e] + t ** 3 * c[e]) as Ponto);
        pontos.push(c);
        de = c;
      } else { pontos.push(...p); de = p.at(-1)!; }
    }
  }
  const [xs, ys] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, l: Math.max(...xs) - x, a: Math.max(...ys) - y };
}

/** O ponto da caixa que uma alça puxa. */
export const canto = ({ x, y, l, a }: Caixa, alca: Alca): Ponto => [/o$/.test(alca) ? x : /[le]$/.test(alca) ? x + l : x + l / 2, /^n/.test(alca) ? y : /^s/.test(alca) ? y + a : y + a / 2];

const MENOR = 5;
/** Pelo canto, aumenta por igual. Pelo lado, só estica. O lado oposto fica parado. */
export function aumentar({ x, y, l, a }: Caixa, alca: Alca, [px, py]: [number, number]): Matriz {
  const [oeste, norte] = [/o$/.test(alca), /^n/.test(alca)];
  const [ax, ay] = [oeste ? x + l : x, norte ? y + a : y];
  const [lado, altura] = [oeste ? -l : l, norte ? -a : a];
  if (alca.length === 2) {
    const quanto = ((px - ax) * lado + (py - ay) * altura) / (l * l + a * a || 1);
    const k = Math.max(MENOR / Math.max(l, a, 1), quanto);
    return escalar(k, k, ax, ay);
  }
  const esticar = (de: number, ate: number) => (Math.abs(de) < 1 ? 1 : Math.max(MENOR / Math.abs(de), ate / de));
  return alca === 'l' || alca === 'o' ? escalar(esticar(lado, px - ax), 1, ax, 0) : escalar(1, esticar(altura, py - ay), 0, ay);
}

/** `passo` prende o giro a múltiplos dele, em graus. */
export function girar(caixa: Caixa, [dx, dy]: [number, number], [px, py]: [number, number], passo = 0): Matriz {
  const [x, y] = centro(caixa);
  let t = Math.atan2(py - y, px - x) - Math.atan2(dy - y, dx - x);
  if (passo) { const p = (passo * Math.PI) / 180; t = Math.round(t / p) * p; }
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
}
