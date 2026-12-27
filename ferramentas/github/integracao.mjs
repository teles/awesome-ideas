import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { parseEnv } from 'node:util';
import { createServerModuleRunner } from 'vite';

/** Põe a API do site no `astro dev`, com um GitHub simulado ou, em `npm run dev:github`, com o de verdade. */
export function api() {
  return {
    name: 'api',
    hooks: {
      'astro:config:setup': ({ command, updateConfig }) => {
        if (command === 'dev') updateConfig({ vite: { plugins: [servidorLocal] } });
      },
    },
  };
}

const real = process.env.GITHUB_REAL === '1';
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
let falso; // sobrevive às recargas do código, para o login e os votos não sumirem a cada mudança

async function preparar(importar) {
  if (real) {
    if (!existsSync('.dev.vars')) throw new Error('Falta o arquivo .dev.vars. Veja o CONTRIBUTING.md.');
    return { env: { GITHUB_REPO: 'teles/awesome-ideas', ...parseEnv(readFileSync('.dev.vars', 'utf8')) } };
  }
  if (falso) return falso;
  const { setupServer } = await import('msw/node');
  const { criarGithub } = await importar('/ferramentas/github/simulado.ts');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs1', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const { iaSimulada } = await importar('/ferramentas/github/ia-simulada.ts');
  const github = criarGithub();
  setupServer(...github.handlers).listen({ onUnhandledFrame: 'bypass' });
  falso = { github, env: { ...iaSimulada(), GITHUB_REPO: 'teles/awesome-ideas', GITHUB_CLIENT_ID: 'local', GITHUB_CLIENT_SECRET: 'local', GITHUB_PRIVATE_KEY: privateKey, SESSAO_CHAVE: randomUUID(), GITHUB_AUTORIZAR: '/__github' } };
  return falso;
}

const servidorLocal = {
  name: 'api:local',
  configureServer(servidor) {
    // O ssrLoadModule do Vite guarda a primeira versão da API; assim, ideias salvas em /draw/ entram sem reiniciar.
    let modulos;
    servidor.watcher.on('all', () => { modulos = undefined; });
    const importar = (caminho) => (modulos ??= createServerModuleRunner(servidor.environments.ssr, { hmr: false })).import(caminho);
    const atender = async (req, res, seguir) => {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const login = url.pathname === '/__github' && !real;
      if (!login && !url.pathname.startsWith('/api/')) return seguir();
      try {
        const { env, github } = await preparar(importar);
        if (login) {
          const { PESSOAS } = await importar('/ferramentas/github/simulado.ts');
          return telaDeLogin(res, url, github, PESSOAS);
        }
        const simular = !real && URL.parse(req.headers.referer ?? '')?.searchParams.get('simulate');
        if (simular === 'slow') await espera(3000);
        if (simular === 'error' && !/\/api\/(me|login|callback|logout)$/.test(url.pathname)) { res.writeHead(502, { 'Content-Type': 'application/json' }); return res.end('{"error":"simulated error"}'); }
        const { responder } = await importar('/api/index.ts');
        const corpo = ['GET', 'HEAD'].includes(req.method) ? {} : { body: Readable.toWeb(req), duplex: 'half' };
        const r = await responder(new Request(url, { method: req.method, headers: req.headers, ...corpo }), { ...env, ...(github && { GITHUB_AUTORIZAR: new URL('/__github', url).href }) });
        const cabecalhos = Object.fromEntries(r.headers);
        if (r.headers.getSetCookie().length) cabecalhos['set-cookie'] = r.headers.getSetCookie();
        res.writeHead(r.status, cabecalhos);
        res.end(Buffer.from(await r.arrayBuffer()));
      } catch (e) { seguir(e); }
    };
    // Vai para o início da fila: o Astro recusa endereços sem barra no fim, e os da API não têm.
    return () => servidor.middlewares.stack.unshift({ route: '', handle: atender });
  },
};

function telaDeLogin(res, url, github, pessoas) {
  const q = url.searchParams;
  const volta = new URL(q.get('redirect_uri'));
  if (volta.origin !== url.origin) { res.writeHead(400); return res.end('redirect_uri inválido'); }
  volta.searchParams.set('state', q.get('state'));
  const pessoa = q.get('pessoa');
  if (pessoa) {
    if (pessoa === 'ninguem') volta.searchParams.set('error', 'access_denied');
    else volta.searchParams.set('code', github.autorizar(pessoa, q.get('code_challenge')));
    res.writeHead(302, { Location: volta.href });
    return res.end();
  }
  const opcao = (quem, texto) => { const u = new URL(url); u.searchParams.set('pessoa', quem); return `<p><a href="${u.href.replaceAll('&', '&amp;')}">${texto}</a></p>`; };
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width"><title>GitHub simulado</title><body style="font:18px/1.6 system-ui;max-width:30rem;margin:15vh auto;padding:0 20px"><h1>GitHub simulado</h1><p>No site publicado, aqui aparece a tela do GitHub de verdade. Nada disto sai da sua máquina.</p>${pessoas.map((p) => opcao(p, `Entrar como ${p}`)).join('')}${opcao('ninguem', 'Cancelar')}</body></html>`);
}
