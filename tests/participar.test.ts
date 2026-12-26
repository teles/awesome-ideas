import { describe, expect, it } from 'vitest';
import { comLinks } from '../src/lib/participar';

describe('texto dos comentários', () => {
  it('separa os links sem levar a pontuação', () => {
    expect(comLinks('Veja https://a.dev/x?y=1. E (http://b.com)!')).toEqual([
      { texto: 'Veja ' }, { texto: 'https://a.dev/x?y=1', link: 'https://a.dev/x?y=1' }, { texto: '. E (' }, { texto: 'http://b.com', link: 'http://b.com' }, { texto: ')!' },
    ]);
  });
  it.each(['javascript:alert(1)', '<img src=x onerror=alert(1)>', 'oi'])('não cria link em %s', (t) => expect(comLinks(t)).toEqual([{ texto: t }]));
});
