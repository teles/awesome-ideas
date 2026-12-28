import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conferirFormas } from '../src/lib/desenho';
import { PECAS } from '../src/lib/pecas';
import { aumentar, canto, espelhar, girar, limites, mover, transformar, type Alca, type Peca } from '../src/lib/transformar';
import { lerFormas, montarSvg, type Forma } from '../src/lib/formas';

const caixa = { x: 10, y: 20, l: 40, a: 20 };
const reta: Forma = { tipo: 'traco', d: 'M10 20L50 40', espessura: 3 };
const caminho = (f: Forma) => ('d' in f ? f.d : '');

describe('transformar', () => {
  it('move, espelha e gira', () => {
    expect(caminho(transformar(reta, mover(5, -5)))).toBe('M15 15L55 35');
    expect(caminho(transformar(reta, espelhar(caixa)))).toBe('M50 20L10 40');
    expect(caminho(transformar(reta, girar(caixa, [60, 30], [30, 60])))).toBe('M40 10L20 50');
    // 80 graus com o Shift viram 75.
    const [c] = girar(caixa, [60, 30], [30 + Math.cos(1.396), 30 + Math.sin(1.396)], 15);
    expect(c).toBeCloseTo(Math.cos((75 * Math.PI) / 180));
  });
  it.each<[Alca, [number, number], string]>([
    ['se', [90, 60], 'M10 20L90 60'], ['no', [-30, 0], 'M-30 0L50 40'], ['l', [90, 0], 'M10 20L90 40'], ['o', [30, 0], 'M30 20L50 40'], ['n', [0, 0], 'M10 0L50 40'], ['s', [0, 60], 'M10 20L50 60'],
  ])('puxar %s deixa o lado oposto parado', (alca, ate, d) => expect(caminho(transformar(reta, aumentar(caixa, alca, ate)))).toBe(d));
  it('não vira do avesso nem some', () => {
    for (const alca of ['no', 'n', 'ne', 'l', 'se', 's', 'so', 'o'] as const)
      for (const ate of [[-500, -500], [500, 500], [30, 30]] as const) {
        const [sx, , , sy] = aumentar(caixa, alca, [...ate]);
        expect(Math.min(sx, sy), `${alca} ${ate}`).toBeGreaterThan(0);
      }
    expect(aumentar({ x: 5, y: 5, l: 0, a: 30 }, 'l', [80, 0]).every(Number.isFinite)).toBe(true);
  });
  it('mantém a espessura do traço e aumenta o ponto dentro do limite', () => {
    expect(transformar(reta, aumentar(caixa, 'se', [90, 60]))).toMatchObject({ espessura: 3 });
    const ponto: Forma = { tipo: 'ponto', cx: 10, cy: 20, r: 4 };
    expect(transformar(ponto, aumentar(caixa, 'se', [90, 60]))).toEqual({ ...ponto, r: 8 });
    expect(transformar(ponto, [50, 0, 0, 50, 0, 0])).toMatchObject({ r: 20 });
  });
  it('lê todos os desenhos do site: mover zero não muda nada', () => {
    const nums = (f: Forma) => ('d' in f ? f.d.match(/[MLCZ]|-?[\d.]+/g)!.map((v) => (/[A-Z]/.test(v) ? v : Math.round(Number(v) * 10) / 10)) : [f.cx, f.cy].map((n) => Math.round(n * 10) / 10));
    for (const a of readdirSync('src/doodles').filter((f) => f.endsWith('.svg')))
      for (const f of lerFormas(readFileSync(`src/doodles/${a}`, 'utf8'))) expect(nums(transformar(f, mover(0, 0))), a).toEqual(nums(f));
  });
  it('mede formas e acha o canto de cada alça', () => {
    expect(limites([reta, { tipo: 'ponto', cx: 60, cy: 30, r: 5 }])).toEqual({ x: 10, y: 20, l: 55, a: 20 });
    expect(limites([{ tipo: 'traco', d: 'M0 0C0 40 40 40 40 0' }]).a).toBeCloseTo(30);
    expect((['no', 'n', 'ne', 'l', 'se', 's', 'so', 'o'] as const).map((a) => canto(caixa, a).join())).toEqual(['10,20', '30,20', '50,20', '50,30', '50,40', '30,40', '10,40', '10,30']);
  });
  it('recusa comando que não sabe mover', () => expect(() => transformar({ tipo: 'traco', d: 'M1 1h5' }, mover(1, 1))).toThrow());
});

describe('peças prontas', () => {
  const todas = PECAS.flatMap((g) => g.pecas);
  it('têm nomes únicos, cabem no quadro e podem ser salvas', () => {
    expect(new Set(todas.map((p) => p.id)).size).toBe(todas.length);
    for (const { id: nome, formas } of todas) {
      expect(lerFormas(montarSvg(formas)), nome).toEqual(formas);
      for (const f of formas) for (const n of 'd' in f ? f.d.match(/[\d.]+/g)!.map(Number) : [f.cx, f.cy]) expect(n >= 3 && n <= 197, nome).toBe(true);
    }
  });
  it('o formulário aceita todas, também depois de mexidas', () => {
    for (const { id, formas } of todas) {
      expect(conferirFormas(formas), id).toEqual(formas);
      const mexidas = formas.map((f) => transformar(f, girar(limites(formas), [150, 80], [120, 110])));
      expect(conferirFormas(mexidas), id).toEqual(mexidas);
    }
  });
  it('o grupo da ferramenta não vai para o arquivo', () => {
    const f: Peca = { ...reta, grupo: 7 };
    expect(montarSvg([f])).toBe(montarSvg([reta]));
  });
});
