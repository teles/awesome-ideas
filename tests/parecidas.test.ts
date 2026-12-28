import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { atualizar, calcular, guardarVetores, pelaCloudflare, comMemoria, tempos } from '../ferramentas/lista/parecidas';
import { montarAviso } from '../ferramentas/github/avisar-parecidas';
import { vetorFalso } from '../ferramentas/github/ia-simulada';
import { escreverConversa } from '../src/lib/conversa';
import { acharParecidas, codificar, criarBase, decodificar, prepararTexto } from '../src/lib/semelhanca';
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
    const aviso = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await atualizar(async () => { throw new Error('fora do ar'); }, pasta)).toBe('falhou');
    expect(ler()).toBe(antes);
    aviso.mockRestore();
  });
});

describe('ideia repetida', () => {
  const vetorizar = async (t: string[]) => t.map(vetorFalso);
  it('acha pelo vetor, na ordem, mesmo depois de ir para o arquivo e voltar', () => {
    const base = decodificar(codificar(criarBase(['a', 'b', 'c'], [[[1, 0], [0, 1], [-1, 0]], [[0.9, 0.1], [0.97, 0.24], [-1, 0]]])).buffer as ArrayBuffer);
    expect(acharParecidas([[1, 0]], base)).toEqual(['a', 'b']);
    expect(acharParecidas([[1, 0]], base, { corte: 0.98 })).toEqual(['a']);
    expect(acharParecidas([[1, 0]], criarBase(['a', 'longe'], [[[1, 0], [0.7, 0.7]]]))).toEqual(['a']);
    expect(() => acharParecidas([[1, 0, 0]], base)).toThrow();
  });
  it('não derruba a publicação quando a IA falha', async () => {
    const aviso = vi.spyOn(console, 'log').mockImplementation(() => {});
    await guardarVetores(async () => { throw new Error('fora do ar'); }, 'lista', join(tmpdir(), 'nao-deve-existir.bin'));
    // O GitHub mostra o que começa assim como um alerta na página da publicação.
    expect(aviso).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^::warning::.+fora do ar/));
    aviso.mockRestore();
  });
  it('comenta na conversa só quando há parecidas', async () => {
    const corpo = (nome: string, texto: string) => escreverConversa({ pt: { nome, texto }, tipo: 'app', aceite: true });
    expect(await montarAviso('Gatos', corpo('Miau', 'Bookmarklet que troca imagens do site por fotos de gatinhos'), lista, vetorizar)).toContain('[Miau](https://awesome-ideas.dev/pt-br/ideas/meow/) / [Meow]');
    expect(await montarAviso('Xyz', corpo('Zzzz', 'wwww kkkk'), lista, vetorizar)).toBeNull();
    expect(await montarAviso('Xyz', 'sem o formato', lista, vetorizar)).toBeNull();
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
  it('tenta mais uma vez quando a Cloudflare está ocupada', async () => {
    tempos.espera = 0;
    let vezes = 0;
    servidor.use(http.post(url, () => (++vezes === 1 ? new HttpResponse(null, { status: 429 }) : HttpResponse.json({ result: { data: [[7]] } }))));
    expect(await pelaCloudflare('conta', 'x')(['a'])).toEqual([[7]]);
    servidor.use(http.post(url, () => new HttpResponse(null, { status: 503 })));
    await expect(pelaCloudflare('conta', 'x')(['a'])).rejects.toThrow('503');
  });
  it('não pergunta duas vezes pelo mesmo texto na mesma execução', async () => {
    const pedidos: string[][] = [];
    const vetorizar = comMemoria(async (textos) => { pedidos.push(textos); return textos.map((t) => [t.length]); });
    expect(await vetorizar(['a', 'bb', 'a'])).toEqual([[1], [2], [1]]);
    expect(await vetorizar(['bb', 'ccc'])).toEqual([[2], [3]]);
    expect(pedidos).toEqual([['a', 'bb'], ['ccc']]);
    await expect(comMemoria(async () => [])(['x'])).rejects.toThrow('0 vetores');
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
  for (const outras of Object.values<string[]>(parecidas)) expect(new Set(outras).size).toBe(outras.length);
});
