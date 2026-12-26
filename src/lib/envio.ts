export interface Envio { nome: string; descricao: string; tipo: string; autor?: string; link?: string; cores?: string; desenho?: string }

/** Monta o pedido no GitHub. A pessoa revisa e envia por lá, com a própria conta. */
export function linkDoEnvio({ nome, descricao, tipo, autor, link, cores, desenho }: Envio): string {
  const umaLinha = (texto: string) => texto.replace(/\s+/g, ' ').trim();
  const url = new URL('https://github.com/teles/awesome-ideas/discussions/new');
  url.searchParams.set('category', 'sugestoes');
  url.searchParams.set('title', `Nova ideia: ${umaLinha(nome)}`);
  url.searchParams.set('body', [
    `**Nome:** ${umaLinha(nome)}`,
    `**Descrição:** ${umaLinha(descricao)}`,
    `**Tipo:** ${tipo}`,
    `**Crédito:** ${umaLinha(autor ?? '') || 'sem crédito'}`,
    ...(link?.trim() ? [`**Link:** ${link.trim()}`] : []),
    ...(cores ? [`**Cores:** combinação Wada nº ${cores}`] : []),
    ...(desenho?.trim() ? [`**Desenho:** ${umaLinha(desenho)}`] : []),
    '',
    'Aceito que qualquer pessoa possa usar esta ideia de graça.',
  ].join('\n'));
  return url.href;
}
