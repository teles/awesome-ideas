import type { APIRoute } from 'astro';
import { completa, curtidas, json } from '../../lib/dados-abertos';
import { recentes } from '../../lib/ideias';
export const getStaticPaths = () => recentes.map((ideia) => ({ params: { slug: ideia.id }, props: { ideia } }));
export const GET: APIRoute = async ({ props, site }) => json(completa(props.ideia, site!, await curtidas()));
