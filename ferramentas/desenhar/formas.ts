/** 1 é a cor do traço; 2 e 3 são as de detalhe. */
export type NumeroCor = 1 | 2 | 3;
export type Forma = { cor?: NumeroCor } & (
  | { tipo: 'traco' | 'mancha'; d: string }
  | { tipo: 'ponto' | 'circulo'; cx: number; cy: number; r: number });

const corPadrao = (tipo: Forma['tipo']): NumeroCor => (tipo === 'mancha' ? 2 : 1);
export const corDe = (f: Forma): NumeroCor => f.cor ?? corPadrao(f.tipo);

const CAMINHO = /^[Mm][MmLlHhVvCcSsQqTtAaZz\d\s,.+-]*$/;
const atributo = (tag: string, nome: string) => tag.match(new RegExp(`\\s${nome}="([^"]*)"`))?.[1];

/** Lê os doodles do site. Recusa o que não saberia gravar de volta. */
export function lerFormas(svg: string): Forma[] {
  return [...svg.matchAll(/<(\w+)(\s[^>]*)?\/?>/g)].filter((m) => m[1] !== 'svg').map(([tag, nome]) => {
    const classes = atributo(tag, 'class')?.split(' ') ?? [];
    const classe = classes.find((c) => c === 'd' || c === 'p');
    const cor = classes.find((c) => /^c[123]$/.test(c));
    const extra = cor ? { cor: Number(cor[1]) } : {};
    if (nome === 'path') return { tipo: classe === 'd' ? 'mancha' : 'traco', d: atributo(tag, 'd') ?? '', ...extra } as Forma;
    if (nome === 'circle' && classe !== 'd')
      return { tipo: classe === 'p' ? 'ponto' : 'circulo', cx: Number(atributo(tag, 'cx')), cy: Number(atributo(tag, 'cy')), r: Number(atributo(tag, 'r')), ...extra } as Forma;
    throw new Error(`forma desconhecida no doodle: ${tag}`);
  });
}

export function marcar(f: Forma): string {
  if (![1, 2, 3].includes(corDe(f))) throw new Error('cor inválida');
  const forma = { traco: '', mancha: 'd', ponto: 'p', circulo: '' }[f.tipo];
  const classes = [forma, corDe(f) === corPadrao(f.tipo) ? '' : `c${corDe(f)}`].filter(Boolean).join(' ');
  const classe = classes && ` class="${classes}"`;
  if ('d' in f) {
    if (!CAMINHO.test(f.d)) throw new Error('traço inválido');
    return `<path${classe} d="${f.d}"/>`;
  }
  if (![f.cx, f.cy, f.r].every(Number.isFinite)) throw new Error('ponto inválido');
  return `<circle${classe} cx="${f.cx}" cy="${f.cy}" r="${f.r}"/>`;
}

export const montarSvg = (formas: Forma[]) =>
  `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">\n${formas.map(marcar).join('\n')}\n</svg>\n`;

/** As manchas ficam atrás dos traços, como em uma impressão de duas cores. */
export function acrescentar(formas: Forma[], nova: Forma): Forma[] {
  if (nova.tipo !== 'mancha') return [...formas, nova];
  const onde = formas.findLastIndex((f) => f.tipo === 'mancha') + 1;
  return [...formas.slice(0, onde), nova, ...formas.slice(onde)];
}
