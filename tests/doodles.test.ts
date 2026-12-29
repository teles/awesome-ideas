import { expect, it } from 'vitest';
import { muralDeDoodles, PRIMEIROS, svgPronto } from '../src/lib/doodles';
import { ativas, temDesenho } from '../src/lib/ideias';
import { montarPedido } from '../src/lib/pedido';

it('o mural tem todos os desenhos das ideias ativas, uma vez cada', () => {
  expect(muralDeDoodles.map((i) => i.id).sort()).toEqual(ativas.filter(temDesenho).map((i) => i.id).sort());
});
it('não repete a cor de fundo ao lado nem acima na abertura', () => {
  muralDeDoodles.slice(0, PRIMEIROS).forEach((i, n, l) => { for (const v of [1, 3, 6]) if (l[n - v]) expect(l[n - v].paleta.fundo.hex, i.id).not.toBe(i.paleta.fundo.hex); });
});
it('o SVG para baixar tem fundo e não leva estilos nem classes', () => {
  for (const i of muralDeDoodles) {
    const svg = svgPronto(i);
    expect(svg).toContain(`<rect width="200" height="160" fill="${i.paleta.fundo.hex}"`);
    expect(svg, i.id).not.toMatch(/<style|class=|undefined|NaN/);
    expect(svg.match(/<(path|circle)/g)).toHaveLength(i.doodle!.match(/<(path|circle)/g)!.length);
  }
});
it('o pedido do painel sai em uma linha, só com o que a pessoa escolheu', () => {
  const t = { comando: '/awesome-doodles', exemplo: 'um podcast para dormir', semRosto: 'sem rosto', paleta: 'paleta' };
  expect(montarPedido({ ideia: '', semRosto: false, paleta: '' }, t)).toBe('/awesome-doodles um podcast para dormir');
  expect(montarPedido({ ideia: '  um app\n de receitas. ', semRosto: true, paleta: '303' }, t)).toBe('/awesome-doodles um app de receitas, sem rosto, paleta 303');
});
