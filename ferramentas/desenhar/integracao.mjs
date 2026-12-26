/** Liga a página /desenhar/ só no `astro dev`. Nada disto entra no site publicado. */
export function desenhar() {
  return {
    name: 'desenhar',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, updateConfig }) => {
        if (command !== 'dev') return;
        injectRoute({ pattern: '/desenhar', entrypoint: './ferramentas/desenhar/Pagina.astro' });
        updateConfig({ vite: { plugins: [gravador] } });
      },
    },
  };
}

const gravador = {
  name: 'desenhar:gravador',
  configureServer(servidor) {
    servidor.middlewares.use('/__desenhar', async (req, res) => {
      const responder = (status, corpo) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(corpo));
      };
      // Só a própria página pode gravar: outro site aberto no navegador não passa daqui.
      const origem = req.headers.origin ? new URL(req.headers.origin).host : null;
      if (req.method !== 'POST' || origem !== req.headers.host) return responder(403, { erro: 'pedido recusado' });
      try {
        let texto = '';
        for await (const parte of req) texto += parte;
        const { salvar } = await servidor.ssrLoadModule('/ferramentas/desenhar/salvar.ts');
        responder(200, salvar(JSON.parse(texto), servidor.config.root));
      } catch (e) {
        responder(400, { erro: e instanceof Error ? e.message : String(e) });
      }
    });
  },
};
