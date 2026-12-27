import { afterEach, expect, it, vi } from 'vitest';
import { podeEntrar, type Conversa } from '../ferramentas/github/pedir';
import { buscarEstrelas } from '../src/lib/estrelas';

afterEach(() => vi.unstubAllGlobals());
const responder = (corpo: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(corpo, { status })));
it('conta as estrelas e segue sem o número se o GitHub falhar', async () => {
  expect(await buscarEstrelas('')).toBeNull();
  responder({ stargazers_count: 444 });
  expect(await buscarEstrelas('https://api.github.com/x')).toBe(444);
  responder({ message: 'limite' }, 403);
  expect(await buscarEstrelas('https://api.github.com/x')).toBeNull();
  vi.stubGlobal('fetch', async () => { throw new Error('sem rede'); });
  expect(await buscarEstrelas('https://api.github.com/x')).toBeNull();
});
it('uma conversa fechada não entra na lista, mesmo aprovada', () => {
  const conversa = (closed: boolean, name: string) => ({ closed, labels: { nodes: [{ id: '1', name }] } }) as Conversa;
  expect([conversa(false, 'approved'), conversa(true, 'approved'), conversa(false, 'update')].map(podeEntrar)).toEqual([true, false, false]);
});
