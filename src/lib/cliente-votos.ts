import type { Contagem, Voto } from './votos';

const api = import.meta.env.PUBLIC_API_URL;
// No desenvolvimento, as chamadas esperam os dados falsos ficarem prontos. Fora dele, isto some do código.
const pronto = import.meta.env.DEV && import.meta.env.PUBLIC_MOCK === '1' ? import('../mocks/navegador').then((m) => m.ligarMocks(api!)) : undefined;

const ler = (chave: string) => { try { return localStorage.getItem(chave); } catch { return null; } };
const guardar = (chave: string, valor: string) => { try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento */ } };

let deReserva: string | undefined;
function visitante() {
  const id = ler('visitante') ?? (deReserva ??= crypto.randomUUID());
  guardar('visitante', id);
  return id;
}

export const votei = (id: string, tipo: Voto) => ler(`voto:${id}:${tipo}`) === '1';

export async function buscarVotos(): Promise<Record<string, Contagem>> {
  await pronto;
  const r = await fetch(`${api}/votos`);
  if (!r.ok) throw new Error(`votos: ${r.status}`);
  return r.json();
}

export async function votar(id: string, tipo: Voto, ativo: boolean): Promise<Contagem> {
  await pronto;
  const r = await fetch(`${api}/votos/${id}/${tipo}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitante: visitante(), ativo }),
  });
  if (!r.ok) throw new Error(`voto: ${r.status}`);
  guardar(`voto:${id}:${tipo}`, ativo ? '1' : '0');
  return r.json();
}
