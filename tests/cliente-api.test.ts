import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let guardado: Map<string, string>;
let pedidos: string[];
const pagina = async () => { vi.resetModules(); return import('../src/lib/cliente-api'); };

beforeEach(() => {
  [guardado, pedidos] = [new Map(), []];
  const caixa = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) };
  vi.stubGlobal('localStorage', caixa);
  vi.stubGlobal('sessionStorage', caixa);
  vi.stubGlobal('location', { href: '', pathname: '/ideas/', search: '' });
  vi.stubGlobal('fetch', async (url: string, { method }: { method: string }) => {
    pedidos.push(`${method} ${url}`);
    return Response.json(method === 'PUT' ? { total: 6, mine: true } : { totals: { meow: 5 }, mine: [], favorites: [] });
  });
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('reaproveita a contagem entre páginas por um minuto', async () => {
  await (await pagina()).votos();
  await (await pagina()).votos();
  expect(pedidos).toEqual(['GET /api/likes']);
  vi.advanceTimersByTime(60_000);
  await (await pagina()).votos();
  expect(pedidos).toHaveLength(2);
});
it('mostra a própria curtida na página seguinte', async () => {
  const primeira = await pagina();
  await primeira.votos();
  await primeira.votar('meow', true);
  expect(await (await pagina()).votos()).toMatchObject({ totals: { meow: 6 }, mine: ['meow'] });
});
it('pergunta de novo depois de entrar ou sair', async () => {
  await (await pagina()).votos();
  (await pagina()).entrar();
  await (await pagina()).votos();
  await (await pagina()).sair();
  await (await pagina()).votos();
  expect(pedidos.filter((p) => p === 'GET /api/likes')).toHaveLength(3);
});
