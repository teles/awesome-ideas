import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { combinacoes } from '../ferramentas/desenhar/combinacoes';
import { acrescentar, lerFormas, montarSvg, type Forma } from '../src/lib/formas';
import { escreverIdeias } from '../ferramentas/desenhar/registros';
import { salvar, type Pedido } from '../ferramentas/desenhar/salvar';
import { tracar, type Ponto } from '../src/lib/traco';
import { lista } from '../src/lib/lista';
import dados from '../src/data/apresentacao.json';

describe('traço', () => {
  it('ignora um toque e encurta uma reta', () => {
    expect(tracar([[10, 10], [11, 10]])).toBeNull();
    const reta = Array.from({ length: 50 }, (_, i): Ponto => [10 + i * 2, 20]);
    expect(tracar(reta)!.match(/C/g)).toHaveLength(1);
  });
  it('fecha um círculo quase completo e fica perto do original', () => {
    const volta = Array.from({ length: 82 }, (_, i): Ponto => [100 + 40 * Math.cos(i / 13), 80 + 40 * Math.sin(i / 13)]);
    const d = tracar(volta)!;
    expect(d).toMatch(/Z$/);
    const nos = [...d.matchAll(/ ([\d.]+) ([\d.]+)(?=C|Z)/g)].map((m) => Math.hypot(Number(m[1]) - 100, Number(m[2]) - 80));
    for (const r of nos.slice(1)) expect(Math.abs(r - 40)).toBeLessThan(3);
  });
});

describe('formas', () => {
  it.each(readdirSync('src/doodles').filter((f) => f.endsWith('.svg')))('lê e regrava %s sem perder nada', (arquivo) => {
    const svg = readFileSync(`src/doodles/${arquivo}`, 'utf8');
    const tags = (s: string) => s.match(/<(path|circle)[^>]*>/g);
    expect(tags(montarSvg(lerFormas(svg)))).toEqual(tags(svg));
  });
  it('guarda a cor de cada forma', () => {
    const formas: Forma[] = [{ tipo: 'mancha', d: 'M1 1L5 5Z', cor: 3 }, { tipo: 'traco', d: 'M0 0L9 9', cor: 2 }, { tipo: 'ponto', cx: 1, cy: 2, r: 3, cor: 3 }];
    const svg = montarSvg(formas);
    expect(svg).toContain('class="d c3"');
    expect(lerFormas(svg)).toEqual(formas);
  });
  it('guarda a espessura só quando não é a normal', () => {
    const fino: Forma = { tipo: 'traco', d: 'M0 0L9 9', espessura: 3 };
    expect(lerFormas(montarSvg([fino]))).toEqual([fino]);
    expect(montarSvg([{ ...fino, espessura: 5.5 }])).not.toContain('stroke-width');
    expect(() => montarSvg([{ ...fino, espessura: 99 }])).toThrow();
  });
  it('põe a mancha atrás dos traços e recusa código no caminho', () => {
    const [a, b]: Forma[] = [{ tipo: 'traco', d: 'M0 0L9 9' }, { tipo: 'mancha', d: 'M1 1L5 5Z' }];
    expect(acrescentar([a], b)).toEqual([b, a]);
    expect(() => montarSvg([{ tipo: 'traco', d: 'M0 0"/><script>' }])).toThrow();
  });
});

describe('combinações', () => {
  const todas = combinacoes();
  it('oferece as que o site já usa', () => {
    for (const { wada } of dados) if (wada) expect(todas.find((c) => c.numero === wada.combinacao)?.opcoes).toContainEqual(expect.objectContaining(wada));
  });
});

describe('salvar', () => {
  let raiz: string;
  const json = () => readFileSync(join(raiz, 'src/data/apresentacao.json'), 'utf8');
  // Uma ideia sai dos dados para o teste ter o que acrescentar, mesmo com todas desenhadas.
  const livre = lista.find((i) => i.slug === 'gridiota')!;
  const original = escreverIdeias(dados.filter((d) => d.slug !== livre.slug));
  const pedido: Pedido = {
    slug: livre.slug, tamanho: 1, texto: 'Texto curto', textoEn: 'Short text', formas: [{ tipo: 'traco', d: 'M10 10L90 90' }],
    wada: { combinacao: 164, fundo: 'Orange Yellow', traco: 'Violet', detalhe: 'Red Orange' },
  };
  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), 'desenhar-'));
    for (const p of ['src/data', 'src/doodles', 'lista']) mkdirSync(join(raiz, p), { recursive: true });
    for (const f of ['src/doodles/meow.svg', 'lista/ideias.json']) cpSync(f, join(raiz, f));
    writeFileSync(join(raiz, 'src/data/apresentacao.json'), original);
  });
  afterEach(() => rmSync(raiz, { recursive: true }));

  it('mantém o formato do arquivo', () => expect(escreverIdeias(dados)).toBe(readFileSync('src/data/apresentacao.json', 'utf8')));
  it('acrescenta uma ideia sem mexer nas outras', () => {
    const { slug } = salvar(pedido, raiz);
    expect(slug).toBe(livre.slug);
    expect(json().startsWith(original.trimEnd().slice(0, -2))).toBe(true);
    expect(JSON.parse(json()).at(-1)).toMatchObject({ slug, status: 'aberta', resumo: { pt: 'Texto curto', en: 'Short text' } });
    expect(readFileSync(join(raiz, `src/doodles/${slug}.svg`), 'utf8')).toContain('M10 10L90 90');
  });
  it('não repete o texto que já está na lista', () => {
    salvar({ ...pedido, texto: livre.pt.texto, textoEn: livre.en.texto }, raiz);
    expect(JSON.parse(json()).at(-1)).not.toHaveProperty('resumo');
  });
  it('grava a terceira cor só quando o desenho usa', () => {
    const wada = combinacoes().find((c) => c.cores === 4)!.opcoes[0];
    salvar({ ...pedido, wada }, raiz);
    expect(JSON.parse(json()).at(-1).wada).not.toHaveProperty('detalhe2');
    salvar({ ...pedido, wada, formas: [{ tipo: 'mancha', d: 'M1 1L5 5Z', cor: 3 }] }, raiz);
    expect(JSON.parse(json()).at(-1).wada).toEqual(wada);
  });
  it('atualiza uma ideia que já existe e guarda o resto dela', () => {
    const antes = dados.find((d) => d.slug === 'pairmodoro')!;
    salvar({ ...pedido, slug: antes.slug }, raiz);
    const depois = JSON.parse(json());
    expect(depois).toHaveLength(JSON.parse(original).length);
    expect(depois.find((d: { slug: string }) => d.slug === 'pairmodoro')).toMatchObject({ status: antes.status, projeto: antes.projeto, feitoPor: antes.feitoPor, wada: pedido.wada });
  });
  it.each([
    ['sem desenho', { formas: [] }], ['sem contraste', { wada: { combinacao: 164, fundo: 'Orange Yellow', traco: 'Red Orange' } }],
    ['cor de outra combinação', { wada: { combinacao: 164, fundo: 'Black', traco: 'Violet' } }], ['ideia fora da lista', { slug: 'nao-existe' }], ['sem texto', { texto: ' ' }],
    ['tamanho desconhecido', { tamanho: 4 }],
    ['cor que a combinação não tem', { formas: [{ tipo: 'traco', d: 'M1 1L5 5', cor: 3 }] }],
  ])('recusa %s e não grava nada', (_, erro) => {
    expect(() => salvar({ ...pedido, ...erro } as Pedido, raiz)).toThrow();
    expect(json()).toBe(original);
  });
});
