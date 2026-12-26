import { createHash } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Os códigos escritos dentro de uma página, na forma que a Content-Security-Policy pede. */
export const codigosDe = (html) => [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, codigo]) => `'sha256-${createHash('sha256').update(codigo).digest('base64')}'`);

/** Depois de montar o site, libera no _headers só os códigos que estão nas páginas. O navegador recusa qualquer outro. */
export function seguranca() {
  return {
    name: 'seguranca',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const pasta = fileURLToPath(dir);
        const codigos = new Set(globSync('**/*.html', { cwd: pasta }).flatMap((f) => codigosDe(readFileSync(`${pasta}/${f}`, 'utf8'))));
        const antes = readFileSync(`${pasta}/_headers`, 'utf8');
        const depois = antes.replace('{CODIGOS}', [...codigos].sort().join(' '));
        if (antes === depois) throw new Error('O _headers perdeu a marca {CODIGOS}.');
        // A Cloudflare ignora linhas maiores que isso, e a proteção sumiria sem aviso.
        if (depois.split('\n').some((l) => l.length > 2000)) throw new Error('Há códigos demais dentro das páginas para caber no _headers.');
        writeFileSync(`${pasta}/_headers`, depois);
      },
    },
  };
}
