import type { APIRoute } from 'astro';
import { muralDeDoodles, svgPronto } from '../../lib/doodles';
export const getStaticPaths = () => muralDeDoodles.map((ideia) => ({ params: { slug: ideia.id }, props: { ideia } }));
export const GET: APIRoute = ({ props }) => new Response(svgPronto(props.ideia), { headers: { 'Content-Type': 'image/svg+xml' } });
