/** Imagem que aparece quando alguém compartilha uma página: 1200 x 630, com o desenho e as cores da ideia. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { decompress } from 'wawoff2';
import { SITE } from './endereco';
import { textos } from './i18n';
import type { Ideia, Idioma } from './ideias';

const [PAGINA, TINTA, SUAVE] = ['#f8f7f4', '#1c1a17', '#5e5951'];
const MARCA = 'Awesome Ideas';
const buscar = createRequire(import.meta.url);
const FONTES = [['shantell-sans', 700, 'mao'], ['atkinson-hyperlegible-next', 400, 'leitura'], ['atkinson-hyperlegible-next', 600, 'leitura']] as const;
async function carregar() {
  const prontas = [];
  // Uma por vez: o conversor usa a mesma memória em todas e, em paralelo, uma estragaria a outra.
  for (const [pacote, weight, name] of FONTES) for (const alfabeto of ['latin', 'latin-ext'])
    prontas.push({ name, weight, style: 'normal' as const, data: Buffer.from(await decompress(readFileSync(buscar.resolve(`@fontsource/${pacote}/files/${pacote}-${alfabeto}-${weight}-normal.woff2`)))) });
  return prontas;
}
let fontes: ReturnType<typeof carregar> | undefined;

/** O desenho sozinho, com as cores escritas nele. */
export function desenhoColorido({ doodle, paleta: p }: Ideia) {
  const [c1, c2] = [p.traco.hex, p.detalhe?.hex ?? 'none'];
  const c3 = p.detalhe2?.hex ?? c2;
  const css = `path,circle{stroke:${c1}}.c2{stroke:${c2}}.c3{stroke:${c3}}.d{fill:${c2};stroke:none}.p{fill:${c1};stroke:none}.d.c1,.p.c1{fill:${c1}}.d.c2,.p.c2{fill:${c2}}.d.c3,.p.c3{fill:${c3}}`;
  return doodle!.replace(/<svg([^>]*)>/, `<svg$1 width="200" height="160" fill="none" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"><style>${css}</style>`);
}

type No = { type: string; props: Record<string, unknown> };
const no = (type: string, style: object, children?: unknown, resto = {}): No => ({ type, props: { style: { display: 'flex', ...style }, children, ...resto } });
const encurtar = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`);

function montar(nome: string, descricao: string, rodape: string, fundo: string, cor: string, suave: string, desenho?: string) {
  const largo = !desenho;
  const tamanho = nome.length > 34 ? 60 : nome.length > 18 ? 76 : largo ? 108 : 88;
  return no('div', { boxSizing: 'border-box', width: 1200, height: 630, padding: '64px 72px', background: fundo, color: cor, fontFamily: 'leitura', alignItems: 'center', gap: 56 }, [
    desenho && no('img', { width: 470, height: 376, flexShrink: 0 }, undefined, { src: `data:image/svg+xml;base64,${Buffer.from(desenho).toString('base64')}`, width: 470, height: 376 }),
    no('div', { flexDirection: 'column', flex: 1, minWidth: 0, height: '100%', justifyContent: 'space-between' }, [
      no('div', { fontFamily: 'mao', fontSize: 32 }, nome === MARCA ? ' ' : MARCA),
      no('div', { flexDirection: 'column', gap: 24 }, [
        no('div', { fontFamily: 'mao', fontSize: tamanho, lineHeight: 1.08 }, nome),
        no('div', { fontSize: largo ? 38 : 34, lineHeight: 1.35 }, encurtar(descricao, largo ? 190 : 130)),
      ]),
      no('div', { fontSize: 28, fontWeight: 600, color: suave }, rodape),
    ]),
  ].filter(Boolean));
}
async function png(arvore: No) {
  const svg = await satori(arvore as never, { width: 1200, height: 630, fonts: await (fontes ??= carregar()) });
  const dados = new Uint8Array(new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng());
  return new Response(dados, { headers: { 'Content-Type': 'image/png' } });
}

export function imagemDaIdeia(i: Ideia, idioma: Idioma) {
  const [t, { nome, descricao }] = [textos[idioma], i.textos[idioma]];
  const rodape = `${t.tipos[i.tipo]} ${t.por} ${i.autor.nome}`;
  return i.doodle ? png(montar(nome, descricao, rodape, i.paleta.fundo.hex, i.paleta.texto, i.paleta.texto, desenhoColorido(i))) : png(montar(nome, descricao, rodape, PAGINA, TINTA, SUAVE));
}
/** Para as páginas que não são de uma ideia só. O desenho é o de uma ideia conhecida. */
export const imagemDoSite = (idioma: Idioma, i: Ideia) =>
  png(montar(MARCA, textos[idioma].sobre, new URL(SITE).host, i.paleta.fundo.hex, i.paleta.texto, i.paleta.texto, desenhoColorido(i)));
