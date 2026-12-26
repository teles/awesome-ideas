import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { atualizar, calcular, pelaCloudflare, prepararTexto } from '../ferramentas/lista/parecidas';
import { lista } from '../src/lib/lista';

const ideia = (slug: string, texto: string) => ({ slug, tipo: 'app', pt: { nome: slug, texto }, en: { nome: slug, texto } });
const ideias = [ideia('gato', 'mia'), ideia('tigre', 'mia'), ideia('bola', 'rola')];
/** Uma IA de mentira: quem mia aponta para um lado, quem rola aponta para outro. */
const falsa = vi.fn(async (textos: string[]) => textos.map((t) => (t.includes('mia') ? [1, t.length / 100] : [0, 1])));

it('tira o tipo e os links do texto', () => {
  expect(prepararTexto('Miau', 'Bookmarklet que troca fotos')).toBe('Miau: troca fotos');
  expect(prepararTexto('X', 'Um aplicativo para [ver](https://a.dev) apparições')).toBe('X: ver apparições');
});
it('põe a mais parecida primeiro e nunca a própria', async () => {
  const { parecidas } = await calcular(ideias, falsa);
  expect(parecidas).toEqual({ gato: ['tigre', 'bola'], tigre: ['gato', 'bola'], bola: [expect.any(String), expect.any(String)] });
});

describe('arquivo', () => {
  let pasta: string;
  const ler = () => readFileSync(join(pasta, 'parecidas.json'), 'utf8');
  const guardar = (l: typeof ideias) => writeFileSync(join(pasta, 'ideias.json'), JSON.stringify(l));
  beforeEach(() => { pasta = mkdtempSync(join(tmpdir(), 'parecidas-')); guardar(ideias); falsa.mockClear(); });
  afterEach(() => rmSync(pasta, { recursive: true }));
  it('só chama a IA quando um texto muda', async () => {
    expect(await atualizar(falsa, pasta)).toBe('nova');
    falsa.mockClear();
    expect(await atualizar(falsa, pasta)).toBe('igual');
    expect(falsa).not.toHaveBeenCalled();
    guardar([...ideias, ideia('leao', 'mia alto')]);
    expect(await atualizar(falsa, pasta)).toBe('nova');
    expect(JSON.parse(ler()).parecidas.leao).toHaveLength(3);
  });
  it('mantém o último resultado se a IA falhar', async () => {
    await atualizar(falsa, pasta);
    const antes = ler();
    guardar([ideia('novo', 'mia'), ...ideias]);
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await atualizar(async () => { throw new Error('fora do ar'); }, pasta)).toBe('falhou');
    expect(ler()).toBe(antes);
    aviso.mockRestore();
  });
});

describe('Cloudflare', () => {
  const servidor = setupServer();
  beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => servidor.resetHandlers());
  afterAll(() => servidor.close());
  const url = 'https://api.cloudflare.com/client/v4/accounts/conta/ai/run/@cf/baai/bge-m3';
  it('manda em blocos e junta na ordem', async () => {
    servidor.use(http.post(url, async ({ request }) => HttpResponse.json({ result: { data: ((await request.json()) as { text: string[] }).text.map((t) => [Number(t)]) } })));
    const textos = Array.from({ length: 120 }, (_, i) => String(i));
    expect((await pelaCloudflare('conta', 'x')(textos)).flat()).toEqual(textos.map(Number));
  });
  it('avisa quando a Cloudflare recusa', async () => {
    servidor.use(http.post(url, () => new HttpResponse(null, { status: 403 })));
    await expect(pelaCloudflare('conta', 'x')(['a'])).rejects.toThrow('403');
  });
});

it('a lista tem parecidas para cada ideia', () => {
  const { parecidas } = JSON.parse(readFileSync('lista/parecidas.json', 'utf8'));
  const slugs = new Set(lista.map((i) => i.slug));
  for (const [slug, outras] of Object.entries<string[]>(parecidas)) if (slugs.has(slug)) expect(outras).not.toContain(slug);
  expect(parecidas.meow).toContain('altgram');
});
