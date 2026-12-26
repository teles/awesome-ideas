import { readFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import type { Idioma } from './ideias';
import { rotas, textos } from './i18n';

const LARANJA = '#fcb315';
export const ICONES = {
  'icon-192': { lado: 192 }, 'icon-512': { lado: 512 },
  /** O Android recorta este na forma que quiser: o fundo vai até a borda e o desenho fica no centro. */
  'icon-maskable': { lado: 512, escala: 0.72 },
  /** O iPhone arredonda os cantos sozinho. */
  'apple-touch-icon': { lado: 180, escala: 0.88 },
} satisfies Record<string, { lado: number; escala?: number }>;

/** Todos os ícones saem do favicon. */
export function desenharIcone({ lado, escala }: { lado: number; escala?: number }) {
  let svg = readFileSync('public/favicon.svg', 'utf8');
  if (escala) svg = svg.replace(' rx="16"', '').replace(/(<rect[^>]*>)(.*)<\/svg>/s, `$1<g transform="translate(32 32) scale(${escala}) translate(-32 -33)">$2</g></svg>`);
  return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: lado } }).render().asPng());
}

export function montarManifesto(l: Idioma) {
  const t = textos[l];
  const icone = (nome: keyof typeof ICONES, purpose: string) => ({ src: `/icons/${nome}.png`, sizes: `${ICONES[nome].lado}x${ICONES[nome].lado}`, type: 'image/png', purpose });
  return {
    id: rotas.dia(l), name: t.site, short_name: t.site, description: t.sobre, lang: l === 'pt' ? 'pt-BR' : 'en',
    start_url: rotas.dia(l), scope: rotas.dia('en'), display: 'standalone', background_color: LARANJA, theme_color: LARANJA,
    icons: [icone('icon-192', 'any'), icone('icon-512', 'any'), icone('icon-maskable', 'maskable')],
    shortcuts: ([[t.dia, rotas.dia], [t.todas, rotas.todas], [t.menuMandar, rotas.mandar]] as const).map(([name, rota]) => ({ name, url: rota(l), icons: [icone('icon-192', 'any')] })),
  };
}
export const responderManifesto = (l: Idioma) => new Response(JSON.stringify(montarManifesto(l)), { headers: { 'Content-Type': 'application/manifest+json' } });
