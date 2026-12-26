import type { APIRoute } from 'astro';
import { responderManifesto } from '../../lib/pwa';
export const GET: APIRoute = () => responderManifesto('pt');
