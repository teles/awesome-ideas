import type { APIRoute } from 'astro';
import { assuntos, json } from '../lib/dados-abertos';
export const GET: APIRoute = ({ site }) => json(assuntos(site!));
