import ideias from '../src/data/ideias.json';
import { tiposDeVoto, type Contagem, type Voto } from '../src/lib/votos';

interface Consulta {
  bind(...valores: string[]): Consulta;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}
export interface Env {
  DB: { prepare(sql: string): Consulta };
  LIMITE: { limit(opcoes: { key: string }): Promise<{ success: boolean }> };
  ORIGENS: string;
}
interface Linha { ideia: string; tipo: Voto; total: number }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const vazia = (): Contagem => ({ usaria: 0, faria: 0 });

function somar(linhas: Linha[]) {
  const votos: Record<string, Contagem> = {};
  for (const { ideia, tipo, total } of linhas) (votos[ideia] ??= vazia())[tipo] = total;
  return votos;
}

async function gravar(req: Request, env: Env, id: string, tipo: Voto, responder: (corpo: unknown, status?: number) => Response) {
  const status = ideias.find((i) => i.slug === id)?.status;
  if (!status) return responder({ erro: 'ideia desconhecida' }, 404);
  if (!tiposDeVoto(status).includes(tipo)) return responder({ erro: 'votação encerrada' }, 409);

  const { success } = await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' });
  if (!success) return responder({ erro: 'muitos votos em pouco tempo' }, 429);

  const corpo = (await req.json().catch(() => null)) as { visitante?: unknown; ativo?: unknown } | null;
  if (typeof corpo?.visitante !== 'string' || !UUID.test(corpo.visitante) || typeof corpo.ativo !== 'boolean')
    return responder({ erro: 'pedido inválido' }, 400);

  const sql = corpo.ativo
    ? 'INSERT OR IGNORE INTO votos (ideia, tipo, visitante) VALUES (?, ?, ?)'
    : 'DELETE FROM votos WHERE ideia = ? AND tipo = ? AND visitante = ?';
  await env.DB.prepare(sql).bind(id, tipo, corpo.visitante).run();
  const { results } = await env.DB
    .prepare('SELECT ideia, tipo, COUNT(*) AS total FROM votos WHERE ideia = ? GROUP BY ideia, tipo').bind(id).all<Linha>();
  return responder(somar(results)[id] ?? vazia());
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origem = req.headers.get('Origin') ?? '';
    const permitida = env.ORIGENS.split(',').includes(origem);
    const cabecalhos: Record<string, string> = { Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (permitida) cabecalhos['Access-Control-Allow-Origin'] = origem;
    const responder = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: cabecalhos });

    if (req.method === 'OPTIONS')
      return new Response(null, {
        status: 204,
        headers: { ...cabecalhos, 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
      });

    const { pathname } = new URL(req.url);
    if (req.method === 'GET' && pathname === '/votos') {
      const { results } = await env.DB.prepare('SELECT ideia, tipo, COUNT(*) AS total FROM votos GROUP BY ideia, tipo').all<Linha>();
      return responder(somar(results));
    }
    const rota = pathname.match(/^\/votos\/([a-z0-9-]+)\/(usaria|faria)$/);
    if (req.method === 'PUT' && rota) {
      if (!permitida) return responder({ erro: 'origem não permitida' }, 403);
      return gravar(req, env, rota[1], rota[2] as Voto, responder);
    }
    return responder({ erro: 'não encontrado' }, 404);
  },
};
