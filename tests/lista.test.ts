import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { corpoDaConversa } from '../ferramentas/github/corpo';
import { ARQUIVOS, AVISO, conferir, montarReadme } from '../ferramentas/lista/montar';
import { lista, type ItemDaLista } from '../src/lib/lista';

const miau: ItemDaLista = { slug: 'meow', discussao: 32, pt: { nome: 'Miau', texto: 'gatos' }, en: { nome: 'Meow', texto: 'cats' } };
const nova: ItemDaLista = { slug: 'new', pt: { nome: 'Nova', texto: 'algo' }, en: { nome: 'New', texto: 'thing' } };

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
    ['texto faltando', [{ ...nova, en: { nome: 'New', texto: ' ' } }]], ['quebra de linha', [{ ...nova, pt: { nome: 'Nova', texto: 'a\nb' } }]], ['slug com acento', [{ ...nova, slug: 'nó' }]],
  ])('recusa %s', (_, ideias) => expect(() => conferir(ideias)).toThrow());
  it('a conversa leva os dois idiomas e o crédito', () => {
    const corpo = corpoDaConversa({ ...miau, autor: { nome: 'Ana', link: 'https://ana.dev' } });
    for (const t of ['gatos', '**Meow:** cats', '[Ana](https://ana.dev)']) expect(corpo).toContain(t);
    expect(corpoDaConversa(miau)).not.toContain('Idea by');
  });
});
