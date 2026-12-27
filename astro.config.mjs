import { defineConfig } from 'astro/config';
import { desenhar } from './ferramentas/desenhar/integracao.mjs';
import { api } from './ferramentas/github/integracao.mjs';
import { seguranca } from './ferramentas/seguranca.mjs';
import { SITE } from './src/lib/endereco.ts';

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  server: { port: 4391 },
  devToolbar: { enabled: false },
  integrations: [desenhar(), api(), seguranca()],
});
