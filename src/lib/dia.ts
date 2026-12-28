export const DIA = 86_400_000;
export const INICIO = Date.UTC(2026, 11, 25);

/** Meia-noite UTC do dia corrente em São Paulo. */
export function hojeEmSaoPaulo(agora = new Date()) {
  const data = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  return Date.parse(`${data}T00:00:00Z`);
}

/** O dia como fica guardado nos dados: "2026-12-28". */
export const porExtenso = (dia: number) => new Date(dia).toISOString().slice(0, 10);

/** Percorre a lista em ordem, uma por dia, e recomeça no fim. A ideia com `estreia` sai nesse dia, e a fila espera por ela. */
export function escolherDoDia<T extends { estreia?: string }>(lista: T[], hoje: number): T {
  if (!lista.length) throw new Error('Nenhuma ideia aberta');
  const data = porExtenso(hoje);
  const estreante = lista.find((i) => i.estreia === data);
  if (estreante) return estreante;
  const passados = Math.round((hoje - INICIO) / DIA) - lista.filter((i) => i.estreia && i.estreia < data).length;
  return lista[((passados % lista.length) + lista.length) % lista.length];
}

/** O primeiro dia livre a partir de amanhã, para uma ideia nova não esperar a fila inteira. */
export function proximaEstreia(registros: { estreia?: string }[], hoje = hojeEmSaoPaulo()): string {
  let dia = hoje + DIA;
  while (registros.some((r) => r.estreia === porExtenso(dia))) dia += DIA;
  return porExtenso(dia);
}
