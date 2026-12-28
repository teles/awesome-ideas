/** Dados abertos: arquivos JSON prontos, com links em HAL (`_links` e `_embedded`), para outras pessoas usarem. */
import { ASSUNTOS } from './assuntos';
import { hojeEmSaoPaulo, porExtenso } from './dia';
import { paraEndereco } from './filtros';
import { rotas } from './i18n';
import { ativas, ideiaDoDia, parecidas, recentes, type Ideia } from './ideias';

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
/** Textos enviados antes de a lista ter licença, à espera do ok de quem escreveu. Veja LICENCAS.md, na main. */
export const FORA_DA_CC0 = ['project-16-00', 'extinction-project', 'youtube-player', 'hairdresser-project', 'delivery-tracking', 'no-more-badges', 'food-maps', 'noelfunding', 'dengue-map', 'telegram-developers-groups'];
export const CAMINHOS = { todas: '/ideas.json', assuntos: '/tags.json', hoje: '/today.json', ideia: (i: Ideia) => `/ideas/${i.id}.json`, desenho: (i: Ideia) => `/drawings/${i.id}.svg` };

export interface Curtidas { em: string; totais: Record<string, number> }
/** Foto das curtidas no momento da publicação. Sem ela, o resto dos dados sai do mesmo jeito. */
export const buscarCurtidas = async (endereco = process.env.CURTIDAS_URL): Promise<Curtidas | null> => {
  if (!endereco) return null;
  try {
    const r = await fetch(endereco, { signal: AbortSignal.timeout(10_000) });
    const { totals } = (await r.json()) as { totals?: Record<string, number> };
    return r.ok && totals ? { em: new Date().toISOString(), totais: totals } : null;
  } catch { return null; }
};
let guardadas: ReturnType<typeof buscarCurtidas> | undefined;
export const curtidas = () => (guardadas ??= buscarCurtidas());

export function resumo(i: Ideia, site: URL) {
  const link = (caminho: string) => ({ href: new URL(caminho, site).href });
  return {
    id: i.discussao, slug: i.id, name: { en: i.textos.en.nome, 'pt-BR': i.textos.pt.nome }, description: { en: i.textos.en.descricao, 'pt-BR': i.textos.pt.descricao },
    type: paraEndereco(i.tipo), tags: i.assuntos, status: paraEndereco(i.status), hasDrawing: !!i.doodle,
    _links: { self: link(CAMINHOS.ideia(i)), page: link(rotas.ideia('en', i)) },
  };
}

export function completa(i: Ideia, site: URL, votos: Curtidas | null = null) {
  const link = (caminho: string) => ({ href: new URL(caminho, site).href });
  const { _links, ...dados } = resumo(i, site);
  const n = recentes.indexOf(i);
  const [mais, menos] = [recentes[n - 1], recentes[n + 1]];
  const { paleta: p } = i;
  return {
    ...dados, ...(i.tamanho && { size: paraEndereco(String(i.tamanho)) }), author: { name: i.autor.nome, ...(i.autor.link && { url: i.autor.link }) },
    ...(p.combinacao && { colors: { combination: p.combinacao, background: p.fundo.hex, stroke: p.traco.hex, text: p.texto, details: [p.detalhe, p.detalhe2].flatMap((c) => (c ? [c.hex] : [])) } }),
    ...(i.desenhista && { illustrator: { name: i.desenhista.nome, ...(i.desenhista.link && { url: i.desenhista.link }) } }),
    ...(i.feitoPor && { builder: { name: i.feitoPor.nome, ...(i.feitoPor.link && { url: i.feitoPor.link }) } }),
    ...(votos && { likes: { total: votos.totais[i.id] ?? 0, countedAt: votos.em } }),
    _links: {
      ..._links, collection: link(CAMINHOS.todas),
      alternate: [{ ...link(rotas.ideia('en', i)), hreflang: 'en' }, { ...link(rotas.ideia('pt', i)), hreflang: 'pt-BR' }],
      image: [{ ...link(rotas.imagem('en', i)), hreflang: 'en' }, { ...link(rotas.imagem('pt', i)), hreflang: 'pt-BR' }],
      ...(i.discussao && { discussion: { href: `https://github.com/teles/awesome-ideas/discussions/${i.discussao}` } }),
      ...(i.doodle && { drawing: { ...link(CAMINHOS.desenho(i)), type: 'image/svg+xml', license: 'CC0-1.0' } }),
      ...(i.projeto && { project: { href: i.projeto } }),
      ...(!FORA_DA_CC0.includes(i.id) && { license: { href: CC0, title: 'CC0-1.0' } }),
      related: parecidas(i).map((p) => ({ ...link(CAMINHOS.ideia(p)), title: p.textos.en.nome })),
      ...(mais && { prev: link(CAMINHOS.ideia(mais)) }), ...(menos && { next: link(CAMINHOS.ideia(menos)) }),
    },
  };
}

export const colecao = (site: URL) => ({
  total: recentes.length,
  _links: {
    self: { href: new URL(CAMINHOS.todas, site).href }, today: { href: new URL(CAMINHOS.hoje, site).href }, tags: { href: new URL(CAMINHOS.assuntos, site).href },
    about: { href: 'https://github.com/teles/awesome-ideas/blob/site/CONTRIBUTING.md#dados-abertos' }, license: { href: 'https://github.com/teles/awesome-ideas/blob/main/LICENCAS.md' },
  },
  _embedded: { ideas: recentes.map((i) => resumo(i, site)) },
});

/** Os nomes dos assuntos nos dois idiomas. `total` conta como o site: sem as arquivadas. */
export const assuntos = (site: URL) => ({
  _links: { self: { href: new URL(CAMINHOS.assuntos, site).href }, collection: { href: new URL(CAMINHOS.todas, site).href } },
  tags: Object.entries(ASSUNTOS).map(([id, [pt, en]]) => ({ id, name: { en, 'pt-BR': pt }, total: ativas.filter((i) => i.assuntos.includes(id)).length, _links: { page: { href: new URL(rotas.doAssunto('en', id), site).href } } })),
});

export function doDia(site: URL, votos: Curtidas | null = null, hoje = hojeEmSaoPaulo()) {
  const ideia = completa(ideiaDoDia(hoje), site, votos);
  return { date: porExtenso(hoje), ...ideia, _links: { ...ideia._links, self: { href: new URL(CAMINHOS.hoje, site).href }, canonical: ideia._links.self } };
}
export const json = (dados: unknown) => new Response(`${JSON.stringify(dados)}\n`, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
