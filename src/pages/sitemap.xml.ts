import type { APIRoute } from 'astro';
import { montarMapa, xml } from '../lib/feed';
import { recentes } from '../lib/ideias';
export const GET: APIRoute = ({ site }) => xml(montarMapa(site!, recentes));
