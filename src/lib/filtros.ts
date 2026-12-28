/** Nome de cada filtro e valor no endereço do mural, que é em inglês nos dois idiomas. */
const NOMES: Record<string, string> = {
  extensao: 'extension', jogo: 'game', dispositivo: 'device', ferramenta: 'tool', aberta: 'open', feita: 'built', existe: 'exists', arquivada: 'archived',
  1: 'weekend', 2: 'weeks', 3: 'big', curtidas: 'likes', recentes: 'newest', antigas: 'oldest', menores: 'smallest', nome: 'name', acaso: 'random',
};
export const paraEndereco = (valor: string) => NOMES[valor] ?? valor;
export const doEndereco = (texto: string) => Object.keys(NOMES).find((k) => NOMES[k] === texto) ?? texto;
