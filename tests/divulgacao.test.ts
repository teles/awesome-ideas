import { describe, expect, it } from 'vitest';
import { montarFeed, montarMapa, ultimosDias } from '../src/lib/feed';
import { desenhadas, recentes } from '../src/lib/ideias';
import { imagemDaIdeia, desenhoColorido } from '../src/lib/imagem';

const site = new URL('https://exemplo.dev');
const dia = (n: number) => Date.UTC(2026, 11, n);

describe('imagem de compartilhamento', () => {
  it.each([['com desenho', desenhadas[0]], ['sem desenho', { ...desenhadas[0], doodle: undefined }]])('%s sai em PNG de 1200 x 630', async (_, ideia) => {
    const b = Buffer.from(await (await imagemDaIdeia(ideia, 'pt')).arrayBuffer());
    expect(b.subarray(1, 4).toString()).toBe('PNG');
    expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([1200, 630]);
  });
  it('leva as cores dentro do desenho', () => { for (const i of desenhadas) expect(desenhoColorido(i)).not.toMatch(/var\(|undefined/); });
});

describe('RSS', () => {
  it('traz um dia por item, do mais novo ao primeiro', () => {
    expect(ultimosDias(dia(27)).map((d) => d.dia)).toEqual([dia(27), dia(26), dia(25)]);
    expect(ultimosDias(Date.UTC(2027, 5, 1))).toHaveLength(20);
  });
  it('protege o texto e não repete identificador quando a ideia volta', () => {
    const ideia = { ...desenhadas[0], textos: { ...desenhadas[0].textos, pt: { nome: 'A & <b>', descricao: 'x' } } };
    const xml = montarFeed('pt', site, [{ dia: dia(26), ideia }, { dia: dia(25), ideia }]);
    expect(xml).toContain('<title>A &amp; &lt;b&gt;</title>');
    expect(new Set(xml.match(/<guid[^>]*>[^<]+/g)).size).toBe(2);
  });
});

it('o mapa do site tem todas as páginas nos dois idiomas', () => {
  const mapa = montarMapa(site, recentes);
  expect(mapa.match(/<url>/g)).toHaveLength((recentes.length + 6) * 2);
  expect(mapa).toContain('<loc>https://exemplo.dev/pt-br/ideas/meow/</loc>');
});
