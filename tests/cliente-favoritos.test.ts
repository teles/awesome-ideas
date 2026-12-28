import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let guardado: Map<string, string>;
let pedidos: string[];
let conta: Set<string>;
let dentro: boolean;
let cair: number | null;
const textos = { erro: 'erro', publica: 'publica' };
/** O aviso da página, com o botão de fechar que os erros ganham. */
const recado = { toggleAttribute() {}, textContent: '', dataset: { fechar: 'Fechar' }, botoes: [] as { clicar?: () => void }[], append(...partes: unknown[]) { this.botoes.push(...partes.filter((p) => typeof p === 'object') as { clicar?: () => void }[]); } };
const pagina = async () => { vi.resetModules(); return import('../src/lib/cliente-favoritos'); };
const daqui = () => JSON.parse(guardado.get('favoritos') ?? '[]');

beforeEach(() => {
  [guardado, pedidos, conta, dentro, cair] = [new Map(), [], new Set(), false, null];
  [recado.textContent, recado.botoes] = ['', []];
  const caixa = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) };
  for (const [nome, v] of Object.entries({ localStorage: caixa, sessionStorage: caixa, location: { href: '', pathname: '/ideas/', search: '' }, dispatchEvent: () => true, document: { querySelector: () => recado, createElement: () => { const botao: { clicar?: () => void; addEventListener(_: string, clicar: () => void): void } = { addEventListener(_, clicar) { botao.clicar = clicar; } }; return botao; } } })) vi.stubGlobal(nome, v);
  vi.stubGlobal('fetch', async (url: string, { method, body }: { method: string; body?: string }) => {
    if (url === '/api/me') return Response.json(dentro ? { login: 'ana', avatar: '' } : null);
    if (url === '/api/likes') return Response.json({ totals: {}, mine: [], favorites: [...conta] });
    if (url === '/api/logout') return Response.json(null);
    pedidos.push(`${method} ${url} ${body}`);
    if (cair) return new Response('{}', { status: cair });
    const id = url.split('/').pop()!;
    if (id === 'apagada') return new Response('{}', { status: 404 });
    conta[JSON.parse(body!).active ? 'add' : 'delete'](id);
    return Response.json({ favorite: true });
  });
});
afterEach(() => vi.unstubAllGlobals());

it('sem login, fica só no navegador', async () => {
  const f = await pagina();
  await f.alternarFavorito('meow', textos);
  expect([f.favoritos(), daqui(), pedidos]).toEqual([['meow'], ['meow'], []]);
  await f.alternarFavorito('meow', textos);
  expect([f.favoritos(), daqui()]).toEqual([[], []]);
});
it('com login, vai para a conta e avisa uma vez que é público', async () => {
  dentro = true;
  const f = await pagina();
  await f.alternarFavorito('meow', textos);
  expect([[...conta], daqui(), recado.textContent]).toEqual([['meow'], [], 'publica']);
  recado.textContent = '';
  await f.alternarFavorito('cat', textos);
  expect(recado.textContent).toBe('');
  expect((await pagina()).favoritos()).toEqual(['meow', 'cat']);
});
it('cliques seguidos chegam na ordem', async () => {
  dentro = true;
  const f = await pagina();
  await Promise.all([f.alternarFavorito('meow', textos), f.alternarFavorito('meow', textos), f.alternarFavorito('meow', textos)]);
  expect([[...conta], f.favoritos()]).toEqual([['meow'], ['meow']]);
});
it('se a conta falhar, volta como estava', async () => {
  [dentro, cair] = [true, 502];
  const f = await pagina();
  await f.alternarFavorito('meow', textos);
  expect([f.favoritos(), recado.textContent]).toEqual([[], 'erro']);
  // O erro não some sozinho: fica até a pessoa fechar.
  await new Promise((ok) => setTimeout(ok, 20));
  expect(recado.textContent).toBe('erro');
  recado.botoes[0].clicar!();
  expect(recado.textContent).toBe('');
});
it('quando o login vence, as da conta continuam aparecendo; ao sair, somem', async () => {
  dentro = true;
  conta.add('meow');
  await (await pagina()).buscarDaConta(textos);
  dentro = false;
  const f = await pagina();
  expect(f.favoritos()).toEqual(['meow']);
  await f.alternarFavorito('meow', textos); // tirar da conta pede login
  expect([location.href.startsWith('/api/login'), conta.has('meow')]).toEqual([true, true]);
  dentro = true;
  const volta = await pagina();
  await volta.buscarDaConta(textos);
  await vi.waitFor(() => expect(conta.has('meow')).toBe(false));
  await (await import('../src/lib/cliente-api')).sair();
  expect((await pagina()).favoritos()).toEqual([]);
});
it('só leva as do navegador para a conta quando a pessoa aceita', async () => {
  guardado.set('favoritos', '["meow","apagada","cat"]');
  dentro = true;
  const f = await pagina();
  await f.buscarDaConta(textos);
  expect([pedidos, f.paraSalvar()]).toEqual([[], ['meow', 'apagada', 'cat']]);
  f.deixarParaDepois();
  expect([f.paraSalvar(), f.favoritos()]).toEqual([[], ['meow', 'apagada', 'cat']]);
  await f.salvarNaConta();
  expect([[...conta], daqui(), f.favoritos()]).toEqual([['meow', 'cat'], [], ['meow', 'cat']]);
});
