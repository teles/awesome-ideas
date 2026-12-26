export interface Item { numero: number; nome: string; descricao: string; semNome?: boolean }

/** Ideias na ordem da lista. As sem nome só entram com `todas`: dá para rascunhar, mas o site precisa de um nome. */
export function lerLista(markdown: string, todas = false): Item[] {
  return markdown.split('\n').filter((l) => /^\d+\.\s/.test(l)).flatMap((linha, i) => {
    const m = linha.match(/^\d+\.\s+(.+?)\s+-\s+(.+)$/);
    if (m) return [{ numero: i + 1, nome: m[1].trim(), descricao: m[2].trim() }];
    const texto = linha.replace(/^\d+\.\s+/, '').trim();
    return todas ? [{ numero: i + 1, nome: texto.split(/[:,]/)[0], descricao: texto, semNome: true }] : [];
  });
}

export const criarSlug = (nome: string) =>
  nome.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function adivinharTipo(texto: string) {
  const regras = [[/bookmarklet/i, 'bookmarklet'], [/extens[ãa]o|plugin|addon/i, 'extensao'], [/\bbot\b|slackbot/i, 'bot'], [/jogo|joguinho|clone de/i, 'jogo'],
    [/dispositivo|rel[óo]gio|detector/i, 'dispositivo'], [/aplicativo|\bapp\b/i, 'app'], [/\bsite\b|p[áa]gina|rede social|newsletter/i, 'site']] as const;
  return regras.find(([r]) => r.test(texto))?.[1] ?? 'app';
}
