import { describe, expect, it } from 'vitest';
import { doEndereco, paraEndereco } from '../src/lib/filtros';
import { ORDENS } from '../src/lib/busca';
import { rotas } from '../src/lib/i18n';
import { recentes as ideias, TAMANHOS } from '../src/lib/ideias';

describe('endereços', () => {
  it('usa o mesmo caminho em inglês nos dois idiomas', () => {
    for (const criar of [rotas.dia, rotas.todas, rotas.mandar, rotas.sobre, rotas.privacidade]) expect(criar('pt')).toBe(`/pt-br${criar('en')}`);
    const miau = ideias.find((i) => i.id === 'meow')!;
    expect([rotas.ideia('en', miau), rotas.ideia('pt', miau)]).toEqual(['/ideas/meow/', '/pt-br/ideas/meow/']);
  });
  it('traduz os filtros na ida e na volta', () => {
    const valores = ['app', 'site', 'bookmarklet', 'extensao', 'jogo', 'bot', 'dispositivo', 'ferramenta', 'aberta', 'existe', 'arquivada', ...ORDENS, ...TAMANHOS.map(String)];
    expect(new Set(valores.map(paraEndereco)).size).toBe(valores.length);
    for (const v of valores) expect(doEndereco(paraEndereco(v))).toBe(v);
  });
});
