import type { Paleta } from './cores';

export const estilo = (p: Paleta) =>
  `--fundo:${p.fundo.hex};--traco:${p.traco.hex};--detalhe:${p.detalhe?.hex ?? 'transparent'};--detalhe2:${(p.detalhe2 ?? p.detalhe)?.hex ?? 'transparent'};--texto:${p.texto}`;
