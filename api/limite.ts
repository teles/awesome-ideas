/** Quantas vezes por hora cada pessoa pode fazer cada coisa. A conta fica na memória de cada servidor: segura abusos, não é exata. */
const POR_HORA = { similar: 60, comentar: 30 };
const usos = new Map<string, { hora: number; vezes: number }>();
export const esquecerUsos = () => usos.clear();

export function passouDoLimite(login: string, acao: keyof typeof POR_HORA) {
  const chave = `${acao}:${login}`;
  const hora = Math.floor(Date.now() / 3_600_000);
  const atual = usos.get(chave);
  const vezes = atual?.hora === hora ? atual.vezes + 1 : 1;
  if (usos.size > 5000) usos.clear();
  usos.set(chave, { hora, vezes });
  return vezes > POR_HORA[acao];
}
