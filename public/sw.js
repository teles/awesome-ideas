// Faz o site abrir sem internet. A rede vem sempre primeiro: a cópia guardada só aparece quando ela falha.
// Nada da API passa por aqui, então nenhum dado de conta fica guardado.
const PAGINAS = 'paginas-1';
const ARQUIVOS = 'arquivos-1';
const LIMITES = { [PAGINAS]: 60, [ARQUIVOS]: 200 };
const semInternet = (caminho) => (caminho.startsWith('/pt-br/') ? '/pt-br/offline/' : '/offline/');

/** A chave é o endereço sem filtros nem parâmetros: /ideas/?type=app usa a mesma página de /ideas/. */
const chave = (url) => new URL(url, self.location.origin).pathname;

async function guardar(nome, caminho, resposta) {
  const cofre = await caches.open(nome);
  await cofre.delete(caminho); // volta para o fim da fila
  await cofre.put(caminho, resposta);
  const todas = await cofre.keys();
  const sobra = todas.filter((r) => !chave(r.url).endsWith('/offline/')).slice(0, Math.max(0, todas.length - LIMITES[nome]));
  await Promise.all(sobra.map((r) => cofre.delete(r)));
}

/** Guarda uma página e os arquivos que ela usa. */
async function guardarPagina(caminho) {
  const resposta = await fetch(caminho);
  if (!resposta.ok) return;
  const html = await resposta.clone().text();
  await guardar(PAGINAS, caminho, resposta);
  const arquivos = new Set(html.match(/\/_astro\/[\w.@~-]+/g));
  await Promise.all([...arquivos].map(async (a) => {
    if (await caches.match(a)) return;
    const r = await fetch(a);
    if (r.ok) await guardar(ARQUIVOS, a, r);
  }));
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all(['/offline/', '/pt-br/offline/'].map(guardarPagina)));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const nome of await caches.keys()) if (!(nome in LIMITES)) await caches.delete(nome);
  await self.clients.claim();
})()));
// A primeira página abre antes de este código existir; ela mesma pede para ser guardada.
self.addEventListener('message', (e) => {
  if (e.data === 'guardar' && e.source?.url) e.waitUntil(guardarPagina(chave(e.source.url)).catch(() => {}));
});

async function daRede(e, nome, caminho) {
  try {
    const r = await fetch(e.request);
    if (r.ok) e.waitUntil(guardar(nome, caminho, r.clone()).catch(() => {}));
    return r;
  } catch (erro) {
    const copia = (await caches.match(caminho)) ?? (nome === PAGINAS && (await caches.match(semInternet(caminho))));
    if (copia) return copia;
    throw erro;
  }
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') return e.respondWith(daRede(e, PAGINAS, url.pathname));
  // O nome destes arquivos muda junto com o conteúdo, então a cópia nunca fica velha.
  if (url.pathname.startsWith('/_astro/')) return e.respondWith(caches.match(url.pathname).then((r) => r ?? daRede(e, ARQUIVOS, url.pathname)));
  if (e.request.destination === 'image') e.respondWith(daRede(e, ARQUIVOS, url.pathname));
});
