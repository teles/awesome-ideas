export const criarSlug = (nome: string) =>
  nome.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Nomes que todo objeto do JavaScript já tem, como "constructor". Como endereço, confundiriam as buscas pelo slug. */
export const reservado = (slug: string) => slug in {};

export function adivinharTipo(texto: string) {
  const regras = [[/reposit[óo]rio|template|biblioteca|linha de comando|mixin|\bcli\b/i, 'ferramenta'], [/bookmarklet/i, 'bookmarklet'], [/extens[ãa]o|plugin|addon/i, 'extensao'], [/\bbot\b|slackbot/i, 'bot'], [/jogo|joguinho|clone de/i, 'jogo'],
    [/dispositivo|rel[óo]gio|detector/i, 'dispositivo'], [/aplicativo|\bapp\b/i, 'app'], [/\bsite\b|p[áa]gina|rede social|newsletter/i, 'site']] as const;
  return regras.find(([r]) => r.test(texto))?.[1] ?? 'app';
}
