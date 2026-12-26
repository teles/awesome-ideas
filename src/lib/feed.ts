import { escolherDoDia, hojeEmSaoPaulo, INICIO } from './dia';
import { dataPorExtenso, rotas, textos } from './i18n';
import { desenhadas, type Ideia, type Idioma } from './ideias';

const DIA = 86_400_000;
export const xml = (corpo: string, tipo = 'application/xml') => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${corpo}`, { headers: { 'Content-Type': `${tipo}; charset=utf-8` } });
export const limpar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** As ideias do dia mais recentes, da de hoje para trás. */
export function ultimosDias(hoje = hojeEmSaoPaulo(), quantos = 20): { dia: number; ideia: Ideia }[] {
  const abertas = desenhadas.filter((i) => i.status === 'aberta');
  const dias = Math.min(quantos, Math.round((hoje - INICIO) / DIA) + 1);
  return Array.from({ length: Math.max(0, dias) }, (_, n) => ({ dia: hoje - n * DIA, ideia: escolherDoDia(abertas, hoje - n * DIA) }));
}

export function montarFeed(idioma: Idioma, site: URL, dias = ultimosDias()) {
  const t = textos[idioma];
  const url = (caminho: string) => limpar(new URL(caminho, site).href);
  const itens = dias.map(({ dia, ideia }) => {
    const { nome, descricao } = ideia.textos[idioma];
    const pagina = rotas.ideia(idioma, ideia);
    // Meia-noite em São Paulo é 3h em UTC. O guid leva a data, porque a mesma ideia volta em outro dia.
    return `<item><title>${limpar(nome)}</title><link>${url(pagina)}</link><guid isPermaLink="false">${new Date(dia).toISOString().slice(0, 10)}-${ideia.id}</guid><pubDate>${new Date(dia + 3 * 3_600_000).toUTCString()}</pubDate><description>${limpar(`<p><img src="${new URL(rotas.imagem(idioma, ideia), site).href}" alt="" width="600"></p><p>${limpar(descricao)}</p><p>${t.dia}, ${dataPorExtenso(idioma, dia)}. ${t.ideiaDe} ${limpar(ideia.autor.nome)}.</p>`)}</description></item>`;
  });
  return `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${t.site}: ${limpar(t.dia)}</title><link>${url(rotas.dia(idioma))}</link><description>${limpar(t.sobre)}</description><language>${idioma === 'pt' ? 'pt-BR' : 'en'}</language><atom:link href="${url(rotas.feed(idioma))}" rel="self" type="application/rss+xml"/>\n${itens.join('\n')}\n</channel></rss>\n`;
}

export function montarMapa(site: URL, ideias: Ideia[]) {
  const paginas = [rotas.dia, rotas.todas, rotas.mandar, rotas.sobre, rotas.privacidade, ...ideias.map((i) => (l: Idioma) => rotas.ideia(l, i))];
  const url = (caminho: string) => new URL(caminho, site).href;
  const linhas = paginas.flatMap((rota) => {
    const pares = `<xhtml:link rel="alternate" hreflang="en" href="${url(rota('en'))}"/><xhtml:link rel="alternate" hreflang="pt-BR" href="${url(rota('pt'))}"/><xhtml:link rel="alternate" hreflang="x-default" href="${url(rota('en'))}"/>`;
    return (['en', 'pt'] as const).map((l) => `<url><loc>${url(rota(l))}</loc>${pares}</url>`);
  });
  return `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${linhas.join('\n')}\n</urlset>\n`;
}
