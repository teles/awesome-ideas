import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { montarManifesto } from '../src/lib/pwa';

it('o manifesto abre cada idioma na sua página inicial', () => {
  expect(montarManifesto('en')).toMatchObject({ id: '/', start_url: '/', scope: '/', lang: 'en' });
  expect(montarManifesto('pt')).toMatchObject({ id: '/pt-br/', start_url: '/pt-br/', scope: '/', lang: 'pt-BR' });
  expect(montarManifesto('pt').shortcuts.map((s) => s.url)).toEqual(['/pt-br/', '/pt-br/ideas/', '/pt-br/submit/']);
});

describe('sem internet', () => {
  const origem = 'https://exemplo.dev';
  let ouvintes: Record<string, (e: any) => void>;
  let cofres: Map<string, Map<string, Response>>;
  let rede: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    [ouvintes, cofres] = [{}, new Map()];
    rede = vi.fn(async (r: string | { url: string }) => new Response(`rede ${typeof r === 'string' ? r : new URL(r.url).pathname} "/_astro/a.css"`));
    const abrir = (nome: string) => {
      const c = cofres.get(nome) ?? cofres.set(nome, new Map()).get(nome)!;
      return { delete: async (k: any) => c.delete(typeof k === 'string' ? k : new URL(k.url).pathname), put: async (k: string, r: Response) => void c.set(k, r), keys: async () => [...c.keys()].map((k) => ({ url: origem + k })) };
    };
    const caches = { open: async (n: string) => abrir(n), keys: async () => [...cofres.keys()], delete: async (n: string) => cofres.delete(n), match: async (k: string) => [...cofres.values()].map((c) => c.get(k)).find(Boolean)?.clone() };
    const self = { location: { origin: origem }, addEventListener: (n: string, f: any) => { ouvintes[n] = f; }, skipWaiting() {}, clients: { claim: async () => {} } };
    new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, caches, rede);
  });
  async function pedir(caminho: string, extra = {}) {
    let resposta: Promise<Response> | undefined;
    const esperas: Promise<unknown>[] = [];
    ouvintes.fetch({ request: { url: caminho.startsWith('http') ? caminho : origem + caminho, method: 'GET', mode: 'navigate', ...extra }, respondWith: (r: Promise<Response>) => { resposta = r; }, waitUntil: (p: Promise<unknown>) => esperas.push(p) });
    const r = await resposta;
    await Promise.all(esperas);
    return r?.text();
  }
  const cair = () => rede.mockRejectedValue(new Error('sem rede'));
  const instalar = async () => { const p: Promise<unknown>[] = []; ouvintes.install({ waitUntil: (x: Promise<unknown>) => p.push(x) }); await Promise.all(p); };

  it('não toca na API, em envios nem em outros sites', async () => {
    expect(await pedir('/api/me')).toBeUndefined();
    expect(await pedir('/ideas/', { method: 'POST' })).toBeUndefined();
    expect(await pedir('https://avatars.githubusercontent.com/u/1', { mode: 'no-cors', destination: 'image' })).toBeUndefined();
  });
  it('busca a versão nova sempre que há rede', async () => {
    await pedir('/');
    rede.mockResolvedValue(new Response('nova'));
    expect(await pedir('/')).toBe('nova');
    cair();
    expect(await pedir('/?x=1')).toBe('nova');
  });
  it('sem rede, mostra o aviso no idioma da página que ainda não foi aberta', async () => {
    await instalar();
    expect([...cofres.get('arquivos-1')!.keys()]).toEqual(['/_astro/a.css']);
    cair();
    expect(await pedir('/pt-br/ideas/meow/')).toContain('/pt-br/offline/');
    expect(await pedir('/ideas/meow/')).toMatch(/^rede \/offline\//);
  });
  it('guarda até 60 páginas, sem perder o aviso, e nenhuma com erro', async () => {
    await instalar();
    for (let i = 0; i < 70; i++) await pedir(`/p${i}/`);
    const paginas = cofres.get('paginas-1')!;
    expect(paginas.size).toBe(60);
    expect(paginas.has('/offline/') && paginas.has('/p69/') && !paginas.has('/p0/')).toBe(true);
    rede.mockResolvedValue(new Response('erro', { status: 404 }));
    await pedir('/nada/');
    expect(paginas.has('/nada/')).toBe(false);
  });
});
