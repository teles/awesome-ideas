import { renameSync, rmdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import { desenhar } from './ferramentas/desenhar/integracao.mjs';
import { api } from './ferramentas/github/integracao.mjs';
import { seguranca } from './ferramentas/seguranca.mjs';
import { SITE } from './src/lib/endereco.ts';

/** A Cloudflare mostra o 404.html mais próximo do endereço pedido, e o Astro só cria o da raiz. */
const naoAchou = {
  name: 'nao-achou',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const pasta = fileURLToPath(new URL('pt-br/', dir));
      renameSync(`${pasta}404/index.html`, `${pasta}404.html`);
      rmdirSync(`${pasta}404`);
    },
  },
};

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  server: { port: 4391 },
  devToolbar: { enabled: false },
  integrations: [desenhar(), api(), naoAchou, seguranca()],
});
