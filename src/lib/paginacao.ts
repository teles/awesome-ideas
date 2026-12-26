export const POR_PAGINA = 9;

export const totalDePaginas = (itens: number) => Math.max(1, Math.ceil(itens / POR_PAGINA));

/** Primeira, última e vizinhas da atual. `null` marca um salto. */
export function paginasVisiveis(atual: number, total: number): (number | null)[] {
  const numeros = [...new Set([1, atual - 1, atual, atual + 1, total])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  return numeros.flatMap((n, i) => {
    const salto = i ? n - numeros[i - 1] : 1;
    return salto === 1 ? [n] : salto === 2 ? [n - 1, n] : [null, n];
  });
}
