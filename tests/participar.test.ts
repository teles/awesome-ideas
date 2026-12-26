import { describe, expect, it } from 'vitest';
import { comLinks, temRanking } from '../src/lib/participar';

describe('texto dos comentários', () => {
  it('separa os links sem levar a pontuação', () => {
    expect(comLinks('Veja https://a.dev/x?y=1. E (http://b.com)!')).toEqual([
      { texto: 'Veja ' }, { texto: 'https://a.dev/x?y=1', link: 'https://a.dev/x?y=1' }, { texto: '. E (' }, { texto: 'http://b.com', link: 'http://b.com' }, { texto: ')!' },
    ]);
  });
  it.each(['javascript:alert(1)', '<img src=x onerror=alert(1)>', 'oi'])('não cria link em %s', (t) => expect(comLinks(t)).toEqual([{ texto: t }]));
});

it('só ordena por curtidas quando há votos suficientes', () => {
  const com = (n: number, votos: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`i${i}`, votos]));
  expect(temRanking(com(9, 50))).toBe(false);
  expect(temRanking(com(12, 2))).toBe(false);
  expect(temRanking(com(10, 3))).toBe(true);
});
