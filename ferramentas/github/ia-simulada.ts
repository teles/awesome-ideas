import { lista } from '../../src/lib/lista';
import { codificar, criarBase, prepararTexto } from '../../src/lib/semelhanca';

/** Uma IA de mentira para o `npm run dev` e os testes: aproxima textos que dividem palavras, sem entender o significado. */
const DIMS = 4096;
export function vetorFalso(texto: string) {
  const v = Array<number>(DIMS).fill(0);
  for (const p of texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/\p{L}{4,}/gu) ?? []) v[[...p.slice(0, 5)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % DIMS, 7)]++;
  return v;
}
export const iaSimulada = () => ({
  AI: { run: async (_: string, { text }: { text: string[] }) => ({ data: text.map(vetorFalso) }) },
  ASSETS: { fetch: async () => new Response(codificar(criarBase(lista.map((i) => i.slug), (['pt', 'en'] as const).map((l) => lista.map((i) => vetorFalso(prepararTexto(i[l].nome, i[l].texto)))))) as BodyInit) },
});
