export interface Escolhas { ideia: string; semRosto: boolean; paleta: string }

/** O texto que a pessoa cola no agente, em uma linha só. */
export function montarPedido({ ideia, semRosto, paleta }: Escolhas, t: Record<'comando' | 'exemplo' | 'semRosto' | 'paleta', string>) {
  const limpo = ideia.replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '') || t.exemplo;
  return `${t.comando} ${[limpo, semRosto && t.semRosto, paleta && `${t.paleta} ${paleta}`].filter(Boolean).join(', ')}`;
}
