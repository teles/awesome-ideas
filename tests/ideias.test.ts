import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import autores from '../src/data/autores.json';
import paletas from '../src/data/paletas.json';
import { contraste, montarPaleta } from '../src/lib/cores';
import { escolherDoDia, hojeEmSaoPaulo } from '../src/lib/dia';
import { autorDe, ideias, parecidas, TAMANHOS } from '../src/lib/ideias';
import { paginasVisiveis, totalDePaginas } from '../src/lib/paginacao';
import { contarIdeias, lerReadme } from '../src/lib/readme';

describe('dados', () => {
  it('não repete número nem endereço', () => {
    for (const chave of [ideias.map((i) => i.numero), ideias.map((i) => i.textos.pt.slug), ideias.map((i) => i.textos.en.slug)])
      expect(new Set<string | number>(chave).size).toBe(ideias.length);
  });
  it.each(ideias)('$id tem status coerente', (i) => {
    if (i.status === 'arquivada') expect(i.motivo?.pt && i.motivo.en).toBeTruthy();
    if (i.discussao !== undefined) expect(Number.isInteger(i.discussao) && i.discussao > 0).toBe(true);
    expect(TAMANHOS).toContain(i.tamanho);
    expect(i.paleta.combinacao === null).toBe(i.status === 'arquivada');
  });
  it('credita quem escreveu, e o Teles no resto', () => {
    const readme = lerReadme(readFileSync('lista/README.md', 'utf8'));
    for (const [nome, autor] of Object.entries(autores)) {
      expect(readme.has(nome), `${nome} não está no README`).toBe(true);
      expect(autor.nome && autor.link.startsWith('https://')).toBe(true);
      expect(autorDe(nome)).toEqual(autor);
    }
    expect(autorDe('Miau').nome).toBe('Teles');
  });
  it('lê nome e descrição do README', () => {
    expect(lerReadme('# x\n1. Mark - Faz a - b\n1. Sem nome').get('Mark')).toBe('Faz a - b');
  });
  it('conta também as ideias sem nome', () => {
    expect(contarIdeias('# x\n1. Mark - Faz a\n1. Sem nome\n\n1.\ntexto 1. não')).toBe(2);
  });
  it('mantém as listas em português e inglês na mesma ordem', () => {
    const linhas = (arquivo: string) => readFileSync(arquivo, 'utf8').split('\n').filter((l) => /^\d+\. /.test(l));
    const [pt, en] = [linhas('lista/README.md'), linhas('lista/README-en.md')];
    expect(en.length).toBe(pt.length);
    for (const i of ideias) {
      expect(pt[i.numero - 1]).toContain(`. ${i.textos.pt.nome} -`);
      expect(en[i.numero - 1]).toContain(`. ${i.textos.en.nome} -`);
    }
  });
  it('não sugere a própria ideia nem arquivadas', () => {
    for (const i of ideias) expect(parecidas(i).some((p) => p.id === i.id || p.status === 'arquivada')).toBe(false);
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
