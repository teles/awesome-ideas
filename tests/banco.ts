import { readFileSync } from 'node:fs';
import type { Env } from '../api/index';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
export const ORIGEM = 'https://ideias.teles.dev.br';

/** Ambiente da API com um banco vazio em memória. */
export function criarAmbiente(limite = { liberado: true }): Env {
  const banco = new DatabaseSync(':memory:');
  banco.exec(readFileSync('api/migrations/0001_votos.sql', 'utf8'));
  const preparar = (sql: string, valores: string[] = []): any => ({
    bind: (...v: string[]) => preparar(sql, v),
    run: async () => banco.prepare(sql).run(...valores),
    all: async () => ({ results: banco.prepare(sql).all(...valores) }),
  });
  return { DB: { prepare: (sql) => preparar(sql) }, LIMITE: { limit: async () => ({ success: limite.liberado }) }, ORIGENS: ORIGEM };
}
