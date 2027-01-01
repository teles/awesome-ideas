export type Registro = Record<string, any>;

const ORDEM = ['slug', 'tamanho', 'status', 'estreia', 'projeto', 'feitoPor', 'resumo', 'motivo', 'desenhista', 'comIA', 'wada'];

const valor = (v: unknown): string =>
  v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${valor(x)}`).join(', ')} }` : JSON.stringify(v);

/** Mantém o formato compacto do arquivo, para o diff mostrar só a ideia que mudou. */
export function escreverIdeias(ideias: Registro[]): string {
  const blocos = ideias.map((ideia) => {
    const chaves = Object.keys(ideia).filter((k) => ideia[k] !== undefined).sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b));
    const escrever = (quais: string[]) => quais.map((k) => `${JSON.stringify(k)}: ${valor(ideia[k])}`);
    const primeira = chaves.filter((k) => ['slug', 'tamanho', 'status', 'estreia'].includes(k));
    const resto = chaves.filter((k) => !primeira.includes(k));
    return `  { ${[escrever(primeira).join(', '), ...escrever(resto)].join(',\n    ')} }`;
  });
  return `[\n${blocos.join(',\n')}\n]\n`;
}
