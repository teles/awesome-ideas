import { generateKeyPairSync, verify } from 'node:crypto';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { esquecerConversas } from '../api/conversas';
import { lerConversa } from '../src/lib/conversa';
import { esquecerUsos } from '../api/limite';
import { esquecerBase } from '../api/parecidas';
import { esquecerToken } from '../api/github';
import { responder, type Env } from '../api/index';
import { iaSimulada } from '../ferramentas/github/ia-simulada';
import { criarGithub } from '../ferramentas/github/simulado';

const SITE = 'https://awesome-ideas.pages.dev';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env: Env = {
  ...iaSimulada(),
  GITHUB_REPO: 'teles/awesome-ideas', GITHUB_CLIENT_ID: 'Iv1', GITHUB_CLIENT_SECRET: 'segredo', SESSAO_CHAVE: 'chave',
  GITHUB_PRIVATE_KEY: privateKey.export({ type: 'pkcs1', format: 'pem' }) as string,
};
const servidor = setupServer();
let github: ReturnType<typeof criarGithub>;

beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  esquecerConversas(); esquecerToken(); esquecerBase(); esquecerUsos();
  github = criarGithub({ vazio: true });
  servidor.use(...github.handlers);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { servidor.resetHandlers(); vi.restoreAllMocks(); vi.useRealTimers(); });
afterAll(() => servidor.close());

/** Um navegador mínimo: guarda os cookies e manda a origem. */
function navegador() {
  const cookies = new Map<string, string>();
  const pedir = async (caminho: string, { method = 'GET', corpo, origem = SITE }: { method?: string; corpo?: unknown; origem?: string | null } = {}) => {
    const headers = new Headers({ Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (origem && method !== 'GET') headers.set('Origin', origem);
    const r = await responder(new Request(`${SITE}/api/${caminho}`, { method, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) }), env);
    for (const c of r.headers.getSetCookie()) {
      const [, nome, valor] = c.match(/^([^=]+)=([^;]*)/)!;
      if (c.includes('Max-Age=0')) cookies.delete(nome); else cookies.set(nome, valor);
    }
    return r;
  };
  const irAoGithub = async (voltar = '/ideas/meow/') => new URL((await pedir(`login?return=${encodeURIComponent(voltar)}`)).headers.get('Location')!);
  const entrar = async (login: string, voltar?: string) => {
    const tela = await irAoGithub(voltar);
    const code = github.autorizar(login, tela.searchParams.get('code_challenge')!);
    return pedir(`callback?code=${code}&state=${tela.searchParams.get('state')}`);
  };
  return { cookies, pedir, irAoGithub, entrar };
}
const comoAna = async () => { const n = navegador(); await n.entrar('ana-teste'); return n; };

describe('login', () => {
  it('vai ao GitHub, volta para a mesma página e lembra quem é', async () => {
    const n = navegador();
    expect(await (await n.pedir('me')).json()).toBeNull();
    const tela = await n.irAoGithub();
    expect(tela.origin + tela.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(tela.searchParams.get('redirect_uri')).toBe(`${SITE}/api/callback`);
    const volta = await n.entrar('ana-teste', '/ideas/?page=2');
    expect(volta.headers.get('Location')).toBe('/ideas/?page=2');
    expect(await (await n.pedir('me')).json()).toMatchObject({ login: 'ana-teste' });
    await n.pedir('logout', { method: 'POST' });
    expect(await (await n.pedir('me')).json()).toBeNull();
  });
  it('guarda a sessão em um cookie cifrado que a página não lê', async () => {
    const n = navegador();
    const volta = await n.entrar('ana-teste');
    const sessao = volta.headers.getSetCookie().find((c) => c.startsWith('__Host-sessao='))!;
    expect(sessao).toMatch(/HttpOnly; SameSite=Lax; Max-Age=28800; Secure$/);
    expect(sessao).not.toMatch(/ghu_|ana/);
  });
  it.each(['https://outro.site/', '//outro.site/', '/\\outro.site', '/api/logout', 'javascript:alert(1)'])('não volta para %s', async (destino) => {
    expect((await navegador().entrar('ana-teste', destino)).headers.get('Location')).toBe('/');
  });
  it('recusa estado trocado, desistência e cookie adulterado', async () => {
    const n = navegador();
    const tela = await n.irAoGithub();
    await n.pedir(`callback?code=${github.autorizar('ana-teste', tela.searchParams.get('code_challenge')!)}&state=outro`);
    await n.irAoGithub();
    expect((await n.pedir('callback?error=access_denied')).headers.get('Location')).toBe('/ideas/meow/');
    n.cookies.set('__Host-sessao', 'AAAA.BBBB');
    expect(await (await n.pedir('me')).json()).toBeNull();
  });
  it('não aceita o cookie da entrada no lugar da sessão', async () => {
    const n = navegador();
    await n.irAoGithub();
    n.cookies.set('__Host-sessao', n.cookies.get('__Host-entrada')!);
    expect(await (await n.pedir('me')).json()).toBeNull();
  });
  it('vence em 8 horas', async () => {
    const n = await comoAna();
    vi.useFakeTimers({ now: Date.now() + 8 * 3_600_000 + 1000, toFake: ['Date'] });
    expect(await (await n.pedir('me')).json()).toBeNull();
  });
});

describe('joinha', () => {
  it('conta um por pessoa, aparece para todos e pode ser desfeito', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const curtir = (n: typeof ana, ativo: boolean) => n.pedir('likes/meow', { method: 'PUT', corpo: { ativo } }).then((r) => r.json());
    expect(await curtir(ana, true)).toEqual({ total: 1, meu: true });
    expect(await curtir(ana, true)).toEqual({ total: 1, meu: true });
    expect(await curtir(bia, true)).toEqual({ total: 2, meu: true });
    expect(await (await ana.pedir('likes')).json()).toEqual({ totais: { meow: 2 }, meus: ['meow'], favoritas: [] });
    expect(await (await navegador().pedir('likes')).json()).toEqual({ totais: { meow: 2 }, meus: [], favoritas: [] });
    expect(await curtir(ana, false)).toEqual({ total: 1, meu: false });
  });
  it('guarda a cópia sem login só no servidor, nunca no navegador', async () => {
    const copias = new Map<string, Response>();
    vi.stubGlobal('caches', { default: { match: async (r: Request) => copias.get(r.url)?.clone(), put: async (r: Request, v: Response) => { copias.set(r.url, v); } } });
    try {
      const visita = navegador();
      const [primeira, segunda] = [await visita.pedir('likes'), await visita.pedir('likes')];
      expect([...copias.values()].map((r) => r.headers.get('Cache-Control'))).toEqual(['public, max-age=60']);
      for (const r of [primeira, segunda]) expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect(await segunda.json()).toEqual(await primeira.json());
    } finally { vi.unstubAllGlobals(); }
  });
  it('uma conversa apagada no GitHub não derruba as outras', async () => {
    const ana = await comoAna();
    github.conversas.splice(github.conversas.indexOf(github.de('emojilingo')), 1);
    expect((await ana.pedir('likes/meow', { method: 'PUT', corpo: { ativo: true } })).status).toBe(200);
    expect(await (await ana.pedir('likes')).json()).toEqual({ totais: { meow: 1 }, meus: ['meow'], favoritas: [] });
    expect((await ana.pedir('likes/emojilingo', { method: 'PUT', corpo: { ativo: true } })).status).toBe(502);
  });
  it.each([['nao-existe', { ativo: true }, 404], ['vuejs-styleguide', { ativo: true }, 409], ['pairmodoro', { ativo: true }, 200], ['meow', { ativo: 'sim' }, 400], ['meow', null, 400]])('%s com %j responde %i', async (ideia, corpo, status) => {
    expect((await (await comoAna()).pedir(`likes/${ideia}`, { method: 'PUT', corpo })).status).toBe(status);
  });
});

describe('favoritas', () => {
  it('ficam na conta, separadas das curtidas e só para quem salvou', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const favoritar = async (ideia: string, ativo: unknown) => { const r = await ana.pedir(`favorites/${ideia}`, { method: 'PUT', corpo: { ativo } }); return r.ok ? r.json() : r.status; };
    expect(await favoritar('meow', true)).toEqual({ favorita: true });
    expect(await favoritar('vuejs-styleguide', true)).toEqual({ favorita: true }); // arquivada também
    const daAna = await (await ana.pedir('likes')).json();
    expect(daAna).toMatchObject({ totais: {}, meus: [] });
    expect(daAna.favoritas.sort()).toEqual(['meow', 'vuejs-styleguide']);
    for (const outra of [bia, navegador()]) expect((await (await outra.pedir('likes')).json()).favoritas).toEqual([]);
    expect(await favoritar('meow', false)).toEqual({ favorita: false });
    expect([await favoritar('nao-existe', true), await favoritar('meow', 'sim')]).toEqual([404, 400]);
    expect((await navegador().pedir('favorites/meow', { method: 'PUT', corpo: { ativo: true } })).status).toBe(401);
  });
});

describe('comentários', () => {
  it('publica como a pessoa e todos leem', async () => {
    const ana = await comoAna();
    const r = await ana.pedir('comments/meow', { method: 'POST', corpo: { texto: '  <b>oi</b> ' } });
    expect(r.status).toBe(201);
    const conversa = await (await navegador().pedir('comments/meow')).json();
    expect(conversa).toMatchObject({ total: 1, comentarios: [{ texto: '<b>oi</b>', autor: { login: 'ana-teste' }, respostas: [] }] });
  });
  it('não mostra o que foi escondido no GitHub', async () => {
    const ana = await comoAna();
    await ana.pedir('comments/meow', { method: 'POST', corpo: { texto: 'spam' } });
    github.de('meow').notas[0].escondido = true;
    expect((await (await ana.pedir('comments/meow')).json()).comentarios).toEqual([]);
  });
  it.each([['meow', '   ', 400], ['meow', 'a'.repeat(5001), 400], ['vuejs-styleguide', 'oi', 409], ['nao-existe', 'oi', 404]])('recusa em %s', async (ideia, texto, status) => {
    expect((await (await comoAna()).pedir(`comments/${ideia}`, { method: 'POST', corpo: { texto } })).status).toBe(status);
  });
});

describe('mandar ideia', () => {
  const envio = { idioma: 'pt', nome: 'Guarda-chuva\nfalante', descricao: 'Avisa que vai chover', tipo: 'dispositivo', autor: 'Ana', link: 'https://ana.dev', cores: '256', desenho: '', aceite: true };
  it('cria a conversa em "Ideas" com a licença aceita', async () => {
    const r = await (await comoAna()).pedir('ideas', { method: 'POST', corpo: envio });
    expect(r.status).toBe(201);
    expect((await r.json()).url).toMatch(/^https:\/\/github\.com\/teles\/awesome-ideas\/discussions\/\d+$/);
    const nova = github.conversas.at(-1)!;
    expect(nova).toMatchObject({ categoria: 'C_ideias', titulo: 'Guarda-chuva falante' });
    expect(nova.corpo).toContain('### Português\n\n**Guarda-chuva falante**\n\nAvisa que vai chover');
    expect(nova.corpo).toContain('- [x] O texto é meu');
    expect(nova.corpo).toContain('### Crédito / Credit\n\n[Ana](https://ana.dev)');
    expect(nova.corpo).not.toMatch(/desenho|English/i);
  });
  it('quem manda em inglês pode incluir o português', async () => {
    await (await comoAna()).pedir('ideas', { method: 'POST', corpo: { ...envio, idioma: 'en', nome: 'Meow', descricao: 'cats', outroNome: 'Miau', outroDescricao: 'gatos' } });
    expect(github.conversas.at(-1)!.corpo).toMatch(/^### Português\n\n\*\*Miau\*\*\n\ngatos\n\n### English\n\n\*\*Meow\*\*\n\ncats/);
  });
  it.each([{ nome: '' }, { idioma: 'fr' }, { descricao: 'a'.repeat(201) }, { tipo: 'outro' }, { link: 'javascript:alert(1)' }, { cores: '999' }, { aceite: false }])('recusa %j', async (troca) => {
    const antes = github.conversas.length;
    expect((await (await comoAna()).pedir('ideas', { method: 'POST', corpo: { ...envio, ...troca } })).status).toBe(400);
    expect(github.conversas.length).toBe(antes);
  });
});

describe('autor da ideia', () => {
  const abrir = async () => {
    github.de('pac-maps').autor = 'ana-teste';
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const comentar = async (n: typeof ana, texto: string) => (await (await n.pedir('comments/pac-maps', { method: 'POST', corpo: { texto } })).json()).id as string;
    const fixar = (n: typeof ana, comentario: unknown, ideia = 'pac-maps') => n.pedir(`pins/${ideia}`, { method: 'PUT', corpo: { comentario } });
    const ler = async (ideia = 'pac-maps') => (await navegador().pedir(`comments/${ideia}`)).json();
    return { ana, bia, comentar, fixar, ler };
  };
  it('é quem abriu a conversa, ou o crédito da lista nas que o dono abriu', async () => {
    const { ler } = await abrir();
    expect((await ler()).autor).toBe('ana-teste');
    expect((await ler('meow')).autor).toBe('teles');
    expect((await ler('food-maps')).autor).toBe('brpeccerini');
  });
  it('fixa um comentário por vez, de qualquer pessoa, e solta', async () => {
    const { ana, bia, comentar, fixar, ler } = await abrir();
    const [um, dois] = [await comentar(bia, 'um'), await comentar(ana, 'dois')];
    expect((await ler()).fixado).toBeNull();
    expect(await (await fixar(ana, um)).json()).toEqual({ fixado: um });
    await fixar(ana, dois);
    expect((await ler()).fixado).toBe(dois);
    expect(github.de('pac-maps').notas.map((n) => n.foguetes.size)).toEqual([0, 1]);
    await fixar(ana, null);
    expect((await ler()).fixado).toBeNull();
  });
  it('ninguém mais fixa, nem com um foguete posto no GitHub', async () => {
    const { ana, bia, comentar, fixar, ler } = await abrir();
    const id = await comentar(bia, 'olha eu');
    expect((await fixar(bia, id)).status).toBe(403);
    github.de('pac-maps').notas[0].foguetes.set('bia-teste', Date.now());
    expect((await ler()).fixado).toBeNull();
    expect((await fixar(ana, 'DC_de_outra_conversa')).status).toBe(403);
    expect((await fixar(ana, 7)).status).toBe(400);
    expect((await fixar(ana, id, 'vuejs-styleguide')).status).toBe(409);
  });
});

describe('minhas ideias', () => {
  const envio = { idioma: 'pt', nome: 'Guarda-chuva falante', descricao: 'Avisa que vai chover', tipo: 'dispositivo', aceite: true };
  const minhas = async (n: Awaited<ReturnType<typeof comoAna>>) => (await n.pedir('mine')).json();
  it('acompanha da análise até a resposta, sem mostrar as dos outros', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    await ana.pedir('ideas', { method: 'POST', corpo: envio });
    expect(await minhas(ana)).toMatchObject({ publicadas: [], arquivadas: [], enviadas: [{ estado: 'analise', textos: { pt: { nome: 'Guarda-chuva falante', texto: 'Avisa que vai chover' } } }] });
    expect(await minhas(bia)).toEqual({ publicadas: [], arquivadas: [], enviadas: [] });
    const conversa = github.conversas.at(-1)!;
    conversa.etiquetas.push('approved');
    expect((await minhas(ana)).enviadas[0].estado).toBe('aprovada');
    conversa.fechada = true;
    const nota = (autor: string, texto: string) => ({ id: texto, autor, texto, data: '', foguetes: new Map(), respostas: [] });
    conversa.notas.push(nota('teles', 'Já existe'), nota('bia-teste', 'Poxa'));
    expect((await minhas(ana)).enviadas[0]).toMatchObject({ estado: 'recusada', recado: 'Já existe' });
  });
  it('junta as que estão no site: as que a pessoa abriu e as creditadas a ela', async () => {
    github.de('pac-maps').autor = 'ana-teste';
    expect(await minhas(await comoAna())).toEqual({ publicadas: ['pac-maps'], arquivadas: [], enviadas: [] });
    const [dono, outro] = [navegador(), navegador()];
    await dono.entrar('teles');
    await outro.entrar('BrPeccerini');
    expect((await minhas(dono)).publicadas).toContain('meow');
    expect((await minhas(dono)).publicadas).not.toContain('food-maps');
    expect((await minhas(dono)).publicadas).not.toContain('vuejs-styleguide');
    expect((await minhas(dono)).arquivadas).toContain('vuejs-styleguide');
    expect((await minhas(outro)).publicadas).toEqual(['no-more-badges', 'food-maps']);
  });
  it('exige login', async () => expect((await navegador().pedir('mine')).status).toBe(401));
});

describe('ideia repetida', () => {
  const copia = { nome: 'Miau', descricao: 'Bookmarklet que troca imagens do site por fotos de gatinhos' };
  const perguntar = (n: Awaited<ReturnType<typeof comoAna>>, corpo: unknown = copia) => n.pedir('similar', { method: 'POST', corpo });
  it('aponta a que já existe e fica quieta com uma nova', async () => {
    const ana = await comoAna();
    expect((await (await perguntar(ana)).json()).parecidas[0]).toBe('meow');
    expect(await (await perguntar(ana, { nome: 'Zzzz', descricao: 'wwww kkkk' })).json()).toEqual({ parecidas: [] });
  });
  it('não sugere arquivadas', async () => {
    const r = await perguntar(await comoAna(), { nome: 'Auxiliar de recomendação', descricao: 'Um quizz que te ajuda a escrever uma boa recomendacao para um colega de trabalho no linkedin' });
    expect((await r.json()).parecidas).not.toContain('recommendation-helper');
  });
  it('sem a IA ou sem os vetores, não avisa nem falha', async () => {
    const ana = await comoAna();
    const [ai, assets] = [vi.spyOn(env.AI!, 'run').mockRejectedValueOnce(new Error('cota')), vi.spyOn(env.ASSETS!, 'fetch')];
    expect(await (await perguntar(ana)).json()).toEqual({ parecidas: [] });
    esquecerBase();
    assets.mockResolvedValueOnce(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
    expect(await (await perguntar(ana)).json()).toEqual({ parecidas: [] });
    expect(ai).toHaveBeenCalledOnce();
  });
  it('tem limite por pessoa e confere o texto', async () => {
    const ana = await comoAna();
    for (const corpo of [{ nome: 'x' }, { ...copia, descricao: 'a'.repeat(201) }]) expect((await perguntar(ana, corpo)).status).toBe(400);
    for (let i = 0; i < 60; i++) await perguntar(ana);
    expect((await perguntar(ana)).status).toBe(429);
  });
  it('não mostra os avisos do robô junto dos comentários', async () => {
    github.de('meow').notas.push({ id: 'x', autor: 'github-actions', texto: 'parecidas', data: '', foguetes: new Map(), respostas: [] });
    expect((await (await navegador().pedir('comments/meow')).json()).comentarios).toEqual([]);
  });
});

describe('desenho', () => {
  const formas = [{ tipo: 'mancha', cor: 2, d: 'M10 10C11 10 12 11 13 12Z' }, { tipo: 'traco', cor: 3, d: 'M10 10C11 10 12 11 13.5 12', espessura: 8 }, { tipo: 'ponto', cor: 1, cx: 20, cy: 30, r: 4 }];
  const envio = { idioma: 'pt', nome: 'Com desenho', descricao: 'Um gato', tipo: 'app', aceite: true, feito: { combinacao: 286, formas }, aceiteDesenho: true };
  const mandar = async (n: ReturnType<typeof navegador>, troca = {}) => (await n.pedir('ideas', { method: 'POST', corpo: { ...envio, ...troca } })).status;
  const ler = async (n: ReturnType<typeof navegador>) => (await n.pedir('drawings')).json();
  it('vai junto com a ideia, e só quem mandou e o dono veem', async () => {
    const [ana, bia, dono] = [await comoAna(), navegador(), navegador()];
    await bia.entrar('bia-teste');
    await dono.entrar('teles');
    expect(await mandar(ana)).toBe(201);
    const c = github.conversas.at(-1)!;
    expect(lerConversa(c.titulo, c.corpo)).toMatchObject({ aceite: true, feito: { aceite: true } });
    expect(await ler(ana)).toMatchObject({ revisa: false, desenhos: [{ nome: 'Com desenho', autor: 'ana-teste', aprovado: false, ideiaNoAr: false, desenho: { combinacao: 286, formas } }] });
    expect((await ler(dono))).toMatchObject({ revisa: true, desenhos: [{ numero: c.numero }] });
    expect(await ler(bia)).toEqual({ revisa: false, desenhos: [] });
    expect((await navegador().pedir('drawings')).status).toBe(401);
  });
  it('recusa sem o aceite, com cor ou forma desconhecida e com código', async () => {
    const ana = await comoAna();
    const antes = github.conversas.length;
    const com = (...f: unknown[]) => ({ feito: { combinacao: 286, formas: f } });
    for (const troca of [{ aceiteDesenho: false }, { feito: { combinacao: 1, formas } }, com(), com({ tipo: 'svg', d: 'x' }), com({ tipo: 'traco', d: 'M1 1C1 1 1 1 1 1"/><script>' }), com({ tipo: 'traco', d: formas[1].d, espessura: 99 }), com({ tipo: 'ponto', cx: 'a', cy: 1, r: 2 }), com({ ...formas[0], cor: 9 }), com(...Array(151).fill(formas[2]))])
      expect(await mandar(ana, troca)).toBe(400);
    expect(github.conversas.length).toBe(antes);
  });
  it('some quando a conversa é fechada ou alguém estraga os dados', async () => {
    const ana = await comoAna();
    await mandar(ana);
    const c = github.conversas.at(-1)!;
    const bom = c.corpo;
    c.corpo = bom.replace('"tipo":"ponto"', '"tipo":"foto"');
    expect((await ler(ana)).desenhos).toEqual([]);
    c.corpo = bom;
    c.fechada = true;
    expect((await ler(ana)).desenhos).toEqual([]);
  });
});

describe('acompanhar', () => {
  const ler = async (n: ReturnType<typeof navegador>) => (await (await n.pedir('comments/meow')).json()).acompanha;
  it('mostra a cada pessoa se ela recebe os avisos do GitHub', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    expect(await ler(ana)).toBe(false);
    github.de('meow').acompanham.add('ana-teste');
    expect([await ler(ana), await ler(bia), await ler(navegador())]).toEqual([true, false, false]);
  });
  it('passa a acompanhar quem comenta', async () => {
    const ana = await comoAna();
    await ana.pedir('comments/meow', { method: 'POST', corpo: { texto: 'oi' } });
    expect(await ler(ana)).toBe(true);
  });
});

describe('limites', () => {
  const envio = { idioma: 'pt', nome: 'Uma ideia', descricao: 'Mais uma', tipo: 'app', aceite: true };
  it('segura muitos comentários seguidos, sem afetar outra pessoa', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const comentar = async (n: typeof ana) => (await n.pedir('comments/meow', { method: 'POST', corpo: { texto: 'oi' } })).status;
    for (let i = 0; i < 30; i++) expect(await comentar(ana)).toBe(201);
    expect(await comentar(ana)).toBe(429);
    expect(await comentar(bia)).toBe(201);
  });
  it('recebe até 10 ideias por dia de cada pessoa, e quantas o dono quiser', async () => {
    const [ana, dono] = [await comoAna(), navegador()];
    await dono.entrar('teles');
    const mandar = async (n: typeof ana) => (await n.pedir('ideas', { method: 'POST', corpo: envio })).status;
    for (let i = 0; i < 10; i++) expect(await mandar(ana)).toBe(201);
    expect(await mandar(ana)).toBe(429);
    expect(await mandar(dono)).toBe(201);
  });
});

describe('proteções', () => {
  const escritas: [string, string, unknown][] = [['likes/meow', 'PUT', { ativo: true }], ['comments/meow', 'POST', { texto: 'oi' }], ['pins/meow', 'PUT', { comentario: null }], ['similar', 'POST', {}], ['ideas', 'POST', {}]];
  it.each(escritas)('%s exige login e a origem do site', async (caminho, method, corpo) => {
    expect((await navegador().pedir(caminho, { method, corpo })).status).toBe(401);
    const ana = await comoAna();
    expect((await ana.pedir(caminho, { method, corpo, origem: 'https://outro.site' })).status).toBe(403);
    expect((await ana.pedir(caminho, { method, corpo, origem: null })).status).toBe(403);
  });
  it('sai da conta quando o GitHub não aceita mais o acesso', async () => {
    const ana = await comoAna();
    for (const [t, login] of github.tokens) if (login === 'ana-teste') github.tokens.delete(t);
    expect((await ana.pedir('likes')).status).toBe(401);
    expect(await (await ana.pedir('me')).json()).toBeNull();
  });
  it('não entrega detalhes quando o GitHub falha', async () => {
    servidor.use(http.post('https://api.github.com/graphql', () => HttpResponse.json({ message: 'segredo interno' }, { status: 500 })));
    const r = await navegador().pedir('likes');
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('segredo');
  });
  it('responde 503 sem configuração e 404 fora das rotas', async () => {
    expect((await responder(new Request(`${SITE}/api/me`), { ...env, GITHUB_CLIENT_SECRET: '' })).status).toBe(503);
    expect((await navegador().pedir('outra')).status).toBe(404);
    expect((await navegador().pedir('likes/meow/mais', { method: 'PUT', corpo: {} })).status).toBe(404);
  });
  it.each(['pkcs1', 'pkcs8'] as const)('assina como o app com chave %s', async (type) => {
    let assinado = '';
    servidor.use(http.get('https://api.github.com/repos/:d/:n/installation', ({ request }) => { assinado = request.headers.get('Authorization')!.slice(7); return HttpResponse.json({ id: 1 }); }));
    const pem = privateKey.export({ type, format: 'pem' }) as string;
    await responder(new Request(`${SITE}/api/likes`), { ...env, GITHUB_PRIVATE_KEY: pem.replace(/\n/g, '\\n') });
    const [cabeca, corpo, assinatura] = assinado.split('.');
    expect(verify('RSA-SHA256', Buffer.from(`${cabeca}.${corpo}`), publicKey, Buffer.from(assinatura, 'base64url'))).toBe(true);
    expect(JSON.parse(Buffer.from(corpo, 'base64url').toString()).iss).toBe('Iv1');
  });
});
