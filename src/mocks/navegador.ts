import { network } from 'virtual:msw';
import { mocksDeVotos, type Situacao } from './votos';

/** Liga os dados falsos no `npm run dev`. `?simular=erro`, `lento` ou `vazio` muda a resposta. */
export async function ligarMocks(api: string) {
  const situacao = new URLSearchParams(location.search).get('simular') as Situacao | null;
  network.configure({ handlers: mocksDeVotos(api, { guardar: localStorage, situacao }), onUnhandledFrame: 'bypass' });
  await network.enable();
}
