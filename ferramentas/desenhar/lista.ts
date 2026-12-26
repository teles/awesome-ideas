export interface Item { numero: number; nome: string; descricao: string }

/** Ideias na ordem da lista. As que não têm nome ficam de fora, porque o site precisa dele. */
export function lerLista(markdown: string): Item[] {
  return markdown.split('\n').filter((l) => /^\d+\.\s/.test(l)).flatMap((linha, i) => {
    const m = linha.match(/^\d+\.\s+(.+?)\s+-\s+(.+)$/);
    return m ? [{ numero: i + 1, nome: m[1].trim(), descricao: m[2].trim() }] : [];
  });
}

export const criarSlug = (nome: string) =>
  nome.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function adivinharTipo(texto: string) {
  const regras = [[/bookmarklet/i, 'bookmarklet'], [/extens[ãa]o|plugin|addon/i, 'extensao'], [/\bbot\b|slackbot/i, 'bot'], [/jogo|joguinho|clone de/i, 'jogo'],
    [/dispositivo|rel[óo]gio|detector/i, 'dispositivo'], [/aplicativo|\bapp\b/i, 'app'], [/\bsite\b|p[áa]gina|rede social|newsletter/i, 'site']] as const;
  return regras.find(([r]) => r.test(texto))?.[1] ?? 'app';
}
