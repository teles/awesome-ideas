import { delay, http, HttpResponse } from 'msw';
import dados from '../data/ideias.json';
import { tiposDeVoto, type Contagem, type Voto } from '../lib/votos';

export type Situacao = 'erro' | 'lento' | 'vazio';
interface Opcoes { guardar?: Pick<Storage, 'getItem' | 'setItem'>; situacao?: Situacao | null }

const INICIAIS: Record<string, Contagem> = {
  'pac-maps': { usaria: 42, faria: 7 }, 'galo-alarme': { usaria: 18, faria: 3 }, miau: { usaria: 12, faria: 1 }, 'vuejs-styleguide': { usaria: 5, faria: 0 },
};
const CHAVE = 'mock:votos';

/** Imita a API de `api/index.ts`. Com `guardar`, os votos sobrevivem à troca de página. */
export function mocksDeVotos(api: string, { guardar, situacao }: Opcoes = {}) {
  const votos = new Set<string>(JSON.parse(guardar?.getItem(CHAVE) ?? '[]'));
  const contar = (id: string): Contagem => {
    const c = { usaria: 0, faria: 0, ...(situacao === 'vazio' ? {} : INICIAIS[id]) };
    for (const v of votos) for (const tipo of ['usaria', 'faria'] as const) if (v.startsWith(`${id}:${tipo}:`)) c[tipo]++;
    return c;
  };
  const esperar = () => delay(situacao === 'lento' ? 3000 : 0);

  return [
    http.get(`${api}/votos`, async () => {
      await esperar();
      const todos = dados.map((i) => [i.slug, contar(i.slug)] as const).filter(([, c]) => c.usaria + c.faria > 0);
      return HttpResponse.json(Object.fromEntries(todos));
    }),
    http.put(`${api}/votos/:id/:tipo`, async ({ params, request }) => {
      await esperar();
      if (situacao === 'erro') return HttpResponse.json({ erro: 'erro simulado' }, { status: 500 });
      const [id, tipo] = [String(params.id), params.tipo as Voto];
      const ideia = dados.find((i) => i.slug === id);
      if (!ideia) return HttpResponse.json({ erro: 'ideia desconhecida' }, { status: 404 });
      if (!tiposDeVoto(ideia.status).includes(tipo)) return HttpResponse.json({ erro: 'votação encerrada' }, { status: 409 });

      const { visitante, ativo } = (await request.json()) as { visitante: string; ativo: boolean };
      votos[ativo ? 'add' : 'delete'](`${id}:${tipo}:${visitante}`);
      guardar?.setItem(CHAVE, JSON.stringify([...votos]));
      return HttpResponse.json(contar(id));
    }),
  ];
}
