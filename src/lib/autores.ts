import type { Autor } from './lista';

/** Como o autor aparece no endereço: o nome de usuário do GitHub ou, sem ele, o nome escrito no crédito. */
export function chaveDoAutor({ nome, link }: Autor): string {
  const login = link?.match(/^https:\/\/github\.com\/([\w-]+)\/?$/i)?.[1];
  const chave = login ?? nome.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return (chave || nome).toLowerCase();
}

/** O nome e o link de cada um, pela chave. Vale o crédito da ideia mais nova. */
export function autoresDe(ideias: { autor: Autor }[]): Record<string, Autor> {
  const autores: Record<string, Autor> = {};
  for (const { autor } of ideias) autores[chaveDoAutor(autor)] ??= autor;
  return autores;
}
