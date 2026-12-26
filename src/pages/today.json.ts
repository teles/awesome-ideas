import type { APIRoute } from 'astro';
import { curtidas, doDia, json } from '../lib/dados-abertos';
export const GET: APIRoute = async ({ site }) => json(doDia(site!, await curtidas()));
