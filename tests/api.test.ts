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

const SITE = 'https://awesome-ideas.dev';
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
  it.each(['https://outro.site/', '//outro.site/', '/\\outro.site', '/.//outro.site/', '/%2e//outro.site/', '/.\\/outro.site', `${SITE}//outro.site/`, '/api/logout', 'javascript:alert(1)'])('não volta para %s', async (destino) => {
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
  it('não termina uma entrada que ficou mais de dez minutos parada', async () => {
    const n = navegador();
    const tela = await n.irAoGithub();
    const code = github.autorizar('ana-teste', tela.searchParams.get('code_challenge')!);
    vi.useFakeTimers({ now: Date.now() + 601_000, toFake: ['Date'] });
    await n.pedir(`callback?code=${code}&state=${tela.searchParams.get('state')}`);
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
    const curtir = (n: typeof ana, ativo: boolean) => n.pedir('likes/meow', { method: 'PUT', corpo: { active: ativo } }).then((r) => r.json());
    expect(await curtir(ana, true)).toEqual({ total: 1, mine: true });
    expect(await curtir(ana, true)).toEqual({ total: 1, mine: true });
    expect(await curtir(bia, true)).toEqual({ total: 2, mine: true });
    expect(await (await ana.pedir('likes')).json()).toEqual({ totals: { meow: 2 }, mine: ['meow'], favorites: [] });
    expect(await (await navegador().pedir('likes')).json()).toEqual({ totals: { meow: 2 }, mine: [], favorites: [] });
    expect(await curtir(ana, false)).toEqual({ total: 1, mine: false });
  });
  describe('cópias para quem não entrou', () => {
    const copias = new Map<string, Response>();
    const validade = () => [...copias].map(([endereco, r]) => [endereco.replace(SITE, ''), r.headers.get('Cache-Control')]);
    const githubCaiu = () => servidor.use(http.post('https://api.github.com/graphql', () => HttpResponse.json({ message: 'fora do ar' }, { status: 502 })));
    beforeEach(() => {
      copias.clear();
      vi.stubGlobal('caches', { default: { match: async (r: Request) => copias.get(r.url)?.clone(), put: async (r: Request, v: Response) => { copias.set(r.url, v); }, delete: async (r: Request) => copias.delete(r.url) } });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('ficam só no servidor, nunca no navegador', async () => {
      const visita = navegador();
      const [primeira, segunda] = [await visita.pedir('likes'), await visita.pedir('likes')];
      expect(validade()).toEqual([['/api/likes?v=2', 'public, max-age=60'], ['/api/likes?v=2&reserva', 'public, max-age=86400']]);
      for (const r of [primeira, segunda]) expect(r.headers.get('Cache-Control')).toBe('no-store');
      expect(await segunda.json()).toEqual(await primeira.json());
    });
    it('uma barra ou uma pergunta a mais no endereço não cria outra cópia', async () => {
      for (const caminho of ['comments/meow', 'comments/meow/', 'comments/meow?x=1', 'comments/meow/?y=2']) expect((await navegador().pedir(caminho)).status).toBe(200);
      expect(validade()).toEqual([['/api/comments/meow?v=2', 'public, max-age=600'], ['/api/comments/meow?v=2&reserva', 'public, max-age=86400']]);
    });
    it('um comentário novo aparece logo para quem não entrou', async () => {
      const ler = async () => (await (await navegador().pedir('comments/meow')).json()).comments.length;
      expect(await ler()).toBe(0);
      await (await comoAna()).pedir('comments/meow', { method: 'POST', corpo: { text: 'oi' } });
      expect(await ler()).toBe(1);
    });
    it('com o GitHub fora do ar, mostra a última resposta que deu certo', async () => {
      const antes = await (await navegador().pedir('likes')).json();
      copias.delete(`${SITE}/api/likes?v=2`);
      githubCaiu();
      const depois = await navegador().pedir('likes');
      expect([depois.status, await depois.json()]).toEqual([200, antes]);
    });
    it('sem resposta guardada, o erro aparece', async () => {
      githubCaiu();
      expect((await navegador().pedir('likes')).status).toBe(502);
    });
  });
  it('uma conversa apagada no GitHub não derruba as outras', async () => {
    const ana = await comoAna();
    github.conversas.splice(github.conversas.indexOf(github.de('emojilingo')), 1);
    expect((await ana.pedir('likes/meow', { method: 'PUT', corpo: { active: true } })).status).toBe(200);
    expect(await (await ana.pedir('likes')).json()).toEqual({ totals: { meow: 1 }, mine: ['meow'], favorites: [] });
    expect((await ana.pedir('likes/emojilingo', { method: 'PUT', corpo: { active: true } })).status).toBe(502);
  });
  it.each([['nao-existe', { active: true }, 404], ['vuejs-styleguide', { active: true }, 409], ['pairmodoro', { active: true }, 200], ['meow', { active: 'sim' }, 400], ['meow', null, 400]])('%s com %j responde %i', async (ideia, corpo, status) => {
    expect((await (await comoAna()).pedir(`likes/${ideia}`, { method: 'PUT', corpo })).status).toBe(status);
  });
});

describe('favoritas', () => {
  it('ficam na conta, separadas das curtidas e só para quem salvou', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const favoritar = async (ideia: string, ativo: unknown) => { const r = await ana.pedir(`favorites/${ideia}`, { method: 'PUT', corpo: { active: ativo } }); return r.ok ? r.json() : r.status; };
    expect(await favoritar('meow', true)).toEqual({ favorite: true });
    expect(await favoritar('vuejs-styleguide', true)).toEqual({ favorite: true }); // arquivada também
    const daAna = await (await ana.pedir('likes')).json();
    expect(daAna).toMatchObject({ totals: {}, mine: [] });
    expect(daAna.favorites.sort()).toEqual(['meow', 'vuejs-styleguide']);
    for (const outra of [bia, navegador()]) expect((await (await outra.pedir('likes')).json()).favorites).toEqual([]);
    expect(await favoritar('meow', false)).toEqual({ favorite: false });
    expect([await favoritar('nao-existe', true), await favoritar('meow', 'sim')]).toEqual([404, 400]);
    expect((await navegador().pedir('favorites/meow', { method: 'PUT', corpo: { active: true } })).status).toBe(401);
  });
});

describe('comentários', () => {
  it('publica como a pessoa e todos leem', async () => {
    const ana = await comoAna();
    const r = await ana.pedir('comments/meow', { method: 'POST', corpo: { text: '  <b>oi</b> ' } });
    expect(r.status).toBe(201);
    const conversa = await (await navegador().pedir('comments/meow')).json();
    expect(conversa).toMatchObject({ total: 1, comments: [{ text: '<b>oi</b>', author: { login: 'ana-teste' }, replies: [] }] });
  });
  it('não mostra o que foi escondido no GitHub', async () => {
    const ana = await comoAna();
    await ana.pedir('comments/meow', { method: 'POST', corpo: { text: 'spam' } });
    github.de('meow').notas[0].escondido = true;
    expect((await (await ana.pedir('comments/meow')).json()).comments).toEqual([]);
  });
  it.each([['meow', '   ', 400], ['meow', 'a'.repeat(5001), 400], ['vuejs-styleguide', 'oi', 409], ['nao-existe', 'oi', 404]])('recusa em %s', async (ideia, texto, status) => {
    expect((await (await comoAna()).pedir(`comments/${ideia}`, { method: 'POST', corpo: { text: texto } })).status).toBe(status);
  });
});

describe('mandar ideia', () => {
  const envio = { language: 'pt-BR', name: 'Guarda-chuva\nfalante', description: 'Avisa que vai chover', type: 'device', author: 'Ana', link: 'https://ana.dev', colors: '256', drawingIdea: '', tags: ['food'], acceptsLicense: true };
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
    await (await comoAna()).pedir('ideas', { method: 'POST', corpo: { ...envio, language: 'en', name: 'Meow', description: 'cats', otherName: 'Miau', otherDescription: 'gatos' } });
    expect(github.conversas.at(-1)!.corpo).toMatch(/^### Português\n\n\*\*Miau\*\*\n\ngatos\n\n### English\n\n\*\*Meow\*\*\n\ncats/);
  });
  it.each([{ name: '' }, { language: 'fr' }, { language: 'pt' }, { description: 'a'.repeat(201) }, { type: 'outro' }, { type: 'dispositivo' }, { tags: ['viagem'] }, { tags: ['food', 'food'] }, { tags: ['food', 'jobs', 'music', 'games'] }, { tags: 'food' }, { tags: [['food']] }, { link: 'javascript:alert(1)' }, { colors: '999' }, { acceptsLicense: false }])('recusa %j', async (troca) => {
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
    const comentar = async (n: typeof ana, texto: string) => (await (await n.pedir('comments/pac-maps', { method: 'POST', corpo: { text: texto } })).json()).id as string;
    const fixar = (n: typeof ana, comentario: unknown, ideia = 'pac-maps') => n.pedir(`pins/${ideia}`, { method: 'PUT', corpo: { comment: comentario } });
    const ler = async (ideia = 'pac-maps') => (await navegador().pedir(`comments/${ideia}`)).json();
    return { ana, bia, comentar, fixar, ler };
  };
  it('é quem abriu a conversa, ou o crédito da lista nas que o dono abriu', async () => {
    const { ler } = await abrir();
    expect((await ler()).author).toBe('ana-teste');
    expect((await ler('meow')).author).toBe('teles');
    expect((await ler('food-maps')).author).toBe('brpeccerini');
  });
  it('fixa um comentário por vez, de qualquer pessoa, e solta', async () => {
    const { ana, bia, comentar, fixar, ler } = await abrir();
    const [um, dois] = [await comentar(bia, 'um'), await comentar(ana, 'dois')];
    expect((await ler()).pinned).toBeNull();
    expect(await (await fixar(ana, um)).json()).toEqual({ pinned: um });
    await fixar(ana, dois);
    expect((await ler()).pinned).toBe(dois);
    expect(github.de('pac-maps').notas.map((n) => n.foguetes.size)).toEqual([0, 1]);
    await fixar(ana, null);
    expect((await ler()).pinned).toBeNull();
  });
  it('ninguém mais fixa, nem com um foguete posto no GitHub', async () => {
    const { ana, bia, comentar, fixar, ler } = await abrir();
    const id = await comentar(bia, 'olha eu');
    expect((await fixar(bia, id)).status).toBe(403);
    github.de('pac-maps').notas[0].foguetes.set('bia-teste', Date.now());
    expect((await ler()).pinned).toBeNull();
    expect((await fixar(ana, 'DC_de_outra_conversa')).status).toBe(403);
    expect((await fixar(ana, 7)).status).toBe(400);
    expect((await fixar(ana, id, 'vuejs-styleguide')).status).toBe(409);
  });
});

describe('minhas ideias', () => {
  const envio = { language: 'pt-BR', name: 'Guarda-chuva falante', description: 'Avisa que vai chover', type: 'device', acceptsLicense: true };
  const minhas = async (n: Awaited<ReturnType<typeof comoAna>>) => (await n.pedir('mine')).json();
  it('acompanha da análise até a resposta, sem mostrar as dos outros', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    await ana.pedir('ideas', { method: 'POST', corpo: envio });
    expect(await minhas(ana)).toMatchObject({ published: [], archived: [], submitted: [{ status: 'pending', texts: { 'pt-BR': { name: 'Guarda-chuva falante', description: 'Avisa que vai chover' } } }] });
    expect(await minhas(bia)).toEqual({ published: [], archived: [], submitted: [] });
    const conversa = github.conversas.at(-1)!;
    conversa.etiquetas.push('approved');
    expect((await minhas(ana)).submitted[0].status).toBe('approved');
    conversa.fechada = true;
    const nota = (autor: string, texto: string) => ({ id: texto, autor, texto, data: '', foguetes: new Map(), respostas: [] });
    conversa.notas.push(nota('teles', 'Já existe'), nota('bia-teste', 'Poxa'));
    expect((await minhas(ana)).submitted[0]).toMatchObject({ status: 'declined', note: 'Já existe' });
  });
  it('junta as que estão no site: as que a pessoa abriu e as creditadas a ela', async () => {
    github.de('pac-maps').autor = 'ana-teste';
    expect(await minhas(await comoAna())).toEqual({ published: ['pac-maps'], archived: [], submitted: [] });
    const [dono, outro] = [navegador(), navegador()];
    await dono.entrar('teles');
    await outro.entrar('BrPeccerini');
    expect((await minhas(dono)).published).toContain('meow');
    expect((await minhas(dono)).published).not.toContain('food-maps');
    expect((await minhas(dono)).published).not.toContain('vuejs-styleguide');
    expect((await minhas(dono)).archived).toContain('vuejs-styleguide');
    // A pessoa pode ter mandado outras depois: o teste não pode parar a publicação por isso.
    expect((await minhas(outro)).published).toEqual(expect.arrayContaining(['no-more-badges', 'food-maps']));
  });
  it('exige login', async () => expect((await navegador().pedir('mine')).status).toBe(401));
});

describe('ideia repetida', () => {
  const copia = { name: 'Miau', description: 'Bookmarklet que troca imagens do site por fotos de gatinhos' };
  const perguntar = (n: Awaited<ReturnType<typeof comoAna>>, corpo: unknown = copia) => n.pedir('similar', { method: 'POST', corpo });
  it('aponta a que já existe e fica quieta com uma nova', async () => {
    const ana = await comoAna();
    expect((await (await perguntar(ana)).json()).similar[0]).toBe('meow');
    expect(await (await perguntar(ana, { name: 'Zzzz', description: 'wwww kkkk' })).json()).toEqual({ similar: [] });
  });
  it('não sugere arquivadas', async () => {
    const r = await perguntar(await comoAna(), { name: 'Auxiliar de recomendação', description: 'Um quizz que te ajuda a escrever uma boa recomendacao para um colega de trabalho no linkedin' });
    expect((await r.json()).similar).not.toContain('recommendation-helper');
  });
  it('sem a IA ou sem os vetores, não avisa nem falha', async () => {
    const ana = await comoAna();
    const [ai, assets] = [vi.spyOn(env.AI!, 'run').mockRejectedValueOnce(new Error('cota')), vi.spyOn(env.ASSETS!, 'fetch')];
    expect(await (await perguntar(ana)).json()).toEqual({ similar: [] });
    esquecerBase();
    assets.mockResolvedValueOnce(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
    expect(await (await perguntar(ana)).json()).toEqual({ similar: [] });
    expect(ai).toHaveBeenCalledOnce();
  });
  it('tem limite por pessoa e confere o texto', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 27, 12, 10), toFake: ['Date'] }); // no meio da hora: a conta é por hora de relógio
    const ana = await comoAna();
    for (const corpo of [{ name: 'x' }, { ...copia, description: 'a'.repeat(201) }]) expect((await perguntar(ana, corpo)).status).toBe(400);
    for (let i = 0; i < 60; i++) await perguntar(ana);
    expect((await perguntar(ana)).status).toBe(429);
  });
  it('não mostra os avisos do robô junto dos comentários', async () => {
    github.de('meow').notas.push({ id: 'x', autor: 'github-actions', texto: 'parecidas', data: '', foguetes: new Map(), respostas: [] });
    expect((await (await navegador().pedir('comments/meow')).json()).comments).toEqual([]);
  });
});

describe('desenho', () => {
  const shapes = [{ type: 'fill', color: 2, d: 'M10 10C11 10 12 11 13 12Z' }, { type: 'stroke', color: 3, d: 'M10 10C11 10 12 11 13.5 12', width: 8 }, { type: 'dot', color: 1, cx: 20, cy: 30, r: 4 }];
  const envio = { language: 'pt-BR', name: 'Com desenho', description: 'Um gato', type: 'app', acceptsLicense: true, drawing: { combination: 286, shapes }, acceptsDrawingLicense: true };
  const mandar = async (n: ReturnType<typeof navegador>, troca = {}) => (await n.pedir('ideas', { method: 'POST', corpo: { ...envio, ...troca } })).status;
  const ler = async (n: ReturnType<typeof navegador>) => (await n.pedir('drawings')).json();
  it('vai junto com a ideia, e só quem mandou e o dono veem', async () => {
    const [ana, bia, dono] = [await comoAna(), navegador(), navegador()];
    await bia.entrar('bia-teste');
    await dono.entrar('teles');
    expect(await mandar(ana)).toBe(201);
    const c = github.conversas.at(-1)!;
    expect(lerConversa(c.titulo, c.corpo)).toMatchObject({ aceite: true, feito: { aceite: true } });
    expect(await ler(ana)).toMatchObject({ reviewer: false, drawings: [{ name: 'Com desenho', author: 'ana-teste', type: 'app', approved: false, ideaPublished: false, drawing: { combination: 286, shapes } }] });
    expect((await ler(dono))).toMatchObject({ reviewer: true, drawings: [{ number: c.numero }] });
    expect(await ler(bia)).toEqual({ reviewer: false, drawings: [] });
    expect((await navegador().pedir('drawings')).status).toBe(401);
  });
  it('recusa sem o aceite, com cor ou forma desconhecida e com código', async () => {
    const ana = await comoAna();
    const antes = github.conversas.length;
    const com = (...f: unknown[]) => ({ drawing: { combination: 286, shapes: f } });
    for (const troca of [{ acceptsDrawingLicense: false }, { drawing: { combination: 1, shapes } }, com(), com({ type: 'svg', d: 'x' }), com({ type: 'stroke', d: 'M1 1C1 1 1 1 1 1"/><script>' }), com({ type: 'stroke', d: shapes[1].d, width: 99 }), com({ tipo: 'traco', d: shapes[1].d }), com({ type: 'dot', cx: 'a', cy: 1, r: 2 }), com({ ...shapes[0], color: 9 }), com(...Array(151).fill(shapes[2]))])
      expect(await mandar(ana, troca)).toBe(400);
    expect(github.conversas.length).toBe(antes);
  });
  it('some quando a conversa é fechada ou alguém estraga os dados', async () => {
    const ana = await comoAna();
    await mandar(ana);
    const c = github.conversas.at(-1)!;
    const bom = c.corpo;
    c.corpo = bom.replace('"tipo":"ponto"', '"tipo":"foto"');
    expect((await ler(ana)).drawings).toEqual([]);
    c.corpo = bom;
    c.fechada = true;
    expect((await ler(ana)).drawings).toEqual([]);
  });
});

describe('acompanhar', () => {
  const ler = async (n: ReturnType<typeof navegador>) => (await (await n.pedir('comments/meow')).json()).following;
  it('mostra a cada pessoa se ela recebe os avisos do GitHub', async () => {
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    expect(await ler(ana)).toBe(false);
    github.de('meow').acompanham.add('ana-teste');
    expect([await ler(ana), await ler(bia), await ler(navegador())]).toEqual([true, false, false]);
  });
  it('passa a acompanhar quem comenta', async () => {
    const ana = await comoAna();
    await ana.pedir('comments/meow', { method: 'POST', corpo: { text: 'oi' } });
    expect(await ler(ana)).toBe(true);
  });
});

describe('limites', () => {
  const envio = { language: 'pt-BR', name: 'Uma ideia', description: 'Mais uma', type: 'app', acceptsLicense: true };
  it('segura muitos comentários seguidos, sem afetar outra pessoa', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 27, 12, 10), toFake: ['Date'] }); // no meio da hora: a conta é por hora de relógio
    const [ana, bia] = [await comoAna(), navegador()];
    await bia.entrar('bia-teste');
    const comentar = async (n: typeof ana) => (await n.pedir('comments/meow', { method: 'POST', corpo: { text: 'oi' } })).status;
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

describe('contrato', () => {
  const PORTUGUES = /"(erro|totais|meus?|favoritas?|autor|data|textos?|nome|descricao|respostas|comentarios?|fixado|acompanha|publicadas|arquivadas|enviadas|estado|recado|parecidas|revisa|desenhos?|numero|tipo|cor|espessura|formas|combinacao|aprovad[oa]|pt)"/;
  it('fala inglês em todas as respostas, inclusive nos erros', async () => {
    const [ana, visita] = [await comoAna(), navegador()];
    const shapes = [{ type: 'dot', color: 1, cx: 20, cy: 30, r: 4 }];
    const respostas = [
      await ana.pedir('ideas', { method: 'POST', corpo: { language: 'pt-BR', name: 'Dado', description: 'Rola', type: 'game', acceptsLicense: true, drawing: { combination: 286, shapes }, acceptsDrawingLicense: true } }),
      await ana.pedir('comments/meow', { method: 'POST', corpo: { text: 'oi' } }), await ana.pedir('comments/meow'), await ana.pedir('likes/meow', { method: 'PUT', corpo: { active: true } }), await ana.pedir('favorites/meow', { method: 'PUT', corpo: { active: true } }),
      await ana.pedir('likes'), await ana.pedir('me'), await ana.pedir('mine'), await ana.pedir('drawings'), await ana.pedir('similar', { method: 'POST', corpo: { name: 'Miau', description: 'gatos' } }), await visita.pedir('mine'), await visita.pedir('outra'),
    ];
    expect(respostas.map((r) => r.status)).toEqual([201, 201, 200, 200, 200, 200, 200, 200, 200, 200, 401, 404]);
    for (const r of respostas) expect(await r.text()).not.toMatch(PORTUGUES);
    expect(github.conversas.at(-1)!.corpo).toContain('"tipo":"ponto"'); // na conversa, o desenho continua no formato de sempre
    expect((await (await ana.pedir('drawings')).json()).drawings[0].type).toBe('game');
  });
});

describe('proteções', () => {
  const escritas: [string, string, unknown][] = [['likes/meow', 'PUT', { active: true }], ['comments/meow', 'POST', { text: 'oi' }], ['pins/meow', 'PUT', { comment: null }], ['similar', 'POST', {}], ['ideas', 'POST', {}]];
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
