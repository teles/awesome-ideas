/** Compara ideias pelo significado. A IA transforma cada texto em números (um vetor); textos parecidos têm vetores próximos. */
export const MODELO = '@cf/baai/bge-m3';
/** Nos testes com ideias reescritas, as repetidas ficaram acima de 0,62 e as novas, abaixo de 0,60. */
export const CORTE = 0.62;
/** Quando uma é claramente a mais parecida, as outras só atrapalham. */
const FOLGA = 0.06;
export type Vetorizar = (textos: string[]) => Promise<number[][]>;

/** Sem o tipo no texto, "Bookmarklet que..." não deixa todos os bookmarklets parecidos. */
const FORMATO = /(?<!\p{L})(?:(?:uma?|an?|the) )?(?:bookmarklets?|sites?|websites?|aplicativos?|apps?|plugins?|extens(?:ão|ões|ions?)|addons?|bots?|plataforma|platform|web|chrome)(?: (?:que|para|de|that|for|to|where|em que))?(?!\p{L})/giu;
export const prepararTexto = (nome: string, texto: string) => `${nome}: ${texto.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')}`.replace(FORMATO, ' ').replace(/\s+/g, ' ').trim();

/** Os vetores de todas as ideias, um por idioma, em números de 1 byte para o arquivo ficar pequeno. */
export interface Base { slugs: string[]; dims: number; numeros: Int8Array }
export function criarBase(slugs: string[], porIdioma: number[][][]): Base {
  const dims = porIdioma[0]?.[0]?.length ?? 0;
  const numeros = new Int8Array(slugs.length * porIdioma.length * dims);
  porIdioma.flat().forEach((v, n) => {
    const maior = Math.max(...v.map(Math.abs)) || 1;
    v.forEach((x, k) => { numeros[n * dims + k] = Math.round((x / maior) * 127); });
  });
  return { slugs, dims, numeros };
}
/** Uma linha de texto com os endereços e, depois dela, os números. */
export function codificar({ slugs, dims, numeros }: Base): Uint8Array {
  const cabeca = new TextEncoder().encode(`${JSON.stringify({ slugs, dims })}\n`);
  const tudo = new Uint8Array(cabeca.length + numeros.length);
  tudo.set(cabeca);
  tudo.set(new Uint8Array(numeros.buffer, numeros.byteOffset, numeros.length), cabeca.length);
  return tudo;
}
export function decodificar(arquivo: ArrayBuffer): Base {
  const fim = new Uint8Array(arquivo).indexOf(10);
  if (fim < 0) throw new Error('arquivo de vetores inválido');
  const { slugs, dims } = JSON.parse(new TextDecoder().decode(new Uint8Array(arquivo, 0, fim))) as Omit<Base, 'numeros'>;
  return { slugs, dims, numeros: new Int8Array(arquivo, fim + 1) };
}

/** As ideias que passam do corte, da mais parecida para a menos, valendo o idioma em que cada uma ficou mais perto. */
export function acharParecidas(consultas: number[][], { slugs, dims, numeros }: Base, { corte = CORTE, quantas = 3, folga = FOLGA } = {}): string[] {
  const notas = new Map<string, number>();
  for (const consulta of consultas) {
    if (consulta.length !== dims) throw new Error('vetor de outro tamanho');
    const tamanho = Math.hypot(...consulta) || 1;
    for (let n = 0; n * dims < numeros.length; n++) {
      let [soma, quadrados] = [0, 0];
      for (let k = 0; k < dims; k++) { const x = numeros[n * dims + k]; soma += x * consulta[k]; quadrados += x * x; }
      const slug = slugs[n % slugs.length];
      notas.set(slug, Math.max(notas.get(slug) ?? -1, soma / (Math.sqrt(quadrados) * tamanho || 1)));
    }
  }
  const melhor = Math.max(...notas.values());
  return [...notas].filter(([, nota]) => nota >= corte && nota >= melhor - folga).sort((a, b) => b[1] - a[1]).slice(0, quantas).map(([slug]) => slug);
}
