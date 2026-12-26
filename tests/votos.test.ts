import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import api, { type Env } from '../api/index';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const ORIGEM = 'https://ideias.teles.dev.br';
const ana = '11111111-1111-4111-8111-111111111111';
const bia = '22222222-2222-4222-8222-222222222222';
let env: Env;
let liberado: boolean;

beforeEach(() => {
  const banco = new DatabaseSync(':memory:');
  banco.exec(readFileSync('api/migrations/0001_votos.sql', 'utf8'));
  const preparar = (sql: string, valores: string[] = []): any => ({
    bind: (...v: string[]) => preparar(sql, v),
    run: async () => banco.prepare(sql).run(...valores),
    all: async () => ({ results: banco.prepare(sql).all(...valores) }),
  });
  liberado = true;
  env = { DB: { prepare: (sql) => preparar(sql) }, LIMITE: { limit: async () => ({ success: liberado }) }, ORIGENS: ORIGEM };
});

const votar = (caminho: string, corpo: unknown, origem = ORIGEM) =>
  api.fetch(new Request(`https://api.test/votos/${caminho}`, { method: 'PUT', headers: { Origin: origem }, body: JSON.stringify(corpo) }), env);

describe('api de votos', () => {
  it('conta uma vez por visitante e permite desfazer', async () => {
    await votar('miau/usaria', { visitante: ana, ativo: true });
    await votar('miau/usaria', { visitante: ana, ativo: true });
    await votar('miau/faria', { visitante: ana, ativo: true });
    expect(await (await votar('miau/usaria', { visitante: bia, ativo: true })).json()).toEqual({ usaria: 2, faria: 1 });
    expect(await (await votar('miau/usaria', { visitante: ana, ativo: false })).json()).toEqual({ usaria: 1, faria: 1 });
    const todos = await api.fetch(new Request('https://api.test/votos'), env);
    expect(await todos.json()).toEqual({ miau: { usaria: 1, faria: 1 } });
  });
  it.each([
    ['nao-existe/usaria', 404], ['vuejs-styleguide/usaria', 409], ['pairmodoro/faria', 409], ['pairmodoro/usaria', 200], ['miau/outro', 404],
  ])('%s responde %i', async (caminho, status) => {
    expect((await votar(caminho, { visitante: ana, ativo: true })).status).toBe(status);
  });
  it('recusa outra origem, corpo inválido e excesso', async () => {
    expect((await votar('miau/usaria', { visitante: ana, ativo: true }, 'https://outro.site')).status).toBe(403);
    expect((await votar('miau/usaria', { visitante: 'x', ativo: true })).status).toBe(400);
    expect((await votar('miau/usaria', null)).status).toBe(400);
    liberado = false;
    expect((await votar('miau/usaria', { visitante: ana, ativo: true })).status).toBe(429);
  });
});
