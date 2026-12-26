import { describe, expect, it } from 'vitest';
import { combina, ordenar, ORDENS, palavras, trechos } from '../src/lib/busca';

const acha = (texto: string, busca: string) => combina(palavras(texto), palavras(busca));

describe('busca', () => {
  it.each([['Detector de nível de água', 'agua'], ['Detector de nível de água', 'NÍVEL detec'], ['Fotos de gatinhos', 'gat'], ['Fotos de gatinhos', 'gato'], ['Lista de filmes', 'filme'], ['Um jogo', 'jogos'], ['Busca no e-mail', 'e-mail'], ['Qualquer texto', '']])('%s aparece com "%s"', (t, b) => expect(acha(t, b)).toBe(true));
  it.each([['Bot no WhatsApp', 'app'], ['Uma família', 'ia'], ['Mapa da casa', 'casal'], ['Um casal', 'casa e'], ['Fotos de gatinhos', 'gatinhos azuis']])('%s não aparece com "%s"', (t, b) => expect(acha(t, b)).toBe(false));
  it('destaca a palavra inteira, com acento, sem mudar o texto', () => {
    const t = 'Água do filtro, água!';
    const p = trechos(t, palavras('agu'));
    expect(p.filter((x) => x.achou).map((x) => x.texto)).toEqual(['Água', 'água']);
    expect(p.map((x) => x.texto).join('')).toBe(t);
    expect(trechos(t, [])).toEqual([{ texto: t, achou: false }]);
  });
});

describe('ordem', () => {
  const lista = [{ id: 'c', nome: 'Zebra', tamanho: 3 }, { id: 'b', nome: 'Água', tamanho: 1 }, { id: 'a', nome: 'Bola' }];
  const ids = (ordem: string, opcoes = {}) => ordenar(lista, ordem, opcoes).map((i) => i.id).join('');
  it('segue cada critério', () => {
    expect(ids('recentes')).toBe('cba');
    expect(ids('antigas')).toBe('abc');
    expect(ids('curtidas', { totais: { a: 2, b: 5 } })).toBe('bac');
    expect(ids('menores')).toBe('bca');
    expect(ids('nome')).toBe('bac');
  });
  it('embaralha sempre igual com a mesma semente', () => {
    const muitas = Array.from({ length: 50 }, (_, i) => ({ id: `i${i}`, nome: '' }));
    const ver = (semente: number) => ordenar(muitas, 'acaso', { semente }).map((i) => i.id).join();
    expect(ver(7)).toBe(ver(7));
    expect(ver(7)).not.toBe(ver(8));
    expect(ver(7).split(',').sort()).toEqual(muitas.map((i) => i.id).sort());
  });
  it('não perde nenhuma ideia nem mexe na lista original', () => {
    for (const o of ORDENS) expect(ordenar(lista, o)).toHaveLength(3);
    expect(lista[0].id).toBe('c');
  });
});
