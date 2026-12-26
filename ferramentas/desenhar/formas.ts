export type Forma =
  | { tipo: 'traco' | 'mancha'; d: string }
  | { tipo: 'ponto' | 'circulo'; cx: number; cy: number; r: number };

const CAMINHO = /^[Mm][MmLlHhVvCcSsQqTtAaZz\d\s,.+-]*$/;
const atributo = (tag: string, nome: string) => tag.match(new RegExp(`\\s${nome}="([^"]*)"`))?.[1];

/** Lê os doodles do site. Recusa o que não saberia gravar de volta. */
export function lerFormas(svg: string): Forma[] {
  return [...svg.matchAll(/<(\w+)(\s[^>]*)?\/?>/g)].filter((m) => m[1] !== 'svg').map(([tag, nome]) => {
    const classe = atributo(tag, 'class');
    if (nome === 'path') return { tipo: classe === 'd' ? 'mancha' : 'traco', d: atributo(tag, 'd') ?? '' } as Forma;
    if (nome === 'circle' && classe !== 'd')
      return { tipo: classe === 'p' ? 'ponto' : 'circulo', cx: Number(atributo(tag, 'cx')), cy: Number(atributo(tag, 'cy')), r: Number(atributo(tag, 'r')) } as Forma;
    throw new Error(`forma desconhecida no doodle: ${tag}`);
  });
}

export function marcar(f: Forma): string {
  if ('d' in f) {
    if (!CAMINHO.test(f.d)) throw new Error('traço inválido');
    return `<path${f.tipo === 'mancha' ? ' class="d"' : ''} d="${f.d}"/>`;
  }
  if (![f.cx, f.cy, f.r].every(Number.isFinite)) throw new Error('ponto inválido');
  return `<circle${f.tipo === 'ponto' ? ' class="p"' : ''} cx="${f.cx}" cy="${f.cy}" r="${f.r}"/>`;
}

export const montarSvg = (formas: Forma[]) =>
  `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">\n${formas.map(marcar).join('\n')}\n</svg>\n`;

/** As manchas ficam atrás dos traços, como em uma impressão de duas cores. */
export function acrescentar(formas: Forma[], nova: Forma): Forma[] {
  if (nova.tipo !== 'mancha') return [...formas, nova];
  const onde = formas.findLastIndex((f) => f.tipo === 'mancha') + 1;
  return [...formas.slice(0, onde), nova, ...formas.slice(onde)];
}
