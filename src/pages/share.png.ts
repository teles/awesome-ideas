import type { APIRoute } from 'astro';
import { desenhadas } from '../lib/ideias';
import { imagemDoSite } from '../lib/imagem';
export const GET: APIRoute = () => imagemDoSite('en', desenhadas.find((i) => i.id === 'rooster-alarm')!);
