import type { APIRoute } from 'astro';
import { desenharIcone, ICONES } from '../../lib/pwa';
export const getStaticPaths = () => Object.keys(ICONES).map((nome) => ({ params: { nome } }));
export const GET: APIRoute = ({ params }) => new Response(desenharIcone(ICONES[params.nome as keyof typeof ICONES]), { headers: { 'Content-Type': 'image/png' } });
