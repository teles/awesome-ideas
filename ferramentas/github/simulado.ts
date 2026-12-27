import { http, HttpResponse } from 'msw';
import dados from '../../src/data/apresentacao.json';
import { lista } from '../../src/lib/lista';

/** Um GitHub de mentira, com o mínimo que a API do site usa. Serve ao `npm run dev` e aos testes. */
export const PESSOAS = ['ana-teste', 'bia-teste'];
const avatar = (login: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${login.startsWith('ana') ? '#f3a257' : '#96d1aa'}"/><text x="20" y="27" font-family="sans-serif" font-size="20" font-weight="700" text-anchor="middle" fill="#1e0e3f">${login[0].toUpperCase()}</text></svg>`)}`;
const autor = (login: string) => ({ login, avatarUrl: avatar(login) });

interface Nota { id: string; autor: string | null; data: string; texto: string; escondido?: boolean; foguetes: Map<string, number>; respostas: Nota[] }
interface Conversa { autor: string; fechada?: boolean; etiquetas: string[]; id: string; numero: number; categoria: string; titulo: string; corpo: string; visitas: number; votos: Set<string>; coracoes: Set<string>; acompanham: Set<string>; notas: Nota[] }

const VISITAS: Record<string, number> = { 'pac-maps': 42, 'rooster-alarm': 18, meow: 12, 'fast-car': 9, emojilingo: 8, blockedgram: 7, 'just-say-no': 6, 'maybe-later': 5, 'heads-or-tails': 4, pairmodoro: 3, 'vuejs-styleguide': 5 };

/** As ideias do site que têm conversa; se nenhuma tiver, como numa cópia nova do projeto, ele não inventa. */
const ideias = dados.flatMap(({ slug }) => { const i = lista.find((x) => x.slug === slug); return i?.discussao ? [{ slug, numero: i.discussao, nome: i.pt.nome }] : []; });

export function criarGithub({ vazio = false, repo = 'teles/awesome-ideas' } = {}) {
  let contador = 0;
  let relogio = Date.now();
  const nota = (login: string | null, texto: string, dias = 0, respostas: Nota[] = []): Nota =>
    ({ id: `DC_${++contador}`, autor: login, texto, data: new Date(Date.now() - dias * 86_400_000).toISOString(), foguetes: new Map(), respostas });
  const conversas: Conversa[] = ideias.map((i, n) => ({
    autor: repo.split('/')[0], etiquetas: ['approved'], id: `D_${n + 1}`, numero: i.numero, categoria: 'C_ideias', titulo: i.nome, corpo: '', visitas: vazio ? 0 : VISITAS[i.slug] ?? 0, votos: new Set(), coracoes: new Set(), acompanham: new Set(), notas: [],
  }));
  const de = (slug: string) => conversas[ideias.findIndex((i) => i.slug === slug)];
  if (!vazio) de('meow').notas.push(
    nota('bia-teste', 'Usei isso no site do trabalho e ninguém percebeu por meia hora.\n\nDeixei o código em https://example.com/miau.', 3, [nota('ana-teste', 'Precisava de uma versão com capivaras!', 2)]),
    nota(null, 'Dá para fazer com cachorros também?', 1), nota('ana-teste', 'Quem fizer, me conta aqui!', 0));
  if (!vazio) {
    de('meow').autor = de('rooster-alarm').autor = 'ana-teste';
    const enviada = (titulo: string, texto: string, resto: Partial<Conversa> = {}) => conversas.push({
      autor: 'ana-teste', etiquetas: [], id: `D_${conversas.length + 1}`, numero: 900 + conversas.length, categoria: 'C_ideias', titulo, corpo: `### Português\n\n**${titulo}**\n\n${texto}`, visitas: 0, votos: new Set(), coracoes: new Set(), acompanham: new Set(), notas: [], ...resto });
    enviada('Troca fotos por gatos', 'Extensão que substitui todas as imagens de qualquer site por fotos de gatinhos.', { fechada: true, notas: [nota(repo.split('/')[0], 'Já temos uma parecida: Miau. https://awesome-ideas.dev/pt-br/ideas/meow/')] });
    enviada('Despertador de plantas', 'Avisa no celular quando a terra do vaso secar e a planta precisar de água.');
  }

  const codigos = new Map<string, { login: string; desafio: string }>();
  const tokens = new Map<string, string>([['app', 'app[bot]']]);
  const github = {
    conversas, de, tokens,
    /** O que a tela de autorização faria depois do clique. */
    autorizar(login: string, desafio: string) { const code = crypto.randomUUID(); codigos.set(code, { login, desafio }); return code; },
  };

  const quem = (req: Request) => tokens.get(req.headers.get('Authorization')?.replace('Bearer ', '') ?? '');
  const naoEntrou = () => HttpResponse.json({ message: 'Bad credentials' }, { status: 401 });
  const erro = (message: string, type = 'NOT_FOUND') => HttpResponse.json({ errors: [{ type, message }] });
  const reacoes = (c: Conversa, eu: string) => [{ content: 'THUMBS_UP', viewerHasReacted: c.votos.has(eu), reactors: { totalCount: c.visitas + c.votos.size } }, { content: 'HEART', viewerHasReacted: c.coracoes.has(eu), reactors: { totalCount: c.coracoes.size } }];
  const verConversa = (c: Conversa, eu: string) => ({ id: c.id, reactionGroups: reacoes(c, eu) });
  const url = (c: Conversa) => `https://github.com/${repo}/discussions/${c.numero}`;
  const verNota = (c: Conversa, n: Nota): Record<string, unknown> => ({
    id: n.id, url: `${url(c)}#discussioncomment-${n.id.slice(3)}`, createdAt: n.data, bodyText: n.texto, isMinimized: !!n.escondido, author: n.autor && autor(n.autor), reactions: { nodes: [...n.foguetes].map(([login, em]) => ({ createdAt: new Date(em).toISOString(), user: { login } })) }, replies: { nodes: n.respostas.map((r) => verNota(c, r)) },
  });
  const agora = () => ++relogio;
  // Cada operação da API tem um nome, e o simulador responde por ele.
  type Resolver = (v: Record<string, any>, eu: string, query: string) => unknown;
  const operacoes: Record<string, Resolver> = {
    Eu: (_, eu) => ({ viewer: autor(eu) }),
    Lugar: () => ({ repository: { id: 'R_1', discussionCategories: { nodes: [{ id: 'C_ideias', slug: 'ideas' }] } } }),
    // Como o GitHub: responde as que existem e avisa das que faltam.
    Conversas: (_, eu, query) => {
      const pedidas = [...query.matchAll(/d(\d+): discussion/g)].map(([, n]) => [n, conversas.find((c) => c.numero === Number(n))] as const);
      const errors = pedidas.filter(([, c]) => !c).map(([n]) => ({ type: 'NOT_FOUND', message: `Could not resolve to a Discussion with the number of ${n}.` }));
      return HttpResponse.json({ data: { repository: Object.fromEntries(pedidas.map(([n, c]) => [`d${n}`, c ? verConversa(c, eu) : null])) }, ...(errors.length && { errors }) });
    },
    Conversa: ({ numero, entrou }, eu) => {
      const c = conversas.find((x) => x.numero === numero)!;
      return { repository: { discussion: { url: url(c), ...(entrou && { viewerSubscription: c.acompanham.has(eu) ? 'SUBSCRIBED' : 'UNSUBSCRIBED' }), author: { login: c.autor }, comments: { totalCount: c.notas.length, nodes: c.notas.map((n) => verNota(c, n)) } } } };
    },
    Reagir: ({ id }, eu, query) => {
      const c = conversas.find((x) => x.id === id);
      if (!c) return erro('conversa desconhecida');
      const acao = query.includes('addReaction') ? 'addReaction' : 'removeReaction';
      c[query.includes('HEART') ? 'coracoes' : 'votos'][acao === 'addReaction' ? 'add' : 'delete'](eu);
      return { [acao]: { subject: { reactionGroups: reacoes(c, eu) } } };
    },
    Comentar: ({ id, texto }, eu) => {
      const c = conversas.find((x) => x.id === id);
      if (!c) return erro('conversa desconhecida');
      const n = nota(eu, texto);
      c.notas.push(n);
      c.acompanham.add(eu); // o GitHub inscreve quem comenta
      return { addDiscussionComment: { comment: verNota(c, n) } };
    },
    Fixar: ({ id }, eu, query) => {
      const n = conversas.flatMap((c) => c.notas).find((x) => x.id === id);
      if (!n) return erro('comentário desconhecido');
      if (query.includes('addReaction')) n.foguetes.set(eu, agora()); else n.foguetes.delete(eu);
      return { [query.includes('addReaction') ? 'addReaction' : 'removeReaction']: { clientMutationId: null } };
    },
    Minhas: (_, eu) => ({ viewer: { repositoryDiscussions: { nodes: conversas.filter((c) => c.autor === eu).reverse().slice(0, 50).map((c) => ({
      number: c.numero, title: c.titulo, body: c.corpo, url: url(c), createdAt: new Date().toISOString(), closed: !!c.fechada, category: { slug: 'ideas' }, labels: { nodes: c.etiquetas.map((name) => ({ name })) },
      comments: { nodes: c.notas.map((n) => ({ bodyText: n.texto, isMinimized: !!n.escondido, author: n.autor && { login: n.autor } })) },
    })) } } }),
    Pendentes: () => ({ repository: { discussions: { nodes: [...conversas].reverse().slice(0, 100).map((c) => ({ number: c.numero, title: c.titulo, body: c.corpo, url: url(c), closed: !!c.fechada, author: { login: c.autor }, labels: { nodes: c.etiquetas.map((name) => ({ name })) } })) } } }),
    Recentes: (_, eu) => ({ viewer: { repositoryDiscussions: { nodes: conversas.filter((c) => c.autor === eu).slice(-10).map(() => ({ createdAt: new Date().toISOString() })) } } }),
    Enviar: ({ categoria, titulo, corpo }, eu) => {
      const c: Conversa = { autor: eu, etiquetas: [], id: `D_${conversas.length + 1}`, numero: Math.max(...[...conversas, ...lista.map((i) => ({ numero: i.discussao ?? 0 }))].map((c) => c.numero)) + 1, categoria, titulo, corpo, visitas: 0, votos: new Set(), coracoes: new Set(), acompanham: new Set(), notas: [] };
      conversas.push(c);
      return { createDiscussion: { discussion: { url: url(c) } } };
    },
  };

  const handlers = [
    http.post('https://github.com/login/oauth/access_token', async ({ request }) => {
      const { code, code_verifier, client_secret } = (await request.json()) as Record<string, string>;
      const pedido = codigos.get(code);
      codigos.delete(code);
      const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code_verifier))).toString('base64url');
      if (!pedido || !client_secret || pedido.desafio !== hash) return HttpResponse.json({ error: 'bad_verification_code' });
      const access_token = `ghu_${crypto.randomUUID()}`;
      tokens.set(access_token, pedido.login);
      return HttpResponse.json({ access_token, token_type: 'bearer', expires_in: 28800, scope: '' });
    }),
    http.get('https://api.github.com/repos/:dono/:nome/installation', () => HttpResponse.json({ id: 1 })),
    http.post('https://api.github.com/app/installations/1/access_tokens', () => HttpResponse.json({ token: 'app', expires_at: new Date(Date.now() + 3_600_000).toISOString() }, { status: 201 })),
    http.post('https://api.github.com/graphql', async ({ request }) => {
      const { query, variables } = (await request.json()) as { query: string; variables: Record<string, any> };
      const eu = quem(request);
      if (!eu) return naoEntrou();
      const operacao = operacoes[query.match(/^(?:query|mutation) (\w+)/)?.[1] ?? ''];
      if (!operacao) return erro('operação desconhecida');
      const r = operacao(variables, eu, query);
      return r instanceof Response ? r : HttpResponse.json({ data: r as Record<string, unknown> });
    }),
  ];
  return { ...github, handlers };
}
