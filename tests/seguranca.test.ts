import { expect, it } from 'vitest';
import { codigosDe } from '../ferramentas/seguranca.mjs';

it('libera só os códigos escritos dentro da página', () => {
  expect(codigosDe('<script type="module" src="/a.js"></script><script type="module">alert(1)</script>')).toEqual(["'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"]);
  expect(codigosDe('<p>nada</p>')).toEqual([]);
});
