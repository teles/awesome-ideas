const CHAVE = 'favoritos';
let memoria: string[] = [];

export function favoritos(): string[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : [];
  } catch { return memoria; }
}

export function alternarFavorito(id: string): boolean {
  const atuais = favoritos();
  const entrou = !atuais.includes(id);
  memoria = entrou ? [...atuais, id] : atuais.filter((outro) => outro !== id);
  try { localStorage.setItem(CHAVE, JSON.stringify(memoria)); } catch { /* vale só até fechar a página */ }
  return entrou;
}
