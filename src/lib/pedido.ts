export interface Escolhas { ideia: string; paleta: string }

/** O texto que a pessoa cola no agente, em uma linha só. */
export function montarPedido({ ideia, paleta }: Escolhas, t: Record<'comando' | 'exemplo' | 'paleta', string>) {
  const limpa = ideia.replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '') || t.exemplo;
  return `${t.comando} ${limpa}${paleta && `, ${t.paleta} ${paleta}`}`;
}
