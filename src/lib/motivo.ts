/** Por que o robô recusou algo, nas duas línguas: o recado aparece na conversa do GitHub e em "Minhas ideias". */
export class Motivo extends Error {
  readonly en: string;
  // Escrito por extenso: as ferramentas rodam direto no Node, que não aceita o atalho de declarar o campo no construtor.
  constructor(pt: string, en: string) { super(pt); this.en = en; }
}
