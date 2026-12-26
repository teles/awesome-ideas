/** Lê as ideias do README, que continua sendo a fonte dos textos em português. */
export function lerReadme(markdown: string): Map<string, string> {
  const ideias = new Map<string, string>();
  for (const linha of markdown.split('\n')) {
    const item = linha.match(/^\d+\.\s+(.+?)\s+-\s+(.+)$/);
    if (item) ideias.set(item[1].trim(), item[2].trim());
  }
  return ideias;
}
