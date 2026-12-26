import type { APIRoute } from 'astro';
import { desenhadas } from '../../lib/ideias';
import { desenhoColorido } from '../../lib/imagem';
export const getStaticPaths = () => desenhadas.map((ideia) => ({ params: { slug: ideia.id }, props: { ideia } }));
export const GET: APIRoute = ({ props }) => new Response(desenhoColorido(props.ideia), { headers: { 'Content-Type': 'image/svg+xml' } });
