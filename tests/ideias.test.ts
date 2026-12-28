import { describe, expect, it } from 'vitest';
import paletas from '../src/data/paletas.json';
import { contraste, montarPaleta } from '../src/lib/cores';
import { escolherDoDia, hojeEmSaoPaulo, proximaEstreia } from '../src/lib/dia';
import { desenhadas as ideias, ESTADOS, noMural, parecidas, recentes, TAMANHOS, temDesenho, totalDaLista } from '../src/lib/ideias';
import { paginasVisiveis, totalDePaginas } from '../src/lib/paginacao';
import arquivoDasParecidas from '../lista/parecidas.json';

const calculo: Record<string, string[]> = arquivoDasParecidas.parecidas;

describe('dados', () => {
  it('não repete endereço e mostra todas, com as desenhadas primeiro', () => {
    expect(new Set(recentes.map((i) => i.id)).size).toBe(recentes.length);
    expect(noMural).toHaveLength(recentes.length);
    expect(noMural.slice(0, ideias.length).every(temDesenho)).toBe(true);
  });
  it.each(ideias)('$id tem status coerente', (i) => {
    if (i.status === 'arquivada') expect(i.motivo?.pt && i.motivo.en).toBeTruthy();
    // O tamanho é escolhido depois: o desenho aprovado pelo robô chega sem ele.
    if (i.tamanho !== undefined) expect(TAMANHOS).toContain(i.tamanho);
    expect(ESTADOS).toContain(i.status);
    // Quem saiu do papel mostra onde está e quem fez. As duas coisas só fazem sentido juntas.
    if (i.status === 'feita') expect(i.projeto && i.feitoPor?.nome).toBeTruthy(); else expect(i.feitoPor).toBeUndefined();
    if (i.status === 'existe') expect(i.projeto).toBeTruthy();
    if (i.projeto) expect(i.projeto).toMatch(/^https:\/\//);
    if (i.estreia !== undefined) expect(i.estreia).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(i.paleta.combinacao === null).toBe(i.status === 'arquivada');
  });
  it('credita o Teles quando a lista não diz de quem é', () => expect(ideias.find((i) => i.id === 'meow')!.autor.nome).toBe('Teles'));
  it('não conta as arquivadas no total', () => expect(totalDaLista).toBe(recentes.filter((i) => i.status !== 'arquivada').length));
  it('não sugere a própria ideia nem arquivadas', () => {
    for (const i of recentes) expect(parecidas(i).some((p) => p.id === i.id || p.status === 'arquivada')).toBe(false);
  });
  it('sugere primeiro as que o cálculo achou, na ordem dele', () => {
    const ativas = new Set(recentes.filter((i) => i.status !== 'arquivada').map((i) => i.id));
    for (const i of recentes) {
      const calculadas = (Object.hasOwn(calculo, i.id) ? calculo[i.id] : []).filter((slug) => slug !== i.id && ativas.has(slug)).slice(0, 3);
      expect(parecidas(i).slice(0, calculadas.length).map((p) => p.id)).toEqual(calculadas);
    }
  });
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
    const dias = [24, 25, 26, 27, 28].map((d) => escolherDoDia(['a', 'b', 'c'].map((id) => ({ id } as { id: string; estreia?: string })), Date.UTC(2026, 11, d)).id);
    expect(dias).toEqual(['c', 'a', 'b', 'c', 'a']);
  });
  it('a estreia passa na frente, e a fila continua de onde parou', () => {
    const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'nova', estreia: '2026-12-26' }];
    expect([25, 26, 27, 28].map((d) => escolherDoDia(lista, Date.UTC(2026, 11, d)).id)).toEqual(['a', 'nova', 'b', 'c']);
  });
  it('a estreia é no primeiro dia livre depois de hoje', () => {
    const hoje = Date.UTC(2026, 11, 30);
    expect(proximaEstreia([], hoje)).toBe('2026-12-31');
    expect(proximaEstreia([{ estreia: '2026-12-31' }, { estreia: '2027-01-01' }, {}], hoje)).toBe('2027-01-02');
  });
});

describe('paginação', () => {
  it.each([
    [1, 1, [1]], [1, 2, [1, 2]], [1, 30, [1, 2, null, 30]], [3, 30, [1, 2, 3, 4, null, 30]],
    [4, 30, [1, 2, 3, 4, 5, null, 30]], [15, 30, [1, null, 14, 15, 16, null, 30]], [30, 30, [1, null, 29, 30]],
  ])('página %i de %i', (atual, total, esperado) => expect(paginasVisiveis(atual, total)).toEqual(esperado));
  it('sempre tem ao menos uma página', () => expect([0, 9, 10, 263].map(totalDePaginas)).toEqual([1, 1, 2, 30]));
});
