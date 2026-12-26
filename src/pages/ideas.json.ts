import type { APIRoute } from 'astro';
import { colecao, json } from '../lib/dados-abertos';
export const GET: APIRoute = ({ site }) => json(colecao(site!));
