export type Voto = 'usaria' | 'faria';
export type Contagem = Record<Voto, number>;

/** O que ainda se pode votar em cada status. */
export function tiposDeVoto(status: string): Voto[] {
  if (status === 'aberta') return ['usaria', 'faria'];
  return status === 'existe' ? ['usaria'] : [];
}
