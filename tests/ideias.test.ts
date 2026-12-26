import { describe, expect, it } from 'vitest';
import paletas from '../src/data/paletas.json';
import { contraste, montarPaleta } from '../src/lib/cores';
import { escolherDoDia, hojeEmSaoPaulo } from '../src/lib/dia';
import { desenhadas as ideias, noMural, parecidas, recentes, TAMANHOS, temDesenho, totalDaLista } from '../src/lib/ideias';
import { paginasVisiveis, totalDePaginas } from '../src/lib/paginacao';

describe('dados', () => {
  it('não repete endereço e mostra todas, com as desenhadas primeiro', () => {
    expect(new Set(recentes.map((i) => i.id)).size).toBe(recentes.length);
    expect(noMural).toHaveLength(recentes.length);
    expect(noMural.slice(0, ideias.length).every(temDesenho)).toBe(true);
  });
  it.each(ideias)('$id tem status coerente', (i) => {
    if (i.status === 'arquivada') expect(i.motivo?.pt && i.motivo.en).toBeTruthy();
    if (i.tamanho || !i.desenhista) expect(TAMANHOS).toContain(i.tamanho);
    expect(i.paleta.combinacao === null).toBe(i.status === 'arquivada');
  });
  it('credita o Teles quando a lista não diz de quem é', () => expect(ideias.find((i) => i.id === 'meow')!.autor.nome).toBe('Teles'));
  it('não conta as arquivadas no total', () => expect(totalDaLista).toBe(recentes.filter((i) => i.status !== 'arquivada').length));
  it('não sugere a própria ideia nem arquivadas', () => {
    for (const i of recentes) expect(parecidas(i).some((p) => p.id === i.id || p.status === 'arquivada')).toBe(false);
  });
  it('sugere pelo significado', () => expect(parecidas(recentes.find((i) => i.id === 'pac-maps')!)[0].id).toBe('bombermaps'));
});

describe('contraste', () => {
  const todas = [...ideias, ...paletas.map((p) => ({ id: `combinação ${p.combinacao}`, paleta: montarPaleta(p) }))];
  it.each(todas)('$id é legível', ({ paleta }) => {
    expect(contraste(paleta.fundo.hex, paleta.texto)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(paleta.fundo.hex, paleta.traco.hex)).toBeGreaterThanOrEqual(3);
  });
});

describe('ideia do dia', () => {
  it('vira à meia-noite de São Paulo', () => {
    expect(hojeEmSaoPaulo(new Date('2026-12-26T02:59:00Z'))).toBe(Date.UTC(2026, 11, 25));
    expect(hojeEmSaoPaulo(new Date('2026-12-26T03:00:00Z'))).toBe(Date.UTC(2026, 11, 26));
  });
  it('percorre a lista e recomeça', () => {
    const dias = [24, 25, 26, 27, 28].map((d) => escolherDoDia(['a', 'b', 'c'], Date.UTC(2026, 11, d)));
    expect(dias).toEqual(['c', 'a', 'b', 'c', 'a']);
  });
});

describe('paginação', () => {
  it.each([
    [1, 1, [1]], [1, 2, [1, 2]], [1, 30, [1, 2, null, 30]], [3, 30, [1, 2, 3, 4, null, 30]],
    [4, 30, [1, 2, 3, 4, 5, null, 30]], [15, 30, [1, null, 14, 15, 16, null, 30]], [30, 30, [1, null, 29, 30]],
  ])('página %i de %i', (atual, total, esperado) => expect(paginasVisiveis(atual, total)).toEqual(esperado));
  it('sempre tem ao menos uma página', () => expect([0, 9, 10, 263].map(totalDePaginas)).toEqual([1, 1, 2, 30]));
});
