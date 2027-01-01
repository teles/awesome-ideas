import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

/** O que a publicação roda direto no Node, sem passar pelo Vitest nem pelo Astro. */
const FERRAMENTAS = ['lista/montar.ts', 'lista/trava.ts', 'lista/parecidas.ts', 'github/aprovar.ts', 'github/avisar-publicadas.ts', 'github/avisar-parecidas.ts', 'github/rascunhar.ts'];

// O Node só apaga os tipos do TypeScript. O que precisa de tradução, como um campo declarado no construtor, passa nos outros testes e quebra na publicação.
it.each(FERRAMENTAS)('o Node carrega %s como está', (arquivo) => {
  const saida = execFileSync(process.execPath, ['--input-type=module', '-e', `await import('./ferramentas/${arquivo}'); console.log('carregou');`], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  expect(saida.trim()).toBe('carregou');
});
