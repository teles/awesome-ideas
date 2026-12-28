import { describe, expect, it } from 'vitest';
import { escreverIdeias } from '../ferramentas/desenhar/registros';
import { paraOSite } from '../ferramentas/github/desenhos';
import paletas from '../src/data/paletas.json';
import { montarPaleta } from '../src/lib/cores';
import { escreverConversa } from '../src/lib/conversa';
import { lerFormas, type Forma } from '../src/lib/formas';
import { tracar } from '../src/lib/traco';
import { conferirFormas } from '../src/lib/desenho';

const d = tracar(Array.from({ length: 40 }, (_, i): [number, number] => [20 + i * 3, 80 + 30 * Math.sin(i / 5)]))!;
const formas: Forma[] = [{ tipo: 'traco', d }, { tipo: 'ponto', cx: 50, cy: 50, r: 4 }];
const conversa = (f: Forma[] = formas, extra = {}, login = 'ana') => ({
  number: 400, title: 'Gato', author: { login },
  body: escreverConversa({ pt: { nome: 'Gato', texto: 'mia' }, aceite: true, feito: { dados: JSON.stringify({ combinacao: 286, formas: f }), aceite: true }, ...extra }),
});
describe('aprovar um desenho', () => {
  it('aceita o que a caneta do site escreve', () => expect(conferirFormas(formas)).toEqual(formas));
  it('aceita retas e partes soltas, mas nada além de números', () => {
    for (const d of ['M1 1L5 5', 'M1 1L5 5Z', 'M1 1L5 5M9 9C1 1 2 2 3 3L4 4Z']) expect(conferirFormas([{ tipo: 'traco', d }])).toEqual([{ tipo: 'traco', d }]);
    for (const d of ['M1 1', 'M1 1Z', 'M1 1L5', 'L5 5', 'M1 1L5 5"/><script>', 'M1 1H5', 'M1 1A5 5 0 0 1 9 9', 'M1 1L5 5 ', 'M1 1L1e9 5']) expect(() => conferirFormas([{ tipo: 'traco', d }]), d).toThrow('traço inválido');
  });
  it.each(['M10 10C500 10 20 20 30 30', 'M10 10C10 -30 20 20 30 30', 'M-21 10C10 10 20 20 30 30', 'M10 10C10 10 20 20 30 181'])('recusa um traço que sai do quadro: %s', (d) => {
    expect(() => conferirFormas([{ tipo: 'traco', d }])).toThrow('sai do quadro');
  });
  it('aceita uma curva que passa pouco da borda', () => expect(() => conferirFormas([{ tipo: 'mancha', d: 'M0 0C-12.5 -8 210 170 200 160Z' }])).not.toThrow());
  it('vira o SVG e o registro, com o crédito de quem desenhou', () => {
    const { registro, svg } = paraOSite(conversa(), 'cat', 'teles', paletas);
    expect(lerFormas(svg)).toEqual(formas);
    expect(registro).toEqual({ slug: 'cat', status: 'aberta', desenhista: { nome: 'ana', link: 'https://github.com/ana' }, wada: { combinacao: 286, fundo: 'Orange Yellow', traco: 'Violet Blue', detalhe: 'Burnt Sienna' } });
    expect(() => montarPaleta(registro.wada)).not.toThrow();
    expect(paraOSite(conversa(formas, { autor: { nome: 'Ana Silva' } }), 'cat', 'teles', paletas).registro.desenhista).toEqual({ nome: 'Ana Silva' });
  });
  it('guarda a quarta cor só quando foi usada, e grava um JSON válido sem crédito', () => {
    const { registro } = paraOSite(conversa([{ tipo: 'traco', d, cor: 3 }], {}, 'teles'), 'cat', 'teles', paletas);
    expect(registro.wada.detalhe2).toBe('Peacock Blue');
    expect(registro).not.toHaveProperty('desenhista');
    expect(JSON.parse(escreverIdeias([registro]))).toEqual([registro]);
  });
  it.each([['sem desenho', { feito: undefined }], ['sem licença', { feito: { dados: '{}', aceite: false } }], ['com dados estragados', { feito: { dados: '{', aceite: true } }]])('recusa %s', (_, extra) => expect(() => paraOSite(conversa(formas, extra), 'cat', 'teles', paletas)).toThrow());
});
it('todas as combinações do formulário têm três cores para desenhar', () => {
  for (const p of paletas) expect(new Set(Object.values(montarPaleta(p)).flatMap((c) => (c && typeof c === 'object' ? [c.hex] : []))).size).toBe(4);
});
