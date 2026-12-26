import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../api/index';
import { mocksDeVotos } from '../src/mocks/votos';
import { criarAmbiente, ORIGEM } from './banco';

const API = 'https://api.test';
const servidor = setupServer();

function memoria() {
  const dados = new Map<string, string>();
  return { getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v) };
}
/** Encaminha as chamadas para o código real da API, sem rede. */
function apiReal() {
  const env = criarAmbiente();
  return [http.all(`${API}/*`, ({ request }) => {
    const pedido = new Request(request);
    pedido.headers.set('Origin', ORIGEM);
    return api.fetch(pedido, env);
  })];
}
async function abrirSite() {
  vi.resetModules();
  return import('../src/lib/cliente-votos');
}

beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => { vi.stubEnv('PUBLIC_API_URL', API); vi.stubGlobal('localStorage', memoria()); });
afterEach(() => { servidor.resetHandlers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
afterAll(() => servidor.close());

// O mock precisa se comportar como a API, senão os testes no navegador enganam.
describe.each([
  ['mock', () => mocksDeVotos(API, { situacao: 'vazio' })],
  ['API real', apiReal],
])('votar pelo site, com %s', (_, criar) => {
  beforeEach(() => servidor.use(...criar()));

  it('vota, não conta em dobro e desfaz', async () => {
    const site = await abrirSite();
    expect(await site.buscarVotos()).toEqual({});
    expect(await site.votar('miau', 'usaria', true)).toEqual({ usaria: 1, faria: 0 });
    expect(await site.votar('miau', 'usaria', true)).toEqual({ usaria: 1, faria: 0 });
    expect(site.votei('miau', 'usaria')).toBe(true);
    expect(await site.buscarVotos()).toEqual({ miau: { usaria: 1, faria: 0 } });
    expect(await site.votar('miau', 'usaria', false)).toEqual({ usaria: 0, faria: 0 });
    expect(site.votei('miau', 'usaria')).toBe(false);
  });
  it.each([['nao-existe', 'usaria', 404], ['vuejs-styleguide', 'usaria', 409], ['pairmodoro', 'faria', 409]] as const)(
    '%s/%s falha com %i e não fica marcado', async (id, tipo, status) => {
      const site = await abrirSite();
      await expect(site.votar(id, tipo, true)).rejects.toThrow(String(status));
      expect(site.votei(id, tipo)).toBe(false);
    });
});

describe('quando a API falha', () => {
  it('o voto não fica marcado', async () => {
    servidor.use(...mocksDeVotos(API, { situacao: 'erro' }));
    const site = await abrirSite();
    await expect(site.votar('miau', 'usaria', true)).rejects.toThrow('500');
    expect(site.votei('miau', 'usaria')).toBe(false);
  });
  it('fora do ar, a contagem rejeita', async () => {
    servidor.use(http.get(`${API}/votos`, () => HttpResponse.error()));
    await expect((await abrirSite()).buscarVotos()).rejects.toThrow();
  });
});
