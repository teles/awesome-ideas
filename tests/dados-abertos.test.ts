import { describe, expect, it, vi } from 'vitest';
import { buscarCurtidas, colecao, completa, doDia, FORA_DA_CC0 } from '../src/lib/dados-abertos';
import { recentes } from '../src/lib/ideias';

const site = new URL('https://exemplo.dev');
/** Uma ideia de exemplo: o texto das ideias da lista pode mudar, e o teste não pode parar a publicação por isso. */
const miau = { ...recentes.find((i) => i.doodle && i.status === 'aberta')!, id: 'meow', tipo: 'bookmarklet' as const, tamanho: 1 as const, textos: { pt: { nome: 'Miau', descricao: 'gatos' }, en: { nome: 'Meow', descricao: 'cats' } } };

describe('dados abertos', () => {
  it('dá para percorrer todas só pelos links', () => {
    const por = new Map(recentes.map((i) => [`https://exemplo.dev/ideas/${i.id}.json`, completa(i, site)]));
    expect(colecao(site)._embedded.ideas.every((i) => por.has(i._links.self.href))).toBe(true);
    let [atual, passos] = [por.get(colecao(site)._embedded.ideas[0]._links.self.href), 0];
    while (atual) { passos++; atual = atual._links.next && por.get(atual._links.next.href); }
    expect(passos).toBe(recentes.length);
  });
  it('fala inglês nos campos e traz os dois idiomas', () => {
    expect(completa(miau, site, { em: '2026-12-26T00:00:00Z', totais: { meow: 3 } })).toMatchObject({
      slug: 'meow', name: { en: 'Meow', 'pt-BR': 'Miau' }, type: 'bookmarklet', status: 'open', size: 'weekend', likes: { total: 3 }, _links: { drawing: { href: 'https://exemplo.dev/drawings/meow.svg' } },
    });
    expect(completa(miau, site)).not.toHaveProperty('likes');
  });
  it('diz quem construiu a que saiu do papel', () => {
    const feita = { ...miau, status: 'feita' as const, projeto: 'https://exemplo.dev/app', feitoPor: { nome: 'Ana', link: 'https://github.com/ana' } };
    expect(completa(feita, site)).toMatchObject({ status: 'built', builder: { name: 'Ana', url: 'https://github.com/ana' }, _links: { project: { href: 'https://exemplo.dev/app' } } });
    expect(completa(miau, site)).not.toHaveProperty('builder');
  });
  it('não promete CC0 para os textos que ainda dependem do autor', () => {
    for (const i of recentes.filter((i) => FORA_DA_CC0.includes(i.id))) expect(completa(i, site)._links).not.toHaveProperty('license');
    expect(completa(miau, site)._links.license?.title).toBe('CC0-1.0');
  });
  it('traz a ideia do dia com a data', () => expect(doDia(site, null, Date.UTC(2026, 11, 26))).toMatchObject({ date: '2026-12-26', _links: { self: { href: 'https://exemplo.dev/today.json' } } }));
  it('lê a contagem da API do site', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ totals: { meow: 2 }, mine: [], favorites: [] }));
    expect(await buscarCurtidas('https://exemplo.dev/api/likes')).toMatchObject({ totais: { meow: 2 } });
    vi.unstubAllGlobals();
  });
  it('publica sem as curtidas quando elas não respondem', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('fora do ar'); });
    expect(await buscarCurtidas('https://exemplo.dev/api/likes')).toBeNull();
    vi.unstubAllGlobals();
  });
});
