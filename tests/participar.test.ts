import { describe, expect, it } from 'vitest';
import { comLinks, comPessoas, nomeEmCurso, quemEstaNaConversa, type Comentario } from '../src/lib/participar';

describe('texto dos comentários', () => {
  it('separa os links sem levar a pontuação', () => {
    expect(comLinks('Veja https://a.dev/x?y=1. E (http://b.com)!')).toEqual([
      { texto: 'Veja ' }, { texto: 'https://a.dev/x?y=1', link: 'https://a.dev/x?y=1' }, { texto: '. E (' }, { texto: 'http://b.com', link: 'http://b.com' }, { texto: ')!' },
    ]);
  });
  it.each(['javascript:alert(1)', '<img src=x onerror=alert(1)>', 'oi'])('não cria link em %s', (t) => expect(comLinks(t)).toEqual([{ texto: t }]));
});

describe('pessoas nos comentários', () => {
  const nota = (login: string | null, replies: Comentario[] = []): Comentario => ({ id: '1', author: login ? { login, avatar: `${login}.png` } : null, createdAt: '', text: '', url: '', replies });

  it('leva ao perfil de quem está na conversa', () => {
    expect(comPessoas('Oi @Ana-dev, veja https://a.dev/@ana-dev com @teles.', ['ana-dev', 'teles'])).toEqual([
      { texto: 'Oi ' }, { texto: '@Ana-dev', link: 'https://github.com/ana-dev' }, { texto: ', veja ' }, { texto: 'https://a.dev/@ana-dev', link: 'https://a.dev/@ana-dev' },
      { texto: ' com ' }, { texto: '@teles', link: 'https://github.com/teles' }, { texto: '.' },
    ]);
  });
  it.each(['use @media print', 'npm i @ana/pacote', 'ana@ana.dev', '@ana-outra', '@@ana', '@ana_b'])('deixa como texto: %s', (t) => expect(comPessoas(t, ['ana'])).toEqual([{ texto: t }]));

  it.each([['@', 0, ''], ['oi @te', 3, 'te'], ['(@ana-', 1, 'ana-']])('acha o nome em curso em "%s"', (t, inicio, letras) => expect(nomeEmCurso(t, t.length)).toEqual({ inicio, letras }));
  it.each(['oi', 'a@b', '@ana ', 'x/@te'])('não acha nome em curso em "%s"', (t) => expect(nomeEmCurso(t, t.length)).toBeNull());
  it('não sugere no meio de um nome', () => expect(nomeEmCurso('@teles', 3)).toBeNull());

  it('junta quem teve a ideia e quem comentou, sem repetir', () => {
    const conversa = { author: 'teles', comments: [nota('ana', [nota('Teles'), nota('bia')]), nota(null), nota('ANA')] };
    expect(quemEstaNaConversa(conversa).map((p) => p.login)).toEqual(['Teles', 'ana', 'bia']);
    expect(quemEstaNaConversa(conversa, 'teles').map((p) => p.login)).toEqual(['ana', 'bia']);
    expect(quemEstaNaConversa({ author: 'teles', comments: [] })).toEqual([{ login: 'teles' }]);
  });
});
