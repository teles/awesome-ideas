import type { APIRoute } from 'astro';
import { recentes } from '../../../lib/ideias';
import { imagemDaIdeia } from '../../../lib/imagem';
export const getStaticPaths = () => recentes.map((ideia) => ({ params: { slug: ideia.id }, props: { ideia } }));
export const GET: APIRoute = ({ props }) => imagemDaIdeia(props.ideia, 'pt');
