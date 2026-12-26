export interface Envio { nome: string; descricao: string; tipo: string; autor?: string; link?: string; cores?: string; desenho?: string }

/** Abre no GitHub o formulário da categoria "Novas ideias" já preenchido. A pessoa revisa, aceita a licença e envia por lá. */
export function linkDoEnvio({ nome, ...campos }: Envio): string {
  const umaLinha = (texto: string) => texto.replace(/\s+/g, ' ').trim();
  const url = new URL('https://github.com/teles/awesome-ideas/discussions/new');
  url.searchParams.set('category', 'novas-ideias');
  url.searchParams.set('title', umaLinha(nome));
  // As chaves são os ids dos campos em .github/DISCUSSION_TEMPLATE/novas-ideias.yml, na main.
  for (const [id, valor] of Object.entries(campos)) if (valor?.trim()) url.searchParams.set(id, umaLinha(valor));
  return url.href;
}
