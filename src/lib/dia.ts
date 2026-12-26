const DIA = 86_400_000;
export const INICIO = Date.UTC(2026, 11, 25);

/** Meia-noite UTC do dia corrente em São Paulo. */
export function hojeEmSaoPaulo(agora = new Date()) {
  const data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  return Date.parse(`${data}T00:00:00Z`);
}

/** Percorre a lista em ordem, uma por dia, e recomeça no fim. */
export function escolherDoDia<T>(lista: T[], hoje: number): T {
  if (!lista.length) throw new Error('Nenhuma ideia aberta');
  const passados = Math.round((hoje - INICIO) / DIA);
  return lista[((passados % lista.length) + lista.length) % lista.length];
}
