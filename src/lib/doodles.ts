import { corDe, ESPESSURA, lerFormas } from './formas';
import { ativas, desenhadas, type Ideia } from './ideias';

/** Quantos aparecem antes de "Ver todos". */
export const PRIMEIROS = 24;
/** Os que abrem o mural, escolhidos a dedo. */
const ABERTURA = ['meow', 'fresh-bread', 'slow-down', 'remind-me-when', 'good-idea', 'extinction-project', 'delivery-tracking', 'before-8am', 'similar-synopses', 'quick-one', 'we-are-mothers', 'movie-magnifier', 'piggy-bank', 'smartflower', 'name-the-color', 'edit-history', 'same-or-opposite', 'chocolate-recipes', 'rooster-alarm', 'pomodoro-lamp', 'canivetejs', 'astronever', 'pairmodoro', 'pet-doctor'];

const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16));
const distancia = (a: Ideia, b: Ideia) => { const [x, y] = [a, b].map((i) => rgb(i.paleta.fundo.hex)); return Math.hypot(...x.map((v, n) => v - y[n])); };

/** Evita fundos parecidos ao lado e acima, com 6 colunas (computador) ou 3 (celular). */
function espalhar(ideias: Ideia[], antes: Ideia[] = []): Ideia[] {
  const saida = [...antes], restam = [...ideias];
  while (restam.length) {
    const vizinhas = [1, 3, 6].flatMap((n) => saida.at(-n) ?? []);
    const folgas = restam.map((i) => Math.min(...vizinhas.map((v) => distancia(i, v))));
    const boa = folgas.findIndex((f) => f > 90);
    saida.push(...restam.splice(boa < 0 ? folgas.indexOf(Math.max(...folgas)) : boa, 1));
  }
  return saida;
}

/** As arquivadas ficam de fora: não têm cores. */
const comCores = desenhadas.filter((i) => ativas.includes(i));
const abertura = ABERTURA.flatMap((id) => comCores.find((i) => i.id === id) ?? []);
export const muralDeDoodles = espalhar(comCores.filter((i) => !abertura.includes(i)), espalhar(abertura));

/** O arquivo para baixar: com fundo e sem <style>, que mudaria os outros desenhos da página onde fosse colado. */
export function svgPronto({ doodle, paleta: p }: Ideia) {
  const detalhe = p.detalhe?.hex ?? p.traco.hex;
  const cores = { 1: p.traco.hex, 2: detalhe, 3: p.detalhe2?.hex ?? detalhe };
  const formas = lerFormas(doodle!).map((f) => {
    const cor = cores[corDe(f)];
    const cheia = f.tipo === 'mancha' || f.tipo === 'ponto' ? ` fill="${cor}" stroke="none"` : cor === cores[1] ? '' : ` stroke="${cor}"`;
    if ('d' in f) return `<path${cheia}${f.tipo === 'traco' && f.espessura ? ` stroke-width="${f.espessura}"` : ''} d="${f.d}"/>`;
    return `<circle${cheia} cx="${f.cx}" cy="${f.cy}" r="${f.r}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" fill="none" stroke="${cores[1]}" stroke-width="${ESPESSURA}" stroke-linecap="round" stroke-linejoin="round">\n<rect width="200" height="160" fill="${p.fundo.hex}" stroke="none"/>\n${formas.join('\n')}\n</svg>\n`;
}
