import { defineConfig } from 'astro/config';
import { msw } from 'msw/vite';

export default defineConfig({
  site: 'https://ideias.teles.dev.br',
  trailingSlash: 'always',
  server: { port: 4391 }, // a API local só aceita esta origem
  devToolbar: { enabled: false },
  vite: { plugins: [msw()] },
});
