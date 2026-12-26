import cores from 'dictionary-of-colour-combinations';

export const TINTA = '#1c1a17';
export const PAPEL = '#fffdf7';

export interface EscolhaWada { combinacao: number; fundo: string; traco: string; detalhe?: string; detalhe2?: string }
export interface Cor { nome: string; hex: string }
export interface Paleta { combinacao: number | null; fundo: Cor; traco: Cor; detalhe?: Cor; detalhe2?: Cor; texto: string }

const arquivada: Paleta = {
  combinacao: null,
  fundo: { nome: 'Papel', hex: '#e4dfd3' },
  traco: { nome: 'Tinta', hex: '#57524a' },
  texto: TINTA,
};

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string) {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

export function montarPaleta(escolha?: EscolhaWada): Paleta {
  if (!escolha) return arquivada;
  const buscar = (nome: string): Cor => {
    const cor = cores.find((c) => c.name === nome && c.combinations.includes(escolha.combinacao));
    if (!cor) throw new Error(`"${nome}" não faz parte da combinação Wada nº ${escolha.combinacao}`);
    return { nome, hex: cor.hex };
  };
  const fundo = buscar(escolha.fundo);
  return {
    combinacao: escolha.combinacao,
    fundo,
    traco: buscar(escolha.traco),
    detalhe: escolha.detalhe ? buscar(escolha.detalhe) : undefined,
    detalhe2: escolha.detalhe2 ? buscar(escolha.detalhe2) : undefined,
    texto: contraste(fundo.hex, TINTA) >= contraste(fundo.hex, PAPEL) ? TINTA : PAPEL,
  };
}
