import cores from 'dictionary-of-colour-combinations';
import { contraste, PAPEL, TINTA, type EscolhaWada } from '../../src/lib/cores';

export interface Combinacao { numero: number; cores: number; opcoes: EscolhaWada[] }

export const legivel = (fundo: string, traco: string) =>
  contraste(fundo, traco) >= 3 && Math.max(contraste(fundo, TINTA), contraste(fundo, PAPEL)) >= 4.5;

/** Combinações do Wada que passam no contraste, com os papéis possíveis de cada cor, do melhor para o pior. */
export function combinacoes(): Combinacao[] {
  const porNumero = new Map<number, { name: string; hex: string }[]>();
  for (const cor of cores) for (const n of cor.combinations) porNumero.set(n, [...(porNumero.get(n) ?? []), cor]);

  return [...porNumero].sort(([a], [b]) => a - b).map(([numero, lista]) => {
    const opcoes: (EscolhaWada & { nota: number })[] = [];
    for (const fundo of lista) for (const traco of lista) {
      if (fundo === traco || !legivel(fundo.hex, traco.hex)) continue;
      const base = { combinacao: numero, fundo: fundo.name, traco: traco.name };
      const nota = Math.min(contraste(fundo.hex, traco.hex), 7);
      const detalhes = lista.filter((c) => c !== fundo && c !== traco);
      if (!detalhes.length) opcoes.push({ ...base, nota });
      for (const d of detalhes) {
        const outro = detalhes.find((c) => c !== d);
        const destaque = 4 * Math.min(contraste(d.hex, fundo.hex), contraste(d.hex, traco.hex), 2);
        opcoes.push({ ...base, detalhe: d.name, ...(outro && { detalhe2: outro.name }), nota: nota + destaque });
      }
    }
    return { numero, cores: lista.length, opcoes: opcoes.sort((a, b) => b.nota - a.nota).map(({ nota, ...o }) => o) };
  }).filter((c) => c.opcoes.length);
}
