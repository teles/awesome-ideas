import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atualizada, paraALista } from '../ferramentas/github/aprovacao';
import { conferirMudanca } from '../ferramentas/lista/trava';
import { ARQUIVOS, AVISO, conferir, montarReadme } from '../ferramentas/lista/montar';
import { escreverConversa, lerConversa } from '../src/lib/conversa';
import { lista, type ItemDaLista } from '../src/lib/lista';

const miau: ItemDaLista = { slug: 'meow', discussao: 32, tipo: 'bookmarklet', pt: { nome: 'Miau', texto: 'gatos' }, en: { nome: 'Meow', texto: 'cats' } };
const nova: ItemDaLista = { slug: 'new', tipo: 'app', pt: { nome: 'Nova', texto: 'algo' }, en: { nome: 'New', texto: 'thing' } };

describe('lista', () => {
  it('tem dados completos e sem repetição', () => expect(() => conferir(lista)).not.toThrow());
  it.each(Object.entries(ARQUIVOS))('o README em %s está igual ao que a lista monta', (idioma, arquivo) => {
    const atual = readFileSync(`lista/${arquivo}`, 'utf8');
    expect(montarReadme(atual, lista, idioma as 'pt' | 'en')).toBe(atual);
  });
  it('monta uma linha por ideia e não mexe na abertura', () => {
    const topo = `# Título\n\nIntro\n\n${AVISO}`;
    expect(montarReadme(`${topo}\n\n- velha\n`, [nova, miau], 'pt', 'a/b')).toBe(`${topo}\n\n- Nova - algo\n- [#32](https://github.com/a/b/discussions/32) - Miau - gatos\n`);
    expect(() => montarReadme('# sem aviso', [miau], 'pt')).toThrow();
  });
  it.each([
    ['endereço repetido', [miau, { ...nova, slug: 'meow' }]], ['conversa repetida', [miau, { ...nova, discussao: 32 }]],
    ['endereço que o JavaScript já usa', [{ ...nova, slug: 'constructor' }]], ['texto faltando', [{ ...nova, en: { nome: 'New', texto: ' ' } }]], ['quebra de linha', [{ ...nova, pt: { nome: 'Nova', texto: 'a\nb' } }]], ['tipo desconhecido', [{ ...nova, tipo: 'outro' }]], ['slug com acento', [{ ...nova, slug: 'nó' }]],
  ])('recusa %s', (_, ideias) => expect(() => conferir(ideias)).toThrow());
});

describe('aprovar uma conversa', () => {
  const conversa = (body: string, login = 'ana', title = 'Miau') => ({ number: 400, title, body, author: { login } });
  const completa = escreverConversa({ pt: miau.pt, en: miau.en, tipo: 'bookmarklet', autor: { nome: 'Ana', link: 'https://ana.dev' }, aceite: true });
  it('lê de volta o que escreveu, em todas as ideias da lista', () => {
    for (const i of lista) expect(lerConversa(i.pt.nome, escreverConversa({ pt: i.pt, en: i.en, tipo: i.tipo, autor: i.autor, aceite: true }))).toMatchObject({ pt: i.pt, en: i.en, tipo: i.tipo, autor: i.autor, aceite: true });
  });
  it('vira um item da lista, com o crédito', () => {
    expect(paraALista(conversa(completa), [], 'teles')).toEqual({ slug: 'meow', discussao: 400, tipo: 'bookmarklet', pt: miau.pt, en: miau.en, autor: { nome: 'Ana', link: 'https://ana.dev' } });
    expect(paraALista(conversa(completa), [miau], 'teles').slug).toBe('meow-400');
    expect(paraALista(conversa(completa.replaceAll('Meow', 'Constructor')), [], 'teles').slug).toBe('constructor-400');
  });
  it('entende o formulário do GitHub, com um idioma só e sem crédito', () => {
    const doGithub = '### Português\n\ngatos na\ntela\n\n### English\n\n_No response_\n\n### Tipo / Type\n\nJogo / Game\n\n### Crédito / Credit\n\n_No response_\n\n### Licença / License\n\n- [X] ok';
    const texto = { nome: 'Miau', texto: 'gatos na tela' };
    expect(paraALista(conversa(doGithub), [], 'teles')).toEqual({ slug: 'miau', discussao: 400, tipo: 'jogo', pt: texto, en: texto, autor: { nome: 'ana', link: 'https://github.com/ana' } });
    expect(paraALista(conversa(doGithub, 'teles'), [], 'teles')).not.toHaveProperty('autor');
  });
  it('lê um crédito enorme sem demorar', () => {
    const antes = performance.now();
    const { autor } = lerConversa('Miau', completa.replace('[Ana](https://ana.dev)', `Ana${' -'.repeat(200_000)}x`));
    expect(performance.now() - antes).toBeLessThan(500);
    expect(autor!.nome.length).toBeLessThanOrEqual(400);
  });
  it.each([['sem texto', 'oi'], ['sem licença', completa.replace('[x]', '[ ]')], ['texto enorme', completa.replace('gatos', 'a'.repeat(501))]])('recusa %s', (_, corpo) => expect(() => paraALista(conversa(corpo), [], 'teles')).toThrow());
});

it('acha a lista mesmo quando o aviso tem o endereço antigo do site', () => {
  const antigo = AVISO.replace('awesome-ideas.dev', 'awesome-ideas.pages.dev');
  expect(antigo).not.toBe(AVISO);
  expect(montarReadme(`# Título\n\n${antigo}\n\n- velha\n`, [], 'pt', 'a/b')).toBe(`# Título\n\n${AVISO}\n\n\n`);
});

describe('atualizar uma ideia da lista', () => {
  const conversa = (body: string) => ({ number: 32, title: 'Miau', body, author: { login: 'ana' } });
  it('relê todas sem mudar nada quando a conversa não mudou', () => {
    for (const i of lista) expect(atualizada({ number: i.discussao!, title: i.pt.nome, body: escreverConversa(i), author: { login: 'teles' } }, i, 'teles')).toEqual(i);
  });
  it('troca nome, texto, tipo e crédito, mas não o endereço', () => {
    const nova = { pt: { nome: 'Miau 2', texto: 'gatões' }, en: { nome: 'Purr', texto: 'big cats' }, tipo: 'jogo', autor: { nome: 'Ana' } };
    expect(atualizada(conversa(escreverConversa(nova)), miau, 'teles')).toEqual({ slug: miau.slug, discussao: 32, ...nova });
  });
  it('recusa uma conversa sem o texto', () => expect(() => atualizada(conversa('apaguei tudo'), miau, 'teles')).toThrow('não achei o texto'));
});

describe('trava da lista', () => {
  const mudanca = (name: string, message = 'x') => ({ sha: 'a', html_url: 'https://github.com/a', commit: { message, author: { name } } });
  it.each([[undefined, true], [mudanca('github-actions[bot]'), true], [mudanca('Ana', 'Tira uma ideia [manual]'), true], [mudanca('Ana'), false]])('%j', (m, passa) => expect(conferirMudanca(m) === null).toBe(passa));
});
