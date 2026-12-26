import { defineConfig } from 'astro/config';
import { msw } from 'msw/vite';
import { desenhar } from './ferramentas/desenhar/integracao.mjs';

export default defineConfig({
  site: 'https://ideias.teles.dev.br',
  trailingSlash: 'always',
  server: { port: 4391 }, // a API local só aceita esta origem
  devToolbar: { enabled: false },
  integrations: [desenhar()],
  vite: { plugins: [msw()] },
});
