import type { ItemDaLista } from '../../src/lib/lista.ts';

const SITE = 'https://awesome-ideas.pages.dev';
export const corpoDaConversa = (i: ItemDaLista) => [
  i.pt.texto,
  `**${i.en.nome}:** ${i.en.texto}`,
  i.autor && `Ideia de / Idea by ${i.autor.link ? `[${i.autor.nome}](${i.autor.link})` : i.autor.nome}`,
  `Curta com 👍 ou conte nos comentários se já existe algo assim. / Like it with 👍, or tell us if something like this already exists.\n\n[Awesome Ideas](${SITE})`,
].filter(Boolean).join('\n\n');
